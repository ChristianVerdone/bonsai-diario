import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { ordina } from '../foto/linea';
import { MIGRAZIONI } from './migrazioni';
import {
  IMPOSTAZIONI_INIZIALI,
  type Attivita,
  type FileDati,
  type Foto,
  type Impostazioni,
  type Intervento,
  type Misura,
  type Pianta,
} from './tipi';

export interface SchemaDb extends DBSchema {
  piante: { key: string; value: Pianta; indexes: { slug: string } };
  foto: { key: string; value: Foto; indexes: { piantaId: string; data: string } };
  interventi: {
    key: string;
    value: Intervento;
    indexes: { piantaId: string; data: string };
  };
  attivita: {
    key: string;
    value: Attivita;
    indexes: { piantaId: string; stato: string; finestraFine: string };
  };
  misure: { key: string; value: Misura; indexes: { piantaId: string } };
  impostazioni: { key: string; value: Impostazioni };
}

export type Database = IDBPDatabase<SchemaDb>;

export async function apriDatabase(nome = 'bonsai-diario'): Promise<Database> {
  const db: Database = await openDB<SchemaDb>(nome, MIGRAZIONI.length, {
    upgrade(nuovo, daVersione) {
      for (const migra of MIGRAZIONI.slice(daVersione)) migra(nuovo);
    },
    // Una versione più recente dell'app vuole aggiornare: libera il database.
    blocking: () => db.close(),
  });
  return db;
}

type DatiPianta = Omit<Pianta, 'id' | 'creatoIl' | 'modificatoIl'>;

/** Crea o aggiorna una pianta; le date le mette il database. */
export async function salvaPianta(
  db: Database,
  dati: DatiPianta,
  id?: string,
): Promise<Pianta> {
  const adesso = new Date().toISOString();
  const prima = id ? await db.get('piante', id) : undefined;
  const pianta: Pianta = {
    ...dati,
    id: id ?? crypto.randomUUID(),
    creatoIl: prima?.creatoIl ?? adesso,
    modificatoIl: adesso,
  };
  await db.put('piante', pianta);
  return pianta;
}

const COLLEGATI = ['foto', 'interventi', 'attivita', 'misure'] as const;

/** Elimina la pianta con tutto il suo storico. */
export async function eliminaPianta(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['piante', ...COLLEGATI], 'readwrite');
  await tx.objectStore('piante').delete(id);
  for (const nome of COLLEGATI) {
    const archivio = tx.objectStore(nome);
    for (const chiave of await archivio.index('piantaId').getAllKeys(id)) {
      await archivio.delete(chiave);
    }
  }
  await tx.done;
}

export type DatiFoto = Omit<Foto, 'id' | 'creatoIl' | 'modificatoIl'>;

export async function leggiFoto(db: Database, piantaId: string): Promise<Foto[]> {
  return ordina(await db.getAllFromIndex('foto', 'piantaId', piantaId));
}

/** La guida per l'inquadratura è una foto di controllo vista di fronte (§10). */
const adattaComeRiferimento = (f: Pick<Foto, 'tipo' | 'lato'>) =>
  f.tipo === 'controllo' && f.lato === 'fronte';

// WebKit perde il contenuto di un Blob letto da IndexedDB e risalvato così com'è
// (bug 235687): si scrive sempre una copia fatta in memoria.
const copia = async (b: Blob) => new Blob([await b.arrayBuffer()], { type: b.type });

/** Crea o aggiorna una foto; la prima adatta diventa il riferimento della pianta. */
export async function salvaFoto(
  db: Database,
  dati: DatiFoto,
  id?: string,
): Promise<Foto> {
  // Prima della transazione: aspettare altro al suo interno la chiuderebbe.
  const [blob, miniatura] = await Promise.all([copia(dati.blob), copia(dati.miniatura)]);
  const adesso = new Date().toISOString();
  const tx = db.transaction(['piante', 'foto'], 'readwrite');
  const prima = id ? await tx.objectStore('foto').get(id) : undefined;
  const foto: Foto = {
    ...dati,
    blob,
    miniatura,
    id: id ?? crypto.randomUUID(),
    creatoIl: prima?.creatoIl ?? adesso,
    modificatoIl: adesso,
  };
  await tx.objectStore('foto').put(foto);
  const pianta = await tx.objectStore('piante').get(foto.piantaId);
  if (pianta && !pianta.fotoRiferimentoId && adattaComeRiferimento(foto)) {
    await tx.objectStore('piante').put({
      ...pianta,
      fotoRiferimentoId: foto.id,
      modificatoIl: adesso,
    });
  }
  await tx.done;
  return foto;
}

/** Se era il riferimento, passa alla foto adatta più vecchia rimasta. */
export async function eliminaFoto(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['piante', 'foto', 'interventi'], 'readwrite');
  const archivio = tx.objectStore('foto');
  const foto = await archivio.get(id);
  if (foto) {
    await archivio.delete(id);
    const intervento = foto.interventoId
      ? await tx.objectStore('interventi').get(foto.interventoId)
      : undefined;
    if (intervento) {
      await tx.objectStore('interventi').put({
        ...intervento,
        fotoIds: intervento.fotoIds.filter((f) => f !== id),
        modificatoIl: new Date().toISOString(),
      });
    }
    const pianta = await tx.objectStore('piante').get(foto.piantaId);
    if (pianta?.fotoRiferimentoId === id) {
      const rimaste = await archivio.index('piantaId').getAll(foto.piantaId);
      const erede = ordina(rimaste.filter(adattaComeRiferimento)).at(-1);
      await tx.objectStore('piante').put({
        ...pianta,
        fotoRiferimentoId: erede?.id,
        modificatoIl: new Date().toISOString(),
      });
    }
  }
  await tx.done;
}

