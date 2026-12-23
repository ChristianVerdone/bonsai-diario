import { describe, expect, it } from 'vitest';
import type { Attivita, Pianta } from '../db/tipi';
import { rimandaDiGiorni } from '../diario/agenda';
import { creaCalendario } from './calendario';

const OGGI = '2027-01-10';
const ADESSO = new Date('2027-01-10T08:30:15.123Z');
const base = {
  creatoIl: '2027-01-01T10:00:00.000Z',
  modificatoIl: '2027-01-01T10:00:00.000Z',
};

const pianta: Pianta = {
  ...base,
  id: 'p1',
  slug: 'acero-di-prova',
  nome: 'Acero di prova',
  specie: 'Acero',
  gruppo: 'latifoglia',
  archiviata: false,
};

const attivita = (parziale: Partial<Attivita> = {}): Attivita => ({
  ...base,
  id: 'a1',
  piantaId: 'p1',
  tipo: 'rinvaso',
  titolo: 'Rinvaso',
  finestraInizio: '2027-02-20',
  finestraFine: '2027-03-31',
  priorita: 2,
  stato: 'da-fare',
  origine: 'manuale',
  ...parziale,
});

const crea = (...elenco: Attivita[]) => creaCalendario(elenco, [pianta], OGGI, ADESSO);
const righe = (...elenco: Attivita[]) =>
  crea(...elenco)
    .testo.replaceAll('\r\n ', '')
    .split('\r\n');
const avvisi = (a: Attivita) => righe(a).filter((r) => r.startsWith('TRIGGER'));

describe('creaCalendario', () => {
  it('scrive un evento che copre tutta la finestra, ultimo giorno compreso', () => {
    expect(righe(attivita())).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Bonsai Diario//IT',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:a1@bonsai-diario',
      `SEQUENCE:${Date.parse(base.modificatoIl) / 1000}`,
      'DTSTAMP:20270110T083015Z',
      'DTSTART;VALUE=DATE:20270220',
      'DTEND;VALUE=DATE:20270401',
      'SUMMARY:Acero di prova: Rinvaso',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Si apre: Acero di prova: Rinvaso',
      'TRIGGER:PT9H',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Mancano 7 giorni: Acero di prova: Rinvaso',
      'TRIGGER:P32DT9H',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });

  it('gestisce la finestra a cavallo dell’anno', () => {
    const r = righe(
      attivita({ finestraInizio: '2027-12-01', finestraFine: '2028-02-29' }),
    );
    expect(r).toContain('DTSTART;VALUE=DATE:20271201');
    expect(r).toContain('DTEND;VALUE=DATE:20280301');
    expect(r).toContain('TRIGGER:P83DT9H');
  });

  it('in una finestra di una settimana o meno basta l’avviso di apertura', () => {
    const finestraInizio = '2027-02-01';
    expect(avvisi(attivita({ finestraInizio, finestraFine: '2027-02-08' }))).toHaveLength(
      1,
    );
    expect(avvisi(attivita({ finestraInizio, finestraFine: '2027-02-09' }))).toEqual([
      'TRIGGER:PT9H',
      'TRIGGER:P1DT9H',
    ]);
  });

  it('dopo Rimanda l’evento è lo stesso, con una versione più alta', () => {
    const prima = attivita();
    const dopo = {
      ...rimandaDiGiorni(prima, 14, OGGI),
      modificatoIl: '2027-01-10T08:00:00.000Z',
    };
    const campo = (a: Attivita, nome: string) =>
      righe(a)
        .find((r) => r.startsWith(`${nome}:`))!
        .slice(nome.length + 1);
    expect(campo(dopo, 'UID')).toBe(campo(prima, 'UID'));
    expect(Number(campo(dopo, 'SEQUENCE'))).toBeGreaterThan(
      Number(campo(prima, 'SEQUENCE')),
    );
  });

  it('lascia fuori attività chiuse, scadute e di piante archiviate', () => {
    const { eventi } = creaCalendario(
      [
        attivita({
          id: 'ultimo-giorno',
          finestraInizio: '2027-01-01',
          finestraFine: OGGI,
        }),
        attivita({ id: 'rimandata', stato: 'rimandata' }),
        attivita({ id: 'fatta', stato: 'fatta' }),
        attivita({ id: 'saltata', stato: 'saltata' }),
        attivita({
          id: 'scaduta',
          finestraInizio: '2027-01-01',
          finestraFine: '2027-01-09',
        }),
        attivita({ id: 'archiviata', piantaId: 'p2' }),
        attivita({ id: 'orfana', piantaId: 'manca' }),
      ],
      [pianta, { ...pianta, id: 'p2', archiviata: true }],
      OGGI,
    );
    expect(eventi).toBe(2);
  });

  it('protegge virgole, punti e virgola, barre e a capo', () => {
    expect(
      righe(attivita({ condizione: 'gemme gonfie; sole, poco', dettagli: 'a\\b\nc' })),
    ).toContain('DESCRIPTION:gemme gonfie\\; sole\\, poco\\na\\\\b\\nc');
  });

  it('piega a 75 byte senza spezzare le lettere accentate', () => {
    const dettagli = 'più è così perché '.repeat(20).trim();
    const a = attivita({ dettagli });
    const byte = new TextEncoder();
    for (const r of crea(a).testo.split('\r\n')) {
      expect(byte.encode(r).length).toBeLessThanOrEqual(75);
    }
    expect(righe(a)).toContain(`DESCRIPTION:${dettagli}`);
  });
});
