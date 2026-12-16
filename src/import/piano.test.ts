import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { apriDatabase, salvaPianta, type Database } from '../db/database';
import { salvaAttivita } from '../db/diario';
import { confronta, importaPiano, leggiPiano, type Piano } from './piano';

const voce = {
  pianta: 'pianta-di-esempio',
  tipo: 'rinvaso',
  titolo: 'Rinvasare',
  finestraInizio: '2027-02-20',
  finestraFine: '2027-03-31',
  priorita: 2,
};
const file = (altro: object = {}) =>
  JSON.stringify({ formato: 'bonsai-piano', versione: 1, attivita: [voce], ...altro });

const errori = (testo: string) => {
  const esito = leggiPiano(testo);
  return esito.ok ? [] : esito.errori;
};

describe('leggiPiano', () => {
  it('accetta il file, anche con testo o recinti di codice attorno', () => {
    for (const testo of [file(), '﻿' + file(), 'Ecco:\n```json\n' + file() + '\n```']) {
      expect(leggiPiano(testo)).toMatchObject({ ok: true });
    }
  });

  it('tratta i campi facoltativi nulli come assenti', () => {
    const esito = leggiPiano(file({ note: null, attivita: [{ ...voce, motivo: null }] }));
    expect(esito.ok && esito.piano.attivita[0]).toEqual(voce);
  });

  it('rifiuta altri file e versioni sconosciute', () => {
    expect(errori('non è json')[0]).toContain('leggibile');
    expect(errori('{"formato":"bonsai-dati"}')[0]).toContain('Non è un piano');
    expect(errori(file({ versione: 2 }))[0]).toContain(
      'Versione del piano non supportata',
    );
  });

  it('indica in italiano il campo sbagliato', () => {
    const elenco = errori(
      file({
        attivita: [
          voce,
          {
            ...voce,
            pianta: '',
            tipo: 'taglio',
            titolo: '',
            finestraInizio: '2027-02-30',
            priorita: 7,
            dettagli: 3,
          },
          { ...voce, finestraInizio: '2027-04-01' },
        ],
      }),
    );

    for (const campo of [
      'pianta',
      'tipo',
      'titolo',
      'finestraInizio',
      'priorita',
      'dettagli',
    ]) {
      expect(elenco).toContain(`attivita[1].${campo}: valore non valido.`);
    }
    expect(elenco).toContain('attivita[2].finestraFine: precede l’inizio.');
    expect(errori(file({ attivita: 'no' }))[0]).toContain('attivita');
  });
});

let numero = 0;
let db: Database;
let piantaId: string;

const piano = (altro: object = {}): Piano => {
  const esito = leggiPiano(file(altro));
  if (!esito.ok) throw new Error(esito.errori.join(' '));
  return esito.piano;
};
const esamina = async (p: Piano) =>
  confronta(p, await db.getAll('piante'), await db.getAll('attivita'));
const esistente = (altro: object = {}) =>
  salvaAttivita(db, {
    piantaId,
    tipo: 'rinvaso',
    titolo: 'Già in elenco',
    finestraInizio: '2027-03-01',
    finestraFine: '2027-04-15',
    priorita: 2,
    stato: 'da-fare',
    origine: 'importata',
    ...altro,
  });

beforeEach(async () => {
  db = await apriDatabase(`piano-${numero++}`);
  piantaId = (
    await salvaPianta(db, {
      slug: 'pianta-di-esempio',
      nome: 'Pianta di esempio',
      specie: '',
      gruppo: 'conifera',
      archiviata: false,
    })
  ).id;
});

describe('confronta', () => {
  it('segnala gli slug sconosciuti senza scartarli', async () => {
    const [prima, seconda] = await esamina(
      piano({ attivita: [voce, { ...voce, pianta: 'mai-vista' }] }),
    );
    expect(prima!.piantaId).toBe(piantaId);
    expect(seconda!.piantaId).toBeUndefined();
    expect(seconda!.voce.pianta).toBe('mai-vista');
  });

  it('un doppione è aperto, dello stesso tipo e con finestre sovrapposte', async () => {
    const aperta = await esistente();
    await esistente({ tipo: 'potatura' });
    await esistente({ stato: 'fatta' });
    await esistente({ finestraInizio: '2027-04-01', finestraFine: '2027-05-01' });

    const [prima] = await esamina(piano());

    expect(prima!.doppioni.map((a) => a.id)).toEqual([aperta.id]);
  });
});

describe('importaPiano', () => {
  it('aggiunge le attività come piano di Claude', async () => {
    const [prima] = await esamina(piano());

    expect(await importaPiano(db, [{ voce: prima!, azione: 'aggiungi' }])).toBe(1);

    const [salvata] = await db.getAll('attivita');
    expect(salvata).toMatchObject({
      piantaId,
      titolo: 'Rinvasare',
      stato: 'da-fare',
      origine: 'piano-claude',
    });
    expect(salvata!.pianoId).toBeTruthy();
    expect(salvata).not.toHaveProperty('pianta');
  });

  it('rimportando lo stesso piano ogni voce risulta un doppione', async () => {
    const p = piano({
      attivita: [voce, { ...voce, tipo: 'potatura', titolo: 'Potare' }],
    });
    await importaPiano(
      db,
      (await esamina(p)).map((v) => ({ voce: v, azione: 'aggiungi' as const })),
    );

    expect((await esamina(p)).map((v) => v.doppioni.length)).toEqual([1, 1]);
  });

  it('"sostituisci" riscrive l’esistente conservando id e data di creazione', async () => {
    const aperta = await esistente();
    const [prima] = await esamina(piano());

    await importaPiano(db, [{ voce: prima!, azione: 'sostituisci' }]);

    expect(await db.getAll('attivita')).toEqual([
      expect.objectContaining({
        id: aperta.id,
        creatoIl: aperta.creatoIl,
        titolo: 'Rinvasare',
        origine: 'piano-claude',
      }),
    ]);
  });

  it('due voci che sostituiscono la stessa attività non si cancellano a vicenda', async () => {
    await esistente();
    const p = piano({ attivita: [voce, { ...voce, titolo: 'Seconda' }] });

    await importaPiano(
      db,
      (await esamina(p)).map((v) => ({ voce: v, azione: 'sostituisci' as const })),
    );

    expect((await db.getAll('attivita')).map((a) => a.titolo).sort()).toEqual([
      'Rinvasare',
      'Seconda',
    ]);
  });

  it('salta le voci saltate e quelle senza pianta', async () => {
    const voci = await esamina(
      piano({ attivita: [voce, { ...voce, pianta: 'mai-vista' }] }),
    );

    const scritte = await importaPiano(db, [
      { voce: voci[0]!, azione: 'salta' },
      { voce: voci[1]!, azione: 'aggiungi' },
    ]);

    expect(scritte).toBe(0);
    expect(await db.count('attivita')).toBe(0);
  });
});
