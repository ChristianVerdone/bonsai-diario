// Icona e nome breve di un lavoro: quello che si legge a colpo d'occhio.
import type { Attivita } from '../db/tipi';
import { chiedeFoto } from '../diario/agenda';
import { el } from './dom';
import { icona, type Icona } from './icone';
import { TIPI_INTERVENTO } from './voci';

/** Le protezioni stagionali non hanno un tipo proprio: si riconoscono dal titolo. */
const PROTEZIONI: [RegExp, Icona, string][] = [
  [/\bin casa\b/i, 'casa', 'In casa'],
  [/\bombra/i, 'ombra', 'Ombra'],
  [/\b(ripar|protezion|protegg|gelo)/i, 'riparo', 'Riparo'],
];

export function aspettoLavoro({ tipo, titolo }: Pick<Attivita, 'tipo' | 'titolo'>): {
  icona: Icona;
  nome: string;
} {
  const protezione =
    tipo === 'altro' && PROTEZIONI.find(([espressione]) => espressione.test(titolo));
  return protezione
    ? { icona: protezione[1], nome: protezione[2] }
    : { icona: tipo, nome: TIPI_INTERVENTO[tipo] };
}

/** Le attività che si possono segnare fatte insieme a questa; per le foto c'è il giro. */
export const stessoLavoro = <T extends Pick<Attivita, 'tipo' | 'titolo'>>(
  elenco: T[],
  come: T,
): T[] =>
  elenco.filter(
    (a) => !chiedeFoto(a) && aspettoLavoro(a).nome === aspettoLavoro(come).nome,
  );

/** Le schede importate ripetono il titolo all'inizio dei dettagli. */
export function senzaTitolo(dettagli = '', titolo: string): string {
  if (!dettagli.startsWith(titolo)) return dettagli;
  const seguito = dettagli.slice(titolo.length);
  // Se la frase continua ("Potare i rami bassi"), non è una ripetizione.
  return /^\s*(\.|\n|$)/.test(seguito) ? seguito.replace(/^[\s.]+/, '') : dettagli;
}

/** Le istruzioni proprie della pianta, poi la nota scritta per tutte. */
export const notaInsieme = (istruzioni: string | undefined, nota: string) =>
  [istruzioni, nota.trim()].filter(Boolean).join('\n\n') || undefined;

/** L'icona nel suo riquadro. */
export const riquadroIcona = (nome: Icona) =>
  el('span', { className: 'riquadro-icona' }, icona(nome));
