type Figlio = Node | string;

/** Crea un elemento con proprietà e figli, senza passare da innerHTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  proprieta: Partial<HTMLElementTagNameMap[K]> = {},
  ...figli: Figlio[]
): HTMLElementTagNameMap[K] {
  const nodo = Object.assign(document.createElement(tag), proprieta);
  nodo.append(...figli);
  return nodo;
}
