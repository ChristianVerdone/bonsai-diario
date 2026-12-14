import { el } from './dom';

export type Scelta = { valore: string; testo: string; pericolo?: boolean };

/** Domanda in un <dialog>. Restituisce il valore scelto, o null se annullata. */
export function chiedi(
  titolo: string,
  testo: string,
  scelte: Scelta[],
): Promise<string | null> {
  const dialogo = el(
    'dialog',
    {},
    el(
      'form',
      { method: 'dialog' },
      el('h2', { textContent: titolo }),
      el('p', { textContent: testo }),
      ...scelte.map((s) =>
        el('button', {
          value: s.valore,
          textContent: s.testo,
          className: s.pericolo ? 'pericolo' : '',
        }),
      ),
      el('button', { value: '', textContent: 'Annulla', className: 'secondario' }),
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
