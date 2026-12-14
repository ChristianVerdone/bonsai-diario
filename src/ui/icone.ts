// Icone disegnate a tratto: niente libreria, niente file da scaricare.

const cerchio = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const riquadro = (x: number, y: number, l: number, a: number, r: number) =>
  `M${x + r} ${y}h${l - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${a - 2 * r}` +
  `a${r} ${r} 0 0 1 ${-r} ${r}h${-(l - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}` +
  `v${-(a - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;

const TRATTI = {
  calendario: [riquadro(3, 5, 18, 16, 3), 'M8 3v4M16 3v4M3 10h18'],
  foglia: ['M5 19C5 10 10 6 19 5c0 9-5 14-14 14z', 'M5 19c3-4 6-6 9-8'],
  esporta: ['M12 15V4M8 8l4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4'],
  fotocamera: [
    'M4 9a2 2 0 0 1 2-2h2l1.5-2h5L16 7h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
    cerchio(12, 13, 3.5),
  ],
  indietro: ['M15 5l-7 7 7 7'],
  piu: ['M12 5v14M5 12h14'],
  cerca: [cerchio(11, 11, 6), 'M16 16l4 4'],
  foto: [riquadro(3, 4, 18, 16, 3), cerchio(9, 10, 1.5), 'M5 18l5-5 4 4 3-3 3 3'],
  confronta: ['M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4'],
};

export type Icona = keyof typeof TRATTI;

/** Icona decorativa: il testo accanto la descrive. */
export function icona(nome: Icona): SVGSVGElement {
  const spazio = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(spazio, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icona');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of TRATTI[nome]) {
    const tratto = document.createElementNS(spazio, 'path');
    tratto.setAttribute('d', d);
    svg.append(tratto);
  }
  return svg;
}
