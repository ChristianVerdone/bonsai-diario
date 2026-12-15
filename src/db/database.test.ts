import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aggiornaImpostazioni,
  apriDatabase,
  eliminaFoto,
  eliminaPianta,
  importaDati,
  leggiFoto,
  leggiImpostazioni,
  leggiStorico,
  salvaFoto,
  salvaPianta,
  type Database,
  type DatiFoto,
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

describe('foto', () => {
  const dati = (extra: Partial<DatiFoto> = {}): DatiFoto => ({
    piantaId: 'p1',
    data: '2027-03-01',
    tipo: 'controllo',
    lato: 'fronte',
    blob: new Blob(['grande']),
    miniatura: new Blob(['piccola']),
    larghezza: 1920,
    altezza: 2560,
    ...extra,
  });
  const riferimento = async () => (await db.get('piante', 'p1'))?.fotoRiferimentoId;

  beforeEach(async () => {
    await db.put('piante', pianta('p1', 'prima'));
  });

  it('usa come riferimento la prima foto di controllo vista di fronte', async () => {
    await salvaFoto(db, dati({ lato: 'retro' }));
    await salvaFoto(db, dati({ tipo: 'dettaglio' }));
    expect(await riferimento()).toBeUndefined();

    const prima = await salvaFoto(db, dati());
    await salvaFoto(db, dati({ data: '2027-06-01' }));

    expect(await riferimento()).toBe(prima.id);
  });

  it('elimina e passa il riferimento alla foto adatta più vecchia', async () => {
    const prima = await salvaFoto(db, dati({ data: '2027-03-01' }));
    const terza = await salvaFoto(db, dati({ data: '2027-09-01' }));
    const seconda = await salvaFoto(db, dati({ data: '2027-06-01' }));

    await eliminaFoto(db, prima.id);
    expect(await riferimento()).toBe(seconda.id);

    await eliminaFoto(db, seconda.id);
    await eliminaFoto(db, terza.id);
    expect(await riferimento()).toBeUndefined();
    expect(await leggiFoto(db, 'p1')).toEqual([]);
  });

  it('modifica una foto conservando la data di creazione', async () => {
    const creata = await salvaFoto(db, dati());
    const cambiata = await salvaFoto(db, dati({ nota: 'Filo tolto' }), creata.id);

    expect(cambiata.creatoIl).toBe(creata.creatoIl);
    expect((await leggiFoto(db, 'p1')).map((f) => f.nota)).toEqual(['Filo tolto']);
  });

  // Su WebKit un Blob riletto e risalvato perde il contenuto (bug 235687).
  it('salva sempre una copia dei byte, anche quando cambiano solo i dettagli', async () => {
    const creata = await salvaFoto(db, dati());
    const [letta] = await leggiFoto(db, 'p1');
    const blob = new Blob(['grande'], { type: 'image/jpeg' });
    const miniatura = new Blob(['piccola'], { type: 'image/jpeg' });
    const spie = [vi.spyOn(blob, 'arrayBuffer'), vi.spyOn(miniatura, 'arrayBuffer')];

    await salvaFoto(db, { ...letta!, blob, miniatura, nota: 'Cambiata' }, creata.id);

    for (const spia of spie) expect(spia).toHaveBeenCalledOnce();
    const [riletta] = await leggiFoto(db, 'p1');
    expect(await riletta!.blob.text()).toBe('grande');
    expect(await riletta!.miniatura.text()).toBe('piccola');
    expect(riletta!.blob.type).toBe('image/jpeg');
  });

  it('"sostituisci" conserva foto e riferimento delle piante che restano', async () => {
    const tenuta = await salvaFoto(db, dati());

    await importaDati(db, file(), 'sostituisci');

    expect(await db.getAllKeys('foto')).toEqual([tenuta.id]);
    expect(await riferimento()).toBe(tenuta.id);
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

describe('impostazioni', () => {
  it('aggiorna solo i campi indicati, partendo dai valori iniziali', async () => {
    const db = await apriDatabase('impostazioni-prova');

    await aggiornaImpostazioni(db, { ultimoBackup: '2027-03-12' });
    await aggiornaImpostazioni(db, { regoleComuni: ['Regola.'] });

    expect(await leggiImpostazioni(db)).toEqual({
      mesiControllo: [3, 6, 9, 12],
      regoleComuni: ['Regola.'],
      ultimoBackup: '2027-03-12',
    });
  });
});
