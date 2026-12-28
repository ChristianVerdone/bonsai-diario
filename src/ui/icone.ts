// Icone disegnate a tratto: niente libreria, niente file da scaricare.

const cerchio = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const riquadro = (x: number, y: number, l: number, a: number, r: number) =>
  `M${x + r} ${y}h${l - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${a - 2 * r}` +
  `a${r} ${r} 0 0 1 ${-r} ${r}h${-(l - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}` +
  `v${-(a - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;

/** Otto denti: per ognuno due punti sul bordo esterno e due su quello interno. */
const ruota = () => {
  const punti = Array.from({ length: 8 }, (_, dente) =>
    [
      [-0.28, 7],
      [-0.17, 9.5],
      [0.17, 9.5],
      [0.28, 7],
    ].map(([scarto, raggio]) => {
      const angolo = (dente * Math.PI) / 4 + scarto!;
      const x = 12 + raggio! * Math.sin(angolo);
      const y = 12 - raggio! * Math.cos(angolo);
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    }),
  ).flat();
  return `M${punti.join('L')}z`;
};

/** Filo avvolto a molla attorno a un ramo in diagonale, dal basso a sinistra. */
const spirale = (giri: number) => {
  const punti = Array.from({ length: giri * 12 + 1 }, (_, i) => {
    const angolo = (i / 12) * 2 * Math.PI;
    const lungo = 5.5 + (i / 12) * 4.8 - 1.5 * Math.sin(angolo);
    const largo = 4 * Math.cos(angolo);
    const x = 3 + (lungo + largo) * Math.SQRT1_2;
    const y = 21 - (lungo - largo) * Math.SQRT1_2;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${punti.join('L')}`;
};

const TRATTI = {
  // Navigazione e comandi
  calendario: [riquadro(3, 5, 18, 16, 3), 'M8 3v4M16 3v4M3 10h18'],
  foglia: ['M5 19C5 10 10 6 19 5c0 9-5 14-14 14z', 'M5 19c3-4 6-6 9-8'],
  ingranaggio: [ruota(), cerchio(12, 12, 3)],
  esporta: ['M12 15V4M8 8l4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4'],
  importa: ['M12 4v11M8 11l4 4 4-4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4'],
  fotocamera: [
    'M4 9a2 2 0 0 1 2-2h2l1.5-2h5L16 7h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
    cerchio(12, 13, 3.5),
  ],
  indietro: ['M15 5l-7 7 7 7'],
  avanti: ['M9 5l7 7-7 7'],
  piu: ['M12 5v14M5 12h14'],
  fatto: ['M5 12.5l5 5L19 7'],
  cerca: [cerchio(11, 11, 6), 'M16 16l4 4'],
  foto: [riquadro(3, 4, 18, 16, 3), cerchio(9, 10, 1.5), 'M5 18l5-5 4 4 3-3 3 3'],
  confronta: ['M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4'],

  modifica: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'],
  elimina: ['M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'],
  chiudi: ['M6 6l12 12M18 6L6 18'],
  rimanda: [
    riquadro(3, 5, 18, 16, 3),
    'M8 3v4M16 3v4M3 10h18M8 15.5h8M13 13l3 2.5-3 2.5',
  ],
  salta: ['M5 5l10 7-10 7zM19 5v14'],
  sostituisci: ['M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4'],
  file: ['M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],

  // Sezioni
  attenzione: ['M12 4l9 16H3z', 'M12 10v5M12 17.5h.01'],
  orologio: [cerchio(12, 12, 9), 'M12 7v5l3 2'],
  diario: ['M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6'],
  misura: ['M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v.01'],
  obiettivo: [cerchio(12, 12, 9), cerchio(12, 12, 4), 'M12 12h.01'],
  goccia: ['M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'],
  scatola: ['M3 5h18v4H3zM5 9v11h14V9M10 13h4'],
  telefono: [riquadro(7, 3, 10, 18, 2), 'M11 18h2'],
  report: ['M6 3h8l4 4v14H6z', 'M14 3v4h4M9 12h6M9 16h6'],
  backup: ['M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  ripristina: ['M4 5v5h5', 'M4.5 10a8 8 0 1 1-.5 4'],
  regole: ['M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'],
  campana: ['M6 17v-6a6 6 0 0 1 12 0v6l2 1H4z', 'M10 21h4'],
  archivio: [
    'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0z',
    'M4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0',
  ],

  // Lavori: gli stessi nomi di TipoIntervento, più le protezioni stagionali
  rinvaso: [
    'M4 13h16M6 13l1.5 7h9l1.5-7M12 13V7',
    'M12 8c0-3 2-5 6-5 0 3-2 5-6 5zM12 10.5C12 8 10 6.5 6.5 6.5c0 2.5 2 4 5.5 4z',
  ],
  vaso: ['M3 8h18v3H3zM5 11l2 8h10l2-8M8 19v2M16 19v2'],
  radici: [
    'M12 3v7M12 10c-1 4-5 4-7 9M12 10c1 4 5 4 7 9M12 10v11M8.5 14.5l1 5M15.5 14.5l-1 5',
  ],
  terriccio: [
    'M2 20c3-1 4-9 10-9s7 8 10 9z',
    'M9 17h.01M12 14.5h.01M15 17h.01M12 18h.01M7 6h.01M12 4h.01M17 6h.01M12 7.5h.01',
  ],
  funghi: ['M4 12c0-10 16-10 16 0zM10 12l-1 8h6l-1-8M9 8.5h.01M14 7.5h.01'],
  potatura: [cerchio(6, 6.5, 2.5), cerchio(6, 17.5, 2.5), 'M8.2 7.8L20 17M8.2 16.2L20 7'],
  cimatura: [
    'M12 21V9',
    'M12 18c-4 0-6-2-6-5 4 0 6 2 6 5zM12 15c0-3 2-5 6-5 0 3-2 5-6 5z',
    'M5 6h2M9 6h2M13 6h2M17 6h2M12 3V2',
  ],
  filatura: ['M3 21L21 3', spirale(3)],
  'rimozione-filo': ['M3 21L21 3', spirale(2), 'M17 16l5 5M22 16l-5 5'],
  defogliazione: [
    'M4 13C4 6 8 3 15 3c0 7-4 10-11 10zM4 13l6-5.5',
    'M17 12v8M14 17l3 3 3-3',
  ],
  concimazione: [
    'M7 8h10l2 12H5zM8 4h8l-1 4H9z',
    'M9.5 17c0-3.5 2-5 5.5-5 0 3.5-2 5-5.5 5z',
  ],
  trattamento: [
    riquadro(5, 11, 10, 10, 2),
    'M8 11V7h4v4M6 7V4h8l1 3z',
    'M18 5.5h.01M21 4h.01M21 7h.01',
  ],
  acquisto: ['M5 8h14l1 12H4zM9 8V7a3 3 0 0 1 6 0v1'],
  osservazione: [
    'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z',
    cerchio(12, 12, 3),
  ],
  altro: [cerchio(12, 12, 9), 'M8 12h.01M12 12h.01M16 12h.01'],
  ombra: [
    cerchio(12, 12, 4),
    'M12 3v2M12 19v2M3 12h2M19 12h2M17 7l1.5-1.5M5.5 18.5L7 17',
    'M4 4l16 16',
  ],
  riparo: ['M3 13a9 9 0 0 1 18 0zM12 13v6a2 2 0 0 1-4 0M12 4V3'],
  casa: ['M4 11l8-7 8 7v9H4zM10 20v-6h4v6'],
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
