// Esporta: report e backup arrivano con le fasi 4 e 5; per ora c'è l'import.
import { el } from '../ui/dom';
import { icona } from '../ui/icone';

export function segnaposto(): HTMLElement {
  return el(
    'section',
    {},
    el('h1', { textContent: 'Esporta' }),
    el(
      'div',
      { className: 'vuoto' },
      icona('esporta'),
      el('p', { textContent: 'Qui potrai creare il report per Claude e il backup.' }),
      el('a', { href: '#/importa', className: 'pulsante', textContent: 'Importa dati' }),
    ),
  );
}
