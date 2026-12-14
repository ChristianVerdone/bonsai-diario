import { el } from './dom';
import { icona } from './icone';

/** Barra in alto delle schermate interne: l'app installata non ha il tasto indietro. */
export function testata(href: string, etichetta: string, azione?: Node): HTMLElement {
  return el(
    'header',
    { className: 'testata' },
    el('a', { href, className: 'indietro' }, icona('indietro'), etichetta),
    ...(azione ? [azione] : []),
  );
}
