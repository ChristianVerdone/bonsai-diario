import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  apriDatabase,
  eliminaFoto,
  leggiFoto,
  salvaFoto,
  salvaPianta,
  type Database,
} from './database';
import {
  eliminaAttivita,
  eliminaIntervento,
  salvaAttivita,
  salvaIntervento,
  salvaMisura,
  type DatiAttivita,
  type DatiIntervento,
  type NuovaFoto,
} from './diario';

const immagine = () => ({
  blob: new Blob(['grande'], { type: 'image/jpeg' }),
  miniatura: new Blob(['piccola'], { type: 'image/jpeg' }),
  larghezza: 3,
  altezza: 4,
});
const nuova = (id: string): NuovaFoto => ({ id, tipo: 'dopo', immagine: immagine() });

let db: Database;
let piantaId: string;
let numero = 0;
let lavoro: DatiAttivita;
beforeEach(async () => {
  db = await apriDatabase(`diario-${numero++}`);
  const pianta = await salvaPianta(db, {
    slug: 'prova',
    nome: 'Prova',
    specie: '',
    gruppo: 'conifera',
    archiviata: false,
  });
  piantaId = pianta.id;
  lavoro = {
    piantaId,
    tipo: 'potatura',
    titolo: 'Potare',
    finestraInizio: '2027-03-01',
    finestraFine: '2027-03-31',
    priorita: 3,
    stato: 'da-fare',
    origine: 'importata',
  };
});

const intervento = (extra: Partial<DatiIntervento> = {}): DatiIntervento => ({
  id: 'i1',
  piantaId,
  data: '2027-03-10',
  tipo: 'potatura',
  descrizione: 'Potato',
  ...extra,
});

describe('attività fatta', () => {
  it('collega intervento, attività e foto in entrambi i versi', async () => {
    const a = await salvaAttivita(db, lavoro);
    await salvaIntervento(db, intervento({ attivitaId: a.id }), [nuova('f1')]);

    expect(await db.get('attivita', a.id)).toMatchObject({
      stato: 'fatta',
      interventoId: 'i1',
    });
    expect(await db.get('interventi', 'i1')).toMatchObject({
      attivitaId: a.id,
      fotoIds: ['f1'],
    });
    expect(await db.get('foto', 'f1')).toMatchObject({
      piantaId,
      interventoId: 'i1',
      data: '2027-03-10',
      tipo: 'dopo',
    });
  });

  it('ripetere il salvataggio non duplica foto né diario', async () => {
    await salvaIntervento(db, intervento(), [nuova('f1')]);
    await salvaIntervento(db, intervento(), [nuova('f1')]);

    expect(await db.count('interventi')).toBe(1);
    expect(await db.count('foto')).toBe(1);
    expect((await db.get('interventi', 'i1'))?.fotoIds).toEqual(['f1']);
  });

  it('modificando un intervento restano le foto di prima e il collegamento', async () => {
    const a = await salvaAttivita(db, lavoro);
    const primo = await salvaIntervento(db, intervento({ attivitaId: a.id }), [
      nuova('f1'),
    ]);
    await salvaIntervento(db, intervento({ descrizione: 'Corretto' }), [nuova('f2')]);

    expect(await db.get('interventi', 'i1')).toMatchObject({
      descrizione: 'Corretto',
      attivitaId: a.id,
      fotoIds: ['f1', 'f2'],
      creatoIl: primo.creatoIl,
    });
  });

  it('eliminando l’intervento l’attività torna da fare e le foto restano', async () => {
    const a = await salvaAttivita(db, lavoro);
    await salvaIntervento(db, intervento({ attivitaId: a.id }), [nuova('f1')]);
    await eliminaIntervento(db, 'i1');

    expect(await db.count('interventi')).toBe(0);
    const riaperta = await db.get('attivita', a.id);
    expect(riaperta?.stato).toBe('da-fare');
    expect(riaperta?.interventoId).toBeUndefined();
    const [foto] = await leggiFoto(db, piantaId);
    expect(foto?.interventoId).toBeUndefined();
  });

  it('eliminando l’attività l’intervento resta, senza il collegamento', async () => {
    const a = await salvaAttivita(db, lavoro);
    await salvaIntervento(db, intervento({ attivitaId: a.id }), []);
    await eliminaAttivita(db, a.id);

    expect(await db.count('attivita')).toBe(0);
    expect((await db.get('interventi', 'i1'))?.attivitaId).toBeUndefined();
  });
});

describe('eliminaFoto', () => {
  it('toglie la foto anche dalla voce di diario', async () => {
    await salvaIntervento(db, intervento(), [nuova('f1'), nuova('f2')]);
    await eliminaFoto(db, 'f1');

    expect((await db.get('interventi', 'i1'))?.fotoIds).toEqual(['f2']);
  });

  it('non tocca il diario per una foto non collegata', async () => {
    const foto = await salvaFoto(db, {
      ...immagine(),
      piantaId,
      data: '2027-03-01',
      tipo: 'controllo',
    });
    await eliminaFoto(db, foto.id);
    expect(await db.count('foto')).toBe(0);
  });
});

describe('salvaMisura', () => {
  it('crea e poi aggiorna la stessa misura', async () => {
    const creata = await salvaMisura(db, { piantaId, data: '2027-03-01', altezzaCm: 30 });
    await salvaMisura(db, { piantaId, data: '2027-03-01', altezzaCm: 31 }, creata.id);

    expect(await db.count('misure')).toBe(1);
    expect(await db.get('misure', creata.id)).toMatchObject({
      altezzaCm: 31,
      creatoIl: creata.creatoIl,
    });
  });
});
