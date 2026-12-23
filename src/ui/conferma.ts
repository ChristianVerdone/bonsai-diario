import { el } from './dom';
import type { Icona } from './icone';

export type Scelta = { valore: string; testo: string; icona: Icona; pericolo?: boolean };

/** Domanda in un <dialog>. Restituisce il valore scelto, o null se annullata. */
export function chiedi(
  titolo: string,
  testo: string,
  scelte: Scelta[],
): Promise<string | null> {
  const dialogo = el(
    'dialog',
    { ariaLabel: titolo },
    el(
      'form',
      { method: 'dialog' },
      // L'ultima scelta è l'azione di cui parla la domanda.
      el('h2', { icona: scelte.at(-1)?.icona, textContent: titolo }),
      el('p', { textContent: testo }),
      ...scelte.map((s) =>
        el('button', {
          value: s.valore,
          icona: s.icona,
          textContent: s.testo,
          className: s.pericolo ? 'pericolo' : '',
        }),
      ),
      el('button', {
        value: '',
        icona: 'chiudi',
        textContent: 'Annulla',
        className: 'secondario',
        // Se una scelta cancella dati, Invio non deve bastare a confermarla.
        autofocus: scelte.some((s) => s.pericolo),
      }),
    ),
  );
  document.body.append(dialogo);
  dialogo.showModal();
  return new Promise((risolvi) => {
    dialogo.onclose = () => {
      dialogo.remove();
      risolvi(dialogo.returnValue || null);
    };
  });
}
