import { icona as disegna, type Icona } from './icone';

type Figlio = Node | string;

/** Crea un elemento con proprietà e figli; `icona` va davanti al testo. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  { icona, ...proprieta }: Partial<HTMLElementTagNameMap[K]> & { icona?: Icona } = {},
  ...figli: Figlio[]
): HTMLElementTagNameMap[K] {
  const nodo = Object.assign(document.createElement(tag), proprieta);
  if (icona) nodo.prepend(disegna(icona));
  nodo.append(...figli);
  return nodo;
}