export async function leggiStorico(db: Database, piantaId: string) {
  const [attivita, interventi, misure] = await Promise.all([
    db.getAllFromIndex('attivita', 'piantaId', piantaId),
    db.getAllFromIndex('interventi', 'piantaId', piantaId),
    db.getAllFromIndex('misure', 'piantaId', piantaId),
  ]);
  attivita.sort((a, b) => a.finestraInizio.localeCompare(b.finestraInizio));
  interventi.sort((a, b) => b.data.localeCompare(a.data));
  misure.sort((a, b) => b.data.localeCompare(a.data));
  return { attivita, interventi, misure };
}

export async function leggiImpostazioni(db: Database): Promise<Impostazioni> {
  return (await db.get('impostazioni', 'generali')) ?? IMPOSTAZIONI_INIZIALI;
}

/** Cambia solo i campi dati, lasciando gli altri com'erano. */
export async function aggiornaImpostazioni(
  db: Database,
  parziale: Partial<Impostazioni>,
): Promise<void> {
  const tx = db.transaction('impostazioni', 'readwrite');
  const attuali = (await tx.store.get('generali')) ?? IMPOSTAZIONI_INIZIALI;
  await tx.store.put({ ...attuali, ...parziale }, 'generali');
  await tx.done;
}

export type ModoImport = 'aggiungi' | 'sostituisci';
export type Conteggi = Record<
  'piante' | 'interventi' | 'attivita' | 'misure',
  { nuovi: number; presenti: number }
>;

const ELENCHI = ['interventi', 'attivita', 'misure'] as const;

/**
 * Carica un file di dati. "aggiungi" non sovrascrive mai; "sostituisci" svuota prima.
 * Con `prova` calcola solo i conteggi, senza scrivere.
 */
export async function importaDati(
  db: Database,
  dati: FileDati,
  modo: ModoImport,
  prova = false,
): Promise<Conteggi> {
  const conteggi: Conteggi = {
    piante: { nuovi: 0, presenti: 0 },
    interventi: { nuovi: 0, presenti: 0 },
    attivita: { nuovi: 0, presenti: 0 },
    misure: { nuovi: 0, presenti: 0 },
  };
  // Dentro la transazione si aspettano solo richieste al database, o si chiude da sola.
  const tx = db.transaction(
    ['piante', 'foto', 'interventi', 'attivita', 'misure', 'impostazioni'],
    'readwrite',
  );
  const piante = tx.objectStore('piante');
  // La guida per l'inquadratura non sta nel file: va conservata quando si sostituisce.
  const riferimenti = new Map<string, string>();

  if (modo === 'sostituisci' && !prova) {
    for (const p of await piante.getAll()) {
      if (p.fotoRiferimentoId) riferimenti.set(p.id, p.fotoRiferimentoId);
    }
    await piante.clear();
    for (const nome of ELENCHI) await tx.objectStore(nome).clear();
    await tx.objectStore('impostazioni').clear();
    const restano = new Set(dati.piante.map((p) => p.id));
    const foto = tx.objectStore('foto');
    let cursore = await foto.openCursor();
    while (cursore) {
      if (!restano.has(cursore.value.piantaId)) await cursore.delete();
      cursore = await cursore.continue();
    }
  }

  // Una pianta con lo stesso nome breve di una esistente non va duplicata.
  const rinominate = new Map<string, string>();
  for (const pianta of dati.piante) {
    const esistente =
      (await piante.get(pianta.id)) ?? (await piante.index('slug').get(pianta.slug));
    if (esistente && modo === 'aggiungi') {
      conteggi.piante.presenti++;
      rinominate.set(pianta.id, esistente.id);
    } else {
      conteggi.piante.nuovi++;
      if (!prova) {
        const riferimento = riferimenti.get(pianta.id);
        await piante.put(
          riferimento ? { ...pianta, fotoRiferimentoId: riferimento } : pianta,
        );
      }
    }
  }

  for (const nome of ELENCHI) {
    const archivio = tx.objectStore(nome);
    for (const record of dati[nome]) {
      if (modo === 'aggiungi' && (await archivio.getKey(record.id))) {
        conteggi[nome].presenti++;
        continue;
      }
      conteggi[nome].nuovi++;
      if (!prova) {
        const piantaId = rinominate.get(record.piantaId) ?? record.piantaId;
        await archivio.put({ ...record, piantaId });
      }
    }
  }

  if (dati.impostazioni && !prova) {
    const impostazioni = tx.objectStore('impostazioni');
    if (!(await impostazioni.getKey('generali'))) {
      await impostazioni.put(dati.impostazioni, 'generali');
    }
  }

  await tx.done;
  return conteggi;
}
