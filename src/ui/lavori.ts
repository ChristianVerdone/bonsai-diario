// Icona e nome breve di un lavoro: quello che si legge a colpo d'occhio.
import type { Attivita } from '../db/tipi';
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

/** L'icona nel suo riquadro. */
export const riquadroIcona = (nome: Icona) =>
  el('span', { className: 'riquadro-icona' }, icona(nome));

/** Titolo di sezione preceduto dalla sua icona. */
export const titoloSezione = (nome: Icona, testo: string) =>
  el('h2', { className: 'titolo-sezione' }, icona(nome), testo);
