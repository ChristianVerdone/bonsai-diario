// Pezzi di interfaccia comuni alle schermate con foto.
import type { Foto } from '../db/tipi';
import { el } from './dom';
import { icona } from './icone';

export const TIPI: Record<Foto['tipo'], string> = {
  controllo: 'Controllo',
  prima: 'Prima',
  dopo: 'Dopo',
  dettaglio: 'Dettaglio',
  problema: 'Problema',
};

export const LATI: Record<NonNullable<Foto['lato']>, string> = {
  fronte: 'Fronte',
  retro: 'Retro',
  sinistra: 'Sinistra',
  destra: 'Destra',
  alto: 'Dall’alto',
};

export function menu(
  voci: Record<string, string>,
  scelta: string,
  vuota?: string,
): HTMLSelectElement {
  const tutte = [
    ...(vuota === undefined ? [] : [['', vuota] as const]),
    ...Object.entries(voci),
  ];
  const select = el(
    'select',
    {},
    ...tutte.map(([value, textContent]) => el('option', { value, textContent })),
  );
  select.value = scelta;
  return select;
}

export const etichettato = (nome: string, controllo: HTMLElement) =>
  el('label', {}, nome, controllo);

/** URL di un'immagine salvata, liberato quando si lascia la schermata. */
export function urlTemporaneo(blob: Blob, segnale: AbortSignal): string {
  const url = URL.createObjectURL(blob);
  if (segnale.aborted) URL.revokeObjectURL(url);
  else segnale.addEventListener('abort', () => URL.revokeObjectURL(url));
  return url;
}

/** La foto, o una foglia finché non ce n'è una. */
export function riquadroFoto(
  blob: Blob | undefined,
  segnale: AbortSignal,
  classe = '',
): HTMLElement {
  return el(
    'div',
    { className: `foto-o-foglia ${classe}`.trim() },
    blob
      ? el('img', { src: urlTemporaneo(blob, segnale), alt: '', loading: 'lazy' })
      : icona('foglia'),
  );
}
