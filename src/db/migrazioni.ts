// Una funzione per ogni versione dello schema. Non modificare quelle già pubblicate.
import type { IDBPDatabase } from 'idb';
import type { SchemaDb } from './database';

type Migrazione = (db: IDBPDatabase<SchemaDb>) => void;

export const MIGRAZIONI: Migrazione[] = [
  // 1: tutti gli archivi del §4. Niente indice su "archiviata": i booleani non sono chiavi.
  (db) => {
    const piante = db.createObjectStore('piante', { keyPath: 'id' });
    piante.createIndex('slug', 'slug', { unique: true });

    const foto = db.createObjectStore('foto', { keyPath: 'id' });
    foto.createIndex('piantaId', 'piantaId');
    foto.createIndex('data', 'data');

    const interventi = db.createObjectStore('interventi', { keyPath: 'id' });
    interventi.createIndex('piantaId', 'piantaId');
    interventi.createIndex('data', 'data');

    const attivita = db.createObjectStore('attivita', { keyPath: 'id' });
    attivita.createIndex('piantaId', 'piantaId');
    attivita.createIndex('stato', 'stato');
    attivita.createIndex('finestraFine', 'finestraFine');

    const misure = db.createObjectStore('misure', { keyPath: 'id' });
    misure.createIndex('piantaId', 'piantaId');

    db.createObjectStore('impostazioni');
  },
];
