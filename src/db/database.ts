import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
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

  if (modo === 'sostituisci' && !prova) {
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
      if (!prova) await piante.put(pianta);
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
