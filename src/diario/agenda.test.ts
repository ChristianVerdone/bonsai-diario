import { describe, expect, it } from 'vitest';
import type { Attivita, Foto, Pianta } from '../db/tipi';
import {
  agenda,
  aggiungiGiorni,
  fotoDovute,
  giroFoto,
  rimandaAllAnnoDopo,
  rimandaDiGiorni,
  situazione,
} from './agenda';

const pianta = (id: string, archiviata = false): Pianta => ({
  id,
  slug: id,
  nome: id,
  specie: '',
  gruppo: 'conifera',
  archiviata,
  creatoIl: 'ora',
  modificatoIl: 'ora',
});
const attivita = (id: string, extra: Partial<Attivita> = {}): Attivita => ({
  id,
  piantaId: 'p',
  tipo: 'potatura',
  titolo: id,
  finestraInizio: '2027-03-01',
  finestraFine: '2027-03-31',
  priorita: 2,
  stato: 'da-fare',
  origine: 'importata',
  creatoIl: 'ora',
  modificatoIl: 'ora',
  ...extra,
});

describe('aggiungiGiorni', () => {
  it('passa mesi, anni e cambio dell’ora', () => {
    expect(aggiungiGiorni('2026-12-14', 30)).toBe('2027-01-13');
    expect(aggiungiGiorni('2027-02-28', 1)).toBe('2027-03-01');
    expect(aggiungiGiorni('2027-03-27', 2)).toBe('2027-03-29');
  });
});

describe('situazione', () => {
  const a = attivita('a');

  it('è aperta dal primo all’ultimo giorno', () => {
    expect(situazione(a, '2027-03-01')).toBe('aperta');
    expect(situazione(a, '2027-03-31')).toBe('aperta');
  });

  it('è in apertura nei 30 giorni prima', () => {
    expect(situazione(a, '2027-01-30')).toBe('in-apertura');
    expect(situazione(a, '2027-01-29')).toBe('futura');
  });

  it('dopo l’ultimo giorno è scaduta', () => {
    expect(situazione(a, '2027-04-01')).toBe('scaduta');
  });

  it('vale anche a cavallo dell’anno', () => {
    const inverno = attivita('i', {
      finestraInizio: '2026-12-01',
      finestraFine: '2027-02-28',
    });
    expect(situazione(inverno, '2026-12-31')).toBe('aperta');
    expect(situazione(inverno, '2027-01-01')).toBe('aperta');
  });
});

describe('agenda', () => {
  const piante = [pianta('p'), pianta('via', true)];
  const titoli = (elenco: Attivita[]) => elenco.map((a) => a.titolo);

  it('ordina le aperte per priorità e poi per scadenza', () => {
    const { aperte } = agenda(
      [
        attivita('tardi', { priorita: 2, finestraFine: '2027-05-31' }),
        attivita('presto', { priorita: 2 }),
        attivita('salute', { priorita: 1, finestraFine: '2027-08-31' }),
        attivita('rifinitura', { priorita: 4 }),
      ],
      piante,
      '2027-03-10',
    );
    expect(titoli(aperte)).toEqual(['salute', 'presto', 'tardi', 'rifinitura']);
  });

  it('ordina quelle in apertura per data di inizio', () => {
    const { inApertura } = agenda(
      [
        attivita('seconda', { finestraInizio: '2027-02-25', priorita: 1 }),
        attivita('prima', { finestraInizio: '2027-02-20', priorita: 3 }),
      ],
      piante,
      '2027-02-10',
    );
    expect(titoli(inApertura)).toEqual(['prima', 'seconda']);
  });

  it('tiene le rimandate ed esclude fatte, saltate e piante archiviate', () => {
    const { aperte, scadute, inApertura } = agenda(
      [
        attivita('rimandata', { stato: 'rimandata' }),
        attivita('fatta', { stato: 'fatta' }),
        attivita('saltata', { stato: 'saltata' }),
        attivita('archiviata', { piantaId: 'via' }),
        attivita('orfana', { piantaId: 'sparita' }),
      ],
      piante,
      '2027-03-10',
    );
    expect(titoli(aperte)).toEqual(['rimandata']);
    expect([...scadute, ...inApertura]).toEqual([]);
  });

  it('mette a parte le scadute', () => {
    const esito = agenda([attivita('a')], piante, '2027-06-01');
    expect(titoli(esito.scadute)).toEqual(['a']);
    expect(esito.aperte).toEqual([]);
  });
});

