import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  apriDatabase,
  eliminaPianta,
  importaDati,
  leggiImpostazioni,
  leggiStorico,
  salvaPianta,
  type Database,
} from './database';
import type { Attivita, FileDati, Pianta } from './tipi';

const pianta = (id: string, slug: string): Pianta => ({
  id,
  slug,
  nome: slug,
  specie: '',
  gruppo: 'conifera',
  archiviata: false,
  creatoIl: 'ora',
  modificatoIl: 'ora',
});
const attivita = (id: string, piantaId: string): Attivita => ({
  id,
  piantaId,
  tipo: 'rinvaso',
  titolo: 'Rinvaso',
  finestraInizio: '2027-03-01',
  finestraFine: '2027-03-31',
  priorita: 2,
  stato: 'da-fare',
  origine: 'importata',
  creatoIl: 'ora',
  modificatoIl: 'ora',
});
const file = (extra: Partial<FileDati> = {}): FileDati => ({
  formato: 'bonsai-dati',
  schemaVersione: 1,
  generatoIl: 'ora',
  piante: [pianta('p1', 'prima')],
  interventi: [],
  attivita: [attivita('a1', 'p1')],
  misure: [],
  foto: [],
  daRivedere: [],
  impostazioni: { mesiControllo: [3], regoleComuni: ['Regola.'] },
  ...extra,
});

let db: Database;
let numero = 0;
beforeEach(async () => {
  db = await apriDatabase(`prova-${numero++}`);
});

describe('migrazione 1', () => {
  it('crea tutti gli archivi con i loro indici', () => {
    expect([...db.objectStoreNames].sort()).toEqual(
      ['attivita', 'foto', 'impostazioni', 'interventi', 'misure', 'piante'].sort(),
    );
    expect([...db.transaction('attivita').store.indexNames].sort()).toEqual(
      ['finestraFine', 'piantaId', 'stato'].sort(),
    );
  });
});

describe('importaDati', () => {
  it('in prova conta senza scrivere', async () => {
    const conteggi = await importaDati(db, file(), 'aggiungi', true);
    expect(conteggi.piante).toEqual({ nuovi: 1, presenti: 0 });
    expect(await db.count('piante')).toBe(0);
  });

  it('non sovrascrive le modifiche fatte nell’app', async () => {
    await importaDati(db, file(), 'aggiungi');
    await db.put('piante', { ...pianta('p1', 'prima'), nome: 'Modificata' });

    const conteggi = await importaDati(db, file(), 'aggiungi');

    expect(conteggi.attivita).toEqual({ nuovi: 0, presenti: 1 });
    expect((await db.get('piante', 'p1'))?.nome).toBe('Modificata');
    expect(await leggiImpostazioni(db)).toMatchObject({ regoleComuni: ['Regola.'] });
  });

  it('collega i record a una pianta esistente con lo stesso nome breve', async () => {
    await db.put('piante', pianta('mia', 'prima'));

    await importaDati(db, file(), 'aggiungi');

    expect(await db.count('piante')).toBe(1);
    expect((await leggiStorico(db, 'mia')).attivita).toHaveLength(1);
  });

  it('con "sostituisci" toglie quello che non è nel file', async () => {
    await db.put('piante', pianta('vecchia', 'prima'));
    await db.put('attivita', attivita('a9', 'vecchia'));

    await importaDati(db, file(), 'sostituisci');

    expect(await db.getAllKeys('piante')).toEqual(['p1']);
    expect(await db.getAllKeys('attivita')).toEqual(['a1']);
  });
});

describe('piante', () => {
  it('crea, aggiorna conservando la data di creazione ed elimina con lo storico', async () => {
    const dati = {
      slug: 'nuova',
      nome: 'Nuova',
      specie: '',
      gruppo: 'conifera' as const,
      archiviata: false,
    };
    const creata = await salvaPianta(db, dati);
    const aggiornata = await salvaPianta(db, { ...dati, nome: 'Altro' }, creata.id);
    expect(aggiornata.creatoIl).toBe(creata.creatoIl);
    expect(await db.count('piante')).toBe(1);

    await db.put('attivita', attivita('a1', creata.id));
    await db.put('attivita', attivita('a2', 'altra'));
    await eliminaPianta(db, creata.id);

    expect(await db.count('piante')).toBe(0);
    expect(await db.getAllKeys('attivita')).toEqual(['a2']);
  });
});
