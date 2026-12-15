import 'fake-indexeddb/auto';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  apriDatabase,
  eliminaFoto,
  leggiFoto,
  salvaFoto,
  salvaPianta,
  type Database,
} from '../db/database';
import { salvaAttivita, salvaIntervento, salvaMisura } from '../db/diario';
import { creaBackup, percorsoFoto, percorsoMiniatura } from '../export/backup';
import {
  anteprimaRipristino,
  leggiBackup,
  ripristina,
  type Letto,
  type ModoRipristino,
} from './ripristino';

const jpg = (n: number) =>
  new Blob([new Uint8Array([0xff, 0xd8, n, 0xff, 0xd9])], { type: 'image/jpeg' });
const immagine = (n: number) => ({
  blob: jpg(n),
  miniatura: jpg(n + 100),
  larghezza: 30,
  altezza: 40,
});
const pausa = () => new Promise((r) => setTimeout(r, 5));

let numero = 0;
const nuovoDb = () => apriDatabase(`ripristino-${numero++}`);
let db: Database;
let piantaId: string;

/** Una pianta con diario, attività, misura e due foto (f1 nel diario, f2 di controllo). */
async function riempi(d: Database): Promise<string> {
  const pianta = await salvaPianta(d, {
    slug: 'prova',
    nome: 'Pianta di prova',
    specie: 'Specie',
    gruppo: 'conifera',
    archiviata: false,
  });
  const attivita = await salvaAttivita(d, {
    piantaId: pianta.id,
    tipo: 'potatura',
    titolo: 'Potare',
    finestraInizio: '2027-03-01',
    finestraFine: '2027-03-31',
    priorita: 3,
    stato: 'da-fare',
    origine: 'importata',
  });
  await salvaIntervento(
    d,
    {
      id: 'i1',
      piantaId: pianta.id,
      data: '2027-03-10',
      tipo: 'potatura',
      descrizione: 'Potato',
      attivitaId: attivita.id,
    },
    [{ id: 'f1', tipo: 'dopo', immagine: immagine(1) }],
  );
  await salvaMisura(d, { piantaId: pianta.id, data: '2027-03-10', altezzaCm: 30 });
  await salvaFoto(
    d,
    {
      ...immagine(2),
      piantaId: pianta.id,
      data: '2027-03-11',
      tipo: 'controllo',
      lato: 'fronte',
    },
    'f2',
  );
  return pianta.id;
}

const backupDi = async (d: Database) => (await creaBackup(d, '2027-03-12')).file;

async function leggi(file: Blob): Promise<Letto> {
  const esito = await leggiBackup(file);
  if (!esito.ok) throw new Error(esito.errori.join(' '));
  return esito.backup;
}

async function ripristinaIn(d: Database, file: Blob, modo: ModoRipristino) {
  return ripristina(d, file, await leggi(file), modo);
}

const senza = async (file: File, ...nomi: string[]) => {
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
  for (const nome of nomi) delete zip[nome];
  return new Blob([zipSync(zip)]);
};

beforeEach(async () => {
  db = await nuovoDb();
  piantaId = await riempi(db);
});

describe('leggiBackup', () => {
  it('legge i dati e quali foto hanno entrambe le immagini', async () => {
    const { dati, presenti } = await leggi(await backupDi(db));

    expect(dati.piante.map((p) => p.nome)).toEqual(['Pianta di prova']);
    expect([...presenti].sort()).toEqual(['f1', 'f2']);
  });

  it('non conta una foto a cui manca la miniatura', async () => {
    const file = await senza(await backupDi(db), percorsoMiniatura('f2'));

    expect([...(await leggi(file)).presenti]).toEqual(['f1']);
  });

  it('rifiuta ciò che non è un backup, con un messaggio', async () => {
    const casuale = new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])]);
    const senzaDati = new Blob([zipSync({ 'altro.txt': strToU8('ciao') })]);
    const rotto = new Blob([zipSync({ 'dati.json': strToU8('{non json') })]);
    const futuro = new Blob([
      zipSync({
        'dati.json': strToU8(
          JSON.stringify({ formato: 'bonsai-dati', schemaVersione: 99 }),
        ),
      }),
    ]);

    for (const file of [casuale, senzaDati, rotto, futuro]) {
      const esito = await leggiBackup(file);
      expect(esito.ok).toBe(false);
      if (!esito.ok) expect(esito.errori[0]).toMatch(/\S/);
    }
    const esito = await leggiBackup(futuro);
    expect(!esito.ok && esito.errori[0]).toContain('più recente');
  });
});

