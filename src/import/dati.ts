// Controllo del file dati.json prima di scriverlo nel database.
import { GRUPPI, VERSIONE_SCHEMA, type FileDati } from '../db/tipi.ts';

type Oggetto = Record<string, unknown>;

const eOggetto = (x: unknown): x is Oggetto =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const eTesto = (x: unknown): boolean => typeof x === 'string' && x.length > 0;
const eData = (x: unknown): boolean =>
  typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

const ePositivo = (x: unknown): boolean => typeof x === 'number' && x > 0;

type Controllo = [campo: string, valido: (x: unknown) => boolean];

const COMUNI: Controllo[] = [
  ['id', eTesto],
  ['creatoIl', eTesto],
  ['modificatoIl', eTesto],
];

const CAMPI = {
  piante: [
    ['slug', eTesto],
    ['nome', eTesto],
    ['specie', (x) => typeof x === 'string'],
    ['gruppo', (x) => (GRUPPI as unknown[]).includes(x)],
    ['archiviata', (x) => typeof x === 'boolean'],
  ],
  interventi: [
    ['piantaId', eTesto],
    ['data', eData],
    ['tipo', eTesto],
    ['descrizione', eTesto],
    ['fotoIds', Array.isArray],
  ],
  attivita: [
    ['piantaId', eTesto],
    ['tipo', eTesto],
    ['titolo', eTesto],
    ['finestraInizio', eData],
    ['finestraFine', eData],
    ['priorita', (x) => [1, 2, 3, 4].includes(x as number)],
    ['stato', (x) => ['da-fare', 'fatta', 'rimandata', 'saltata'].includes(x as string)],
  ],
  misure: [
    ['piantaId', eTesto],
    ['data', eData],
  ],
  // L'id diventa il nome del file nello ZIP: niente percorsi.
  foto: [
    ['id', (x) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)],
    ['piantaId', eTesto],
    ['data', eData],
    ['tipo', (x) => (TIPI_FOTO as unknown[]).includes(x)],
    ['lato', (x) => x === undefined || (LATI_FOTO as unknown[]).includes(x)],
    ['larghezza', ePositivo],
    ['altezza', ePositivo],
  ],
} satisfies Record<string, Controllo[]>;

const TIPI_FOTO = ['controllo', 'prima', 'dopo', 'dettaglio', 'problema'];
const LATI_FOTO = ['fronte', 'retro', 'sinistra', 'destra', 'alto'];
/** Elenchi che possono mancare nei file più semplici (l'import iniziale non ha foto). */
const FACOLTATIVI = new Set(['foto']);

export type Migrazioni = Record<number, (x: Oggetto) => Oggetto>;
/** Una funzione per ogni salto di versione dello schema: la 1 è la prima, non ne servono. */
export const MIGRAZIONI_DATI: Migrazioni = {};

export type Esito = { ok: true; dati: FileDati } | { ok: false; errori: string[] };

export function validaDati(
  originale: unknown,
  migrazioni: Migrazioni = MIGRAZIONI_DATI,
  corrente = VERSIONE_SCHEMA,
): Esito {
  if (!eOggetto(originale) || originale['formato'] !== 'bonsai-dati') {
    return { ok: false, errori: ['Non è un file di dati di Bonsai Diario.'] };
  }
  let x: Oggetto = originale;
  const dichiarata = x['schemaVersione'];
  if (typeof dichiarata !== 'number' || !Number.isInteger(dichiarata) || dichiarata < 1) {
    return {
      ok: false,
      errori: [`Versione del file non supportata: ${String(dichiarata)}.`],
    };
  }
  let versione: number = dichiarata;
  if (versione > corrente) {
    return {
      ok: false,
      errori: [
        `Il file è stato creato da una versione più recente dell’app (${versione}): aggiorna l’app e riprova.`,
      ],
    };
  }
  while (versione < corrente) {
    const migra: ((x: Oggetto) => Oggetto) | undefined = migrazioni[versione];
    if (!migra) {
      return { ok: false, errori: [`Versione del file non supportata: ${versione}.`] };
    }
    x = migra(x);
    if (x['schemaVersione'] === versione) {
      return {
        ok: false,
        errori: [`Migrazione dalla versione ${versione} non riuscita.`],
      };
    }
    versione = x['schemaVersione'] as number;
  }

  const errori: string[] = [];
  const idPiante = new Set<unknown>();
  for (const [elenco, controlli] of Object.entries(CAMPI)) {
    const righe = x[elenco];
    if (righe === undefined && FACOLTATIVI.has(elenco)) continue;
    if (!Array.isArray(righe)) {
      errori.push(`Manca l'elenco "${elenco}".`);
      continue;
    }
    righe.forEach((riga: unknown, i) => {
      const dove = `${elenco}[${i}]`;
      if (!eOggetto(riga)) return errori.push(`${dove}: non è un oggetto.`);
      for (const [campo, valido] of [...COMUNI, ...controlli]) {
        if (!valido(riga[campo])) errori.push(`${dove}.${campo}: valore non valido.`);
      }
      if (elenco === 'piante') idPiante.add(riga['id']);
      else if (!idPiante.has(riga['piantaId'])) {
        errori.push(`${dove}.piantaId: la pianta non è nel file.`);
      }
      if (
        elenco === 'attivita' &&
        String(riga['finestraInizio']) > String(riga['finestraFine'])
      ) {
        errori.push(`${dove}.finestraFine: precede l'inizio.`);
      }
    });
  }

  if (errori.length) return { ok: false, errori: errori.slice(0, 20) };
  return {
    ok: true,
    dati: {
      ...x,
      daRivedere: x['daRivedere'] ?? [],
      foto: x['foto'] ?? [],
    } as unknown as FileDati,
  };
}