describe('giroFoto', () => {
  const foto = (
    piantaId: string,
    data: string,
    lato?: Foto['lato'],
    tipo = 'controllo',
  ) => ({ piantaId, data, lato, tipo }) as Foto;
  const piante = [pianta('b'), pianta('a'), pianta('via', true)];
  const chiede = (piantaId: string, extra: Partial<Attivita> = {}) =>
    attivita('Prime foto', {
      piantaId,
      tipo: 'osservazione',
      finestraInizio: '2026-12-16',
      finestraFine: '2027-02-15',
      ...extra,
    });
  const inBreve = (...argomenti: Parameters<typeof giroFoto>) =>
    giroFoto(...argomenti).map((t) => [t.pianta.id, t.attivita.length, [...t.fatti]]);

  it('nei mesi di controllo prende le piante senza foto del mese', () => {
    expect(inBreve(piante, [], [foto('b', '2026-12-02')], [12], '2026-12-28')).toEqual([
      ['a', 0, []],
    ]);
  });

  it('negli altri mesi solo quelle con un’attività di foto aperta', () => {
    const elenco = [
      chiede('b'),
      chiede('a', { titolo: 'Cercare parassiti' }),
      chiede('a', { stato: 'fatta' }),
      chiede('a', { tipo: 'filatura', titolo: 'Filatura, partendo dalle foto' }),
      chiede('via'),
    ];
    expect(inBreve(piante, elenco, [], [12], '2027-01-10')).toEqual([['b', 1, []]]);
  });

  it('riprende dai lati già scattati da quando l’attività è aperta', () => {
    const scatti = [
      foto('b', '2026-12-10', 'destra'),
      foto('b', '2026-12-28', 'fronte'),
      foto('b', '2026-12-28', 'retro', 'dopo'),
      foto('b', '2027-01-05', 'sinistra'),
    ];
    expect(inBreve(piante, [chiede('b')], scatti, [12], '2027-01-10')).toEqual([
      ['b', 1, ['fronte', 'sinistra']],
    ]);
  });

  it('in un mese di controllo le foto dei mesi prima non bastano', () => {
    const aperta = chiede('b', { finestraFine: '2027-04-30' });
    const scatti = [foto('b', '2027-01-05', 'fronte'), foto('a', '2027-03-01', 'fronte')];
    expect(inBreve(piante, [aperta], scatti, [3], '2027-03-10')).toEqual([['b', 1, []]]);
  });
});

describe('fotoDovute', () => {
  const foto = (piantaId: string, data: string, tipo: Foto['tipo'] = 'controllo') =>
    ({ piantaId, data, tipo }) as Foto;
  const piante = [pianta('b'), pianta('a'), pianta('via', true)];
  const nomi = (elenco: Pianta[]) => elenco.map((p) => p.nome);

  it('chiede le piante senza foto di controllo nel mese, in ordine di nome', () => {
    const dovute = fotoDovute(piante, [], [3, 6, 9, 12], '2026-12-14');
    expect(nomi(dovute)).toEqual(['a', 'b']);
  });

  it('una foto di controllo del mese basta; le altre foto no', () => {
    const dovute = fotoDovute(
      piante,
      [foto('a', '2026-12-01'), foto('b', '2026-12-02', 'dettaglio')],
      [12],
      '2026-12-14',
    );
    expect(nomi(dovute)).toEqual(['b']);
  });

  it('una foto di un anno prima non vale', () => {
    const dovute = fotoDovute(piante, [foto('a', '2025-12-10')], [12], '2026-12-14');
    expect(nomi(dovute)).toEqual(['a', 'b']);
  });

  it('fuori dai mesi di controllo non chiede niente', () => {
    expect(fotoDovute(piante, [], [3, 6, 9, 12], '2027-01-14')).toEqual([]);
  });
});

describe('rimandare', () => {
  it('di alcuni giorni parte da oggi se la finestra è già aperta', () => {
    expect(rimandaDiGiorni(attivita('a'), 14, '2027-03-05')).toMatchObject({
      finestraInizio: '2027-03-19',
      finestraFine: '2027-04-02',
      stato: 'rimandata',
    });
  });

  it('non accorcia una finestra lunga', () => {
    const lunga = attivita('a', { finestraFine: '2027-08-31' });
    expect(rimandaDiGiorni(lunga, 14, '2027-03-05')).toMatchObject({
      finestraInizio: '2027-03-19',
      finestraFine: '2027-08-31',
    });
  });

  it('di alcuni giorni parte dall’inizio se deve ancora aprirsi', () => {
    expect(rimandaDiGiorni(attivita('a'), 30, '2027-01-10')).toMatchObject({
      finestraInizio: '2027-03-31',
      finestraFine: '2027-04-14',
    });
  });

  it('all’anno dopo sposta tutta la finestra', () => {
    expect(rimandaAllAnnoDopo(attivita('a'), '2027-03-05')).toMatchObject({
      finestraInizio: '2028-03-01',
      finestraFine: '2028-03-31',
      stato: 'rimandata',
    });
  });

  it('una scaduta da tempo va avanti fino a una finestra non ancora chiusa', () => {
    expect(rimandaAllAnnoDopo(attivita('a'), '2029-04-10')).toMatchObject({
      finestraInizio: '2030-03-01',
      finestraFine: '2030-03-31',
    });
  });

  it('il 29 febbraio diventa 28 negli anni non bisestili', () => {
    const a = attivita('a', {
      finestraInizio: '2027-12-01',
      finestraFine: '2028-02-29',
    });
    expect(rimandaAllAnnoDopo(a, '2027-12-05').finestraFine).toBe('2029-02-28');
  });
});