describe('byte che somigliano a un ZIP', () => {
  // Le foto vere sono quasi casuali: possono contenere le sequenze di un ZIP.
  const insidioso = (n: number) =>
    new Blob(
      [
        new Uint8Array([
          0xff,
          0xd8,
          0x50,
          0x4b,
          0x07,
          0x08,
          0x50,
          0x4b,
          0x03,
          0x04,
          0x50,
          0x4b,
          0x01,
          0x02,
          0x50,
          0x4b,
          0x05,
          0x06,
          n,
          0xff,
          0xd9,
        ]),
      ],
      { type: 'image/jpeg' },
    );

  it('le foto tornano identiche', async () => {
    const d = await nuovoDb();
    const pianta = await salvaPianta(d, {
      slug: 'insidia',
      nome: 'Insidia',
      specie: '',
      gruppo: 'conifera',
      archiviata: false,
    });
    for (const id of ['x1', 'x2', 'x3']) {
      await salvaFoto(
        d,
        {
          blob: insidioso(1),
          miniatura: insidioso(2),
          larghezza: 3,
          altezza: 4,
          piantaId: pianta.id,
          data: '2027-03-01',
          tipo: 'controllo',
        },
        id,
      );
    }
    const file = await backupDi(d);
    const altro = await nuovoDb();

    const letto = await leggi(file);
    expect([...letto.presenti].sort()).toEqual(['x1', 'x2', 'x3']);
    await ripristina(altro, file, letto, 'sostituisci');

    for (const id of ['x1', 'x2', 'x3']) {
      const f = (await altro.get('foto', id))!;
      expect(new Uint8Array(await f.blob.arrayBuffer())).toEqual(
        new Uint8Array(await insidioso(1).arrayBuffer()),
      );
      expect(new Uint8Array(await f.miniatura.arrayBuffer())).toEqual(
        new Uint8Array(await insidioso(2).arrayBuffer()),
      );
    }
  });
});

