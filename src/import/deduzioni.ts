// Valori che le schede non dicono e che vanno dedotti dal testo.
import type { Gruppo, Priorita, TipoIntervento } from '../db/tipi.ts';

const PAROLE: [RegExp, TipoIntervento][] = [
  [/acquist/, 'acquisto'],
  [/rinvas|vero vaso/, 'rinvaso'],
  [/filatur|\bfilo\b|tirant/, 'filatura'],
  [/potatur|accorc|diradament|selezione dei rami/, 'potatura'],
  [/pinzatur|cimatur/, 'cimatura'],
  [/defogliazion/, 'defogliazione'],
  [/concim/, 'concimazione'],
  [/trattament|polisolfuro/, 'trattamento'],
  [/identificar|osserva/, 'osservazione'],
];

/** La prima parola chiave nel testo; le frasi "nessun…" non contano. */
export function deduciTipo(testo: string): TipoIntervento {
  const utile = testo.toLowerCase().replace(/\bnessun[^.;]*/g, '');
  let scelto: TipoIntervento = 'altro';
  let posizione = Infinity;
  for (const [espressione, tipo] of PAROLE) {
    const trovata = utile.search(espressione);
    if (trovata >= 0 && trovata < posizione) {
      scelto = tipo;
      posizione = trovata;
    }
  }
  return scelto;
}

export function deduciPriorita(tipo: TipoIntervento, testo: string): Priorita {
  if (tipo === 'rinvaso') return 2;
  // Una protezione citata di passaggio non rende urgente un lavoro di struttura.
  if (tipo !== 'altro') return 3;
  return /\b(riparo|protezione|protegg|ombra|in casa|gelo)/i.test(testo) ? 1 : 3;
}

const GRUPPI_PER_SPECIE: [RegExp, Gruppo][] = [
  [/\b(olm|acer|faggi|carpin|ulmus)/, 'latifoglia'],
  [/\b(ginepr|pino|abete|larice|tasso)/, 'conifera'],
  [/\b(oliv|mirto|lentisco|melograno)/, 'mediterranea'],
  [/\b(ficus|carmona|serissa)/, 'tropicale'],
];

export function deduciGruppo(testo: string): Gruppo | null {
  const basso = testo.toLowerCase();
  return GRUPPI_PER_SPECIE.find(([espressione]) => espressione.test(basso))?.[1] ?? null;
}
