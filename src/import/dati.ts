// Controllo del file dati.json prima di scriverlo nel database.
import { GRUPPI, VERSIONE_SCHEMA, type FileDati } from '../db/tipi.ts';

type Oggetto = Record<string, unknown>;

const eOggetto = (x: unknown): x is Oggetto =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const eTesto = (x: unknown): boolean => typeof x === 'string' && x.length > 0;
const eData = (x: unknown): boolean =>
  typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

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
} satisfies Record<string, Controllo[]>;

export type Esito = { ok: true; dati: FileDati } | { ok: false; errori: string[] };

export function validaDati(x: unknown): Esito {
  if (!eOggetto(x) || x['formato'] !== 'bonsai-dati') {
    return { ok: false, errori: ['Non è un file di dati di Bonsai Diario.'] };
  }
  if (x['schemaVersione'] !== VERSIONE_SCHEMA) {
    return {
      ok: false,
      errori: [`Versione del file non supportata: ${String(x['schemaVersione'])}.`],
    };
  }

  const errori: string[] = [];
  const idPiante = new Set<unknown>();
  for (const [elenco, controlli] of Object.entries(CAMPI)) {
    const righe = x[elenco];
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
    dati: { ...x, daRivedere: x['daRivedere'] ?? [], foto: [] } as unknown as FileDati,
  };
}