describe('ripristina in un database vuoto', () => {
  it.each<ModoRipristino>(['sostituisci', 'unisci'])(
    'con "%s" rimette tutto',
    async (modo) => {
      const file = await backupDi(db);
      const altro = await nuovoDb();

      const esito = await ripristinaIn(altro, file, modo);

      expect(esito.elenchi.foto).toEqual({ nuovi: 2, aggiornati: 0, invariati: 0 });
      expect(await altro.getAll('piante')).toEqual(await db.getAll('piante'));
      expect(await altro.getAll('interventi')).toEqual(await db.getAll('interventi'));
      expect(await altro.getAll('attivita')).toEqual(await db.getAll('attivita'));
      expect(await altro.getAll('misure')).toEqual(await db.getAll('misure'));
      const foto = await leggiFoto(altro, piantaId);
      expect(foto.map((f) => f.id).sort()).toEqual(['f1', 'f2']);
      const f1 = foto.find((f) => f.id === 'f1')!;
      expect([...new Uint8Array(await f1.blob.arrayBuffer())]).toEqual([
        0xff, 0xd8, 1, 0xff, 0xd9,
      ]);
      expect([...new Uint8Array(await f1.miniatura.arrayBuffer())]).toEqual([
        0xff, 0xd8, 101, 0xff, 0xd9,
      ]);
      expect(f1).toMatchObject({ interventoId: 'i1', tipo: 'dopo', larghezza: 30 });
      expect((await altro.get('piante', piantaId))?.fotoRiferimentoId).toBe('f2');
      expect((await altro.get('impostazioni', 'generali'))?.ultimoBackup).toBe(
        '2027-03-12',
      );
    },
  );

  it('segnala quante foto non erano nel file e ripara i collegamenti', async () => {
    const file = await senza(
      await backupDi(db),
      percorsoFoto('f2'),
      percorsoMiniatura('f2'),
      percorsoFoto('f1'),
    );
    const altro = await nuovoDb();
    const letto = await leggi(file);

    const anteprima = await anteprimaRipristino(altro, letto, 'unisci');
    await ripristina(altro, file, letto, 'unisci');

    expect(anteprima.senzaFile).toBe(2);
    expect(await altro.count('foto')).toBe(0);
    expect((await altro.get('interventi', 'i1'))?.fotoIds).toEqual([]);
    expect((await altro.get('piante', piantaId))?.fotoRiferimentoId).toBeUndefined();
  });

  it('ripara il collegamento a un’attività che non c’è più', async () => {
    const file = await backupDi(db);
    const letto = await leggi(file);
    letto.dati.attivita = [];
    const altro = await nuovoDb();

    await ripristina(altro, file, letto, 'sostituisci');

    expect((await altro.get('interventi', 'i1'))?.attivitaId).toBeUndefined();
  });

  it('se qualcosa va storto non lascia foto a metà', async () => {
    const file = await backupDi(db);
    const letto = await leggi(file);
    letto.dati.misure = [{} as never];
    const altro = await nuovoDb();

    await expect(ripristina(altro, file, letto, 'sostituisci')).rejects.toBeDefined();

    expect(await altro.count('foto')).toBe(0);
    expect(await altro.count('piante')).toBe(0);
  });
});

describe('un ripristino che fallisce', () => {
  it('non toglie le foto che il telefono aveva già', async () => {
    const file = await backupDi(db);
    const altro = await nuovoDb();
    await ripristinaIn(altro, file, 'sostituisci');
    const letto = await leggi(file);
    letto.dati.misure = [{} as never];

    await expect(ripristina(altro, file, letto, 'sostituisci')).rejects.toBeDefined();

    expect((await altro.getAllKeys('foto')).sort()).toEqual(['f1', 'f2']);
    expect(await altro.count('piante')).toBe(1);
  });
});

describe('sostituisci', () => {
  it('toglie quello che non è nel backup, foto comprese', async () => {
    const file = await backupDi(db);
    const altro = await nuovoDb();
    const estranea = await salvaPianta(altro, {
      slug: 'estranea',
      nome: 'Estranea',
      specie: '',
      gruppo: 'latifoglia',
      archiviata: false,
    });
    await salvaFoto(altro, {
      ...immagine(9),
      piantaId: estranea.id,
      data: '2027-01-01',
      tipo: 'controllo',
    });

    await ripristinaIn(altro, file, 'sostituisci');

    expect((await altro.getAll('piante')).map((p) => p.slug)).toEqual(['prova']);
    expect((await altro.getAllKeys('foto')).sort()).toEqual(['f1', 'f2']);
  });

  it('nell’anteprima dice quanto verrà cancellato', async () => {
    const letto = await leggi(await backupDi(db));
    const altro = await nuovoDb();
    await riempi(altro);
    await salvaPianta(altro, {
      slug: 'estranea',
      nome: 'Estranea',
      specie: '',
      gruppo: 'latifoglia',
      archiviata: false,
    });

    const anteprima = await anteprimaRipristino(altro, letto, 'sostituisci');

    expect(anteprima.daCancellare).toMatchObject({ piante: 2, foto: 2, interventi: 1 });
    expect(anteprima.elenchi.piante).toEqual({ nuovi: 1, aggiornati: 0, invariati: 0 });
  });
});

