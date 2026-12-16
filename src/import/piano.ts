// Import di piano.json scritto da Claude (§6.1): validazione, doppioni e scrittura.
import type { Database } from '../db/database';
import type { Attivita, Pianta, Priorita, TipoIntervento } from '../db/tipi';
import { daFare } from '../diario/agenda';
import { TIPI_INTERVENTO } from '../ui/voci';

export type VocePiano = {
  /** Lo slug della pianta. */
  pianta: string;
  tipo: TipoIntervento;
  titolo: string;
  dettagli?: string;
  finestraInizio: string;
  finestraFine: string;
  condizione?: string;
  priorita: Priorita;
  motivo?: string;
};
export type Piano = { note?: string; attivita: VocePiano[] };
export type EsitoPiano = { ok: true; piano: Piano } | { ok: false; errori: string[] };

/** Il primo oggetto JSON nel testo: Claude spesso lo racchiude in un blocco di codice. */
export function estraiJson(testo: string): unknown {
  return JSON.parse(testo.slice(testo.indexOf('{'), testo.lastIndexOf('}') + 1));
}

const eOggetto = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const eTesto = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
/** Una data che esiste davvero: 2027-02-30 no. */
const eData = (x: unknown) => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(`${x}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(x);
};

const OBBLIGATORI: [keyof VocePiano, (x: unknown) => boolean][] = [
  ['pianta', eTesto],
  ['tipo', (x) => typeof x === 'string' && Object.hasOwn(TIPI_INTERVENTO, x)],
  ['titolo', eTesto],
  ['finestraInizio', eData],
  ['finestraFine', eData],
  ['priorita', (x) => [1, 2, 3, 4].includes(x as number)],
];
const FACOLTATIVI = ['dettagli', 'condizione', 'motivo'] as const;

export function validaPiano(x: unknown): EsitoPiano {
  const no = (...errori: string[]): EsitoPiano => ({ ok: false, errori });
  if (!eOggetto(x) || x['formato'] !== 'bonsai-piano') {
    return no('Non è un piano di Claude: manca "formato": "bonsai-piano".');
  }
  if (x['versione'] !== 1) {
    return no(`Versione del piano non supportata: ${String(x['versione'])}.`);
  }
  if (!Array.isArray(x['attivita'])) return no('Manca l’elenco "attivita".');

  const errori: string[] = [];
  if (x['note'] != null && typeof x['note'] !== 'string') {
    errori.push('note: valore non valido.');
  }
  const attivita: VocePiano[] = [];
  x['attivita'].forEach((riga: unknown, i) => {
    const dove = `attivita[${i}]`;
    if (!eOggetto(riga)) return errori.push(`${dove}: non è un oggetto.`);
    const voce: Record<string, unknown> = {};
    for (const [campo, valido] of OBBLIGATORI) {
      if (!valido(riga[campo])) errori.push(`${dove}.${campo}: valore non valido.`);
      voce[campo] = riga[campo];
    }
    for (const campo of FACOLTATIVI) {
      const valore = riga[campo];
      if (valore == null || valore === '') continue;
      if (typeof valore !== 'string') errori.push(`${dove}.${campo}: valore non valido.`);
      voce[campo] = valore;
    }
    const { finestraInizio: inizio, finestraFine: fine } = riga;
    if (eData(inizio) && eData(fine) && String(inizio) > String(fine)) {
      errori.push(`${dove}.finestraFine: precede l’inizio.`);
    }
    attivita.push(voce as VocePiano);
  });

  if (errori.length) return no(...errori.slice(0, 20));
  const note = typeof x['note'] === 'string' ? x['note'] : undefined;
  return { ok: true, piano: { ...(note ? { note } : {}), attivita } };
}

export function leggiPiano(testo: string): EsitoPiano {
  let letto: unknown;
  try {
    letto = estraiJson(testo);
  } catch {
    return { ok: false, errori: ['Il testo non è un JSON leggibile.'] };
  }
  return validaPiano(letto);
}

export type Voce = {
  voce: VocePiano;
  /** Assente se lo slug non corrisponde a nessuna pianta. */
  piantaId?: string;
  /** Attività aperte di stessa pianta e tipo, con la finestra che si sovrappone. */
  doppioni: Attivita[];
};

export function confronta(piano: Piano, piante: Pianta[], attivita: Attivita[]): Voce[] {
  const perSlug = new Map(piante.map((p) => [p.slug, p.id]));
  return piano.attivita.map((voce) => {
    const piantaId = perSlug.get(voce.pianta);
    const doppioni = attivita
      .filter(
        (a) =>
          daFare(a) &&
          a.piantaId === piantaId &&
          a.tipo === voce.tipo &&
          a.finestraInizio <= voce.finestraFine &&
          voce.finestraInizio <= a.finestraFine,
      )
      .sort(
        (a, b) =>
          a.finestraInizio.localeCompare(b.finestraInizio) || a.id.localeCompare(b.id),
      );
    return { voce, ...(piantaId ? { piantaId } : {}), doppioni };
  });
}

export type Azione = 'aggiungi' | 'sostituisci' | 'salta';

/** Scrive le voci scelte in un'unica transazione e dice quante ne ha scritte. */
export async function importaPiano(
  db: Database,
  scelte: { voce: Voce; azione: Azione }[],
): Promise<number> {
  const pianoId = crypto.randomUUID();
  const adesso = new Date().toISOString();
  const sostituite = new Set<string>();
  let scritte = 0;
  const tx = db.transaction('attivita', 'readwrite');
  for (const { voce: trovata, azione } of scelte) {
    const { voce, piantaId, doppioni } = trovata;
    if (azione === 'salta' || !piantaId) continue;
    const { pianta: _pianta, ...dati } = voce;
    void _pianta;
    // Si riscrive sul posto, così nessun collegamento resta appeso.
    const vecchia =
      azione === 'sostituisci' ? doppioni.find((a) => !sostituite.has(a.id)) : undefined;
    if (vecchia) sostituite.add(vecchia.id);
    await tx.store.put({
      ...dati,
      id: vecchia?.id ?? crypto.randomUUID(),
      creatoIl: vecchia?.creatoIl ?? adesso,
      modificatoIl: adesso,
      piantaId,
      stato: 'da-fare',
      origine: 'piano-claude',
      pianoId,
    });
    scritte++;
  }
  await tx.done;
  return scritte;
}
