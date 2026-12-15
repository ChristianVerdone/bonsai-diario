import 'fake-indexeddb/auto';
import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import { apriDatabase, salvaFoto, salvaPianta, type Database } from '../db/database';
import { salvaAttivita, salvaIntervento, salvaMisura } from '../db/diario';
import type { FileDati } from '../db/tipi';
import { creaBackup, percorsoFoto, percorsoMiniatura, stimaBackup } from './backup';

const jpg = (n: number) =>
  new Blob([new Uint8Array([0xff, 0xd8, n, 0xff, 0xd9])], { type: 'image/jpeg' });
const immagine = (n: number) => ({
  blob: jpg(n),
  miniatura: jpg(n + 100),
  larghezza: 30,
  altezza: 40,
});

let db: Database;
let numero = 0;
let piantaId: string;
beforeEach(async () => {
  db = await apriDatabase(`backup-${numero++}`);
  piantaId = (
    await salvaPianta(db, {
      slug: 'prova',
      nome: 'Pianta di prova',
      specie: 'Specie',
      gruppo: 'conifera',
      archiviata: false,
    })
  ).id;
});

const leggiZip = async (file: File) =>
  unzipSync(new Uint8Array(await file.arrayBuffer()));
const letto = async (file: File): Promise<FileDati> =>
  JSON.parse(strFromU8((await leggiZip(file))['dati.json']!)) as FileDati;

async function riempi() {
  const a = await salvaAttivita(db, {
    piantaId,
    tipo: 'potatura',
    titolo: 'Potare',
    finestraInizio: '2027-03-01',
    finestraFine: '2027-03-31',
    priorita: 3,
    stato: 'da-fare',
    origine: 'importata',
  });
  await salvaIntervento(
    db,
    {
      id: 'i1',
      piantaId,
      data: '2027-03-10',
      tipo: 'potatura',
      descrizione: 'Potato',
      attivitaId: a.id,
    },
    [{ id: 'f1', tipo: 'dopo', immagine: immagine(1) }],
  );
  await salvaMisura(db, { piantaId, data: '2027-03-10', altezzaCm: 30 });
  await salvaFoto(
    db,
    { ...immagine(2), piantaId, data: '2027-03-11', tipo: 'controllo', lato: 'fronte' },
    'f2',
  );
}

describe('creaBackup', () => {
  it('ha un nome con la data e dati.json per primo', async () => {
    await riempi();
    const { file } = await creaBackup(db, '2027-03-12');

    expect(file.name).toBe('bonsai-backup-2027-03-12.zip');
    expect(file.type).toBe('application/zip');
    const nomi = Object.keys(await leggiZip(file));
    expect(nomi[0]).toBe('dati.json');
    expect(nomi.sort()).toEqual(
      [
        'dati.json',
        percorsoFoto('f1'),
        percorsoMiniatura('f1'),
        percorsoFoto('f2'),
        percorsoMiniatura('f2'),
      ].sort(),
    );
  });

  it('salva tutti i record, senza byte delle foto, e la data del backup', async () => {
    await riempi();
    const { file, foto, saltate } = await creaBackup(db, '2027-03-12');
    const dati = await letto(file);

    expect(foto).toBe(2);
    expect(saltate).toEqual([]);
    expect(dati).toMatchObject({ formato: 'bonsai-dati', schemaVersione: 1 });
    expect(
      [dati.piante, dati.interventi, dati.attivita, dati.misure].map((x) => x.length),
    ).toEqual([1, 1, 1, 1]);
    expect(dati.foto.map((f) => f.id).sort()).toEqual(['f1', 'f2']);
    expect(dati.foto[0]).not.toHaveProperty('blob');
    expect(dati.foto[0]).not.toHaveProperty('miniatura');
    expect(dati.foto.find((f) => f.id === 'f1')).toMatchObject({
      piantaId,
      interventoId: 'i1',
      tipo: 'dopo',
      larghezza: 30,
    });
    expect(dati.impostazioni?.ultimoBackup).toBe('2027-03-12');
    expect(dati.piante[0]!.fotoRiferimentoId).toBe('f2');
  });

  it('copia i byte delle foto così come sono', async () => {
    await riempi();
    const zip = await leggiZip((await creaBackup(db, '2027-03-12')).file);

    expect([...zip[percorsoFoto('f1')]!]).toEqual([0xff, 0xd8, 1, 0xff, 0xd9]);
    expect([...zip[percorsoMiniatura('f2')]!]).toEqual([0xff, 0xd8, 102, 0xff, 0xd9]);
  });

  it('senza dati produce comunque un backup valido', async () => {
    const vuoto = await apriDatabase(`backup-vuoto-${numero++}`);
    const { file, foto } = await creaBackup(vuoto, '2027-03-12');

    expect(foto).toBe(0);
    expect(Object.keys(await leggiZip(file))).toEqual(['dati.json']);
  });

  it('salta e segnala una foto illeggibile senza far fallire il backup', async () => {
    await riempi();
    const leggi = async (b: Blob) => {
      const byte = new Uint8Array(await b.arrayBuffer());
      if (byte[2] === 2) throw new DOMException('rovinata', 'NotReadableError');
      return byte.buffer as ArrayBuffer;
    };

    const { file, foto, saltate } = await creaBackup(db, '2027-03-12', leggi);
    const dati = await letto(file);
    const nomi = Object.keys(await leggiZip(file));

    expect(foto).toBe(1);
    expect(saltate).toEqual([{ piantaNome: 'Pianta di prova', data: '2027-03-11' }]);
    expect(dati.foto.map((f) => f.id)).toEqual(['f1']);
    expect(nomi).not.toContain(percorsoFoto('f2'));
    expect(nomi).not.toContain(percorsoMiniatura('f2'));
  });
});

describe('stimaBackup', () => {
  it('conta le foto e i loro byte', async () => {
    await riempi();
    expect(await stimaBackup(db)).toEqual({ foto: 2, byte: 4 * 5 });
  });
});