describe('unisci', () => {
  async function copiaIn(): Promise<{ altro: Database; vecchio: File }> {
    const vecchio = await backupDi(db);
    const altro = await nuovoDb();
    await ripristinaIn(altro, vecchio, 'sostituisci');
    await pausa();
    return { altro, vecchio };
  }

  it('tiene i record più recenti del telefono', async () => {
    const { altro, vecchio } = await copiaIn();
    await salvaPianta(
      altro,
      { ...(await altro.get('piante', piantaId))!, nome: 'Rinominata sul telefono' },
      piantaId,
    );

    const esito = await ripristinaIn(altro, vecchio, 'unisci');

    expect((await altro.get('piante', piantaId))?.nome).toBe('Rinominata sul telefono');
    expect(esito.elenchi.piante).toEqual({ nuovi: 0, aggiornati: 0, invariati: 1 });
    expect(esito.elenchi.foto).toEqual({ nuovi: 0, aggiornati: 0, invariati: 2 });
  });

  it('prende i record più recenti del backup e quelli che mancano', async () => {
    const { altro } = await copiaIn();
    await salvaPianta(
      db,
      { ...(await db.get('piante', piantaId))!, nome: 'Nuovo nome' },
      piantaId,
    );
    await salvaMisura(db, { piantaId, data: '2027-06-01', altezzaCm: 33 });
    await salvaFoto(
      db,
      { ...immagine(5), piantaId, data: '2027-06-01', tipo: 'controllo' },
      'f3',
    );
    const nuovo = await backupDi(db);

    const esito = await ripristinaIn(altro, nuovo, 'unisci');

    expect((await altro.get('piante', piantaId))?.nome).toBe('Nuovo nome');
    expect(await altro.count('misure')).toBe(2);
    expect((await altro.getAllKeys('foto')).sort()).toEqual(['f1', 'f2', 'f3']);
    expect(esito.elenchi.piante.aggiornati).toBe(1);
    expect(esito.elenchi.misure.nuovi).toBe(1);
    expect(esito.elenchi.foto.nuovi).toBe(1);
  });

  it('conserva quello che esiste solo sul telefono', async () => {
    const { altro, vecchio } = await copiaIn();
    await salvaMisura(altro, { piantaId, data: '2027-09-01', altezzaCm: 40 });

    await ripristinaIn(altro, vecchio, 'unisci');

    expect(await altro.count('misure')).toBe(2);
  });

  it('non sovrascrive una foto più recente del telefono', async () => {
    const { altro, vecchio } = await copiaIn();
    const f2 = (await leggiFoto(altro, piantaId)).find((f) => f.id === 'f2')!;
    await salvaFoto(altro, { ...f2, nota: 'Del telefono' }, 'f2');

    await ripristinaIn(altro, vecchio, 'unisci');

    expect((await altro.get('foto', 'f2'))?.nota).toBe('Del telefono');
  });

  it('collega a una pianta con lo stesso nome breve ma un altro id', async () => {
    const file = await backupDi(db);
    const altro = await nuovoDb();
    const esistente = await salvaPianta(altro, {
      slug: 'prova',
      nome: 'Già presente',
      specie: '',
      gruppo: 'conifera',
      archiviata: false,
    });

    await ripristinaIn(altro, file, 'unisci');

    expect(await altro.count('piante')).toBe(1);
    expect(
      (await altro.getAllFromIndex('interventi', 'piantaId', esistente.id)).length,
    ).toBe(1);
    expect((await leggiFoto(altro, esistente.id)).length).toBe(2);
    // La pianta del telefono è più recente: i suoi dati restano.
    expect((await altro.get('piante', esistente.id))?.nome).toBe('Già presente');
  });

  it('un’eliminazione fatta dopo il backup viene annullata', async () => {
    const { altro, vecchio } = await copiaIn();
    await eliminaFoto(altro, 'f1');

    await ripristinaIn(altro, vecchio, 'unisci');

    expect(await altro.get('foto', 'f1')).toBeDefined();
  });
});
