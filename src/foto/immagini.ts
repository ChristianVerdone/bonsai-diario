// Ridimensionamento delle foto (§4): originale fino a 2560 px e miniatura da 320 px.

const LATO_MASSIMO = 2560;
const LATO_MINIATURA = 320;

export type Immagine = {
  blob: Blob;
  miniatura: Blob;
  larghezza: number;
  altezza: number;
};

export function dimensioni(larghezza: number, altezza: number, massimo: number) {
  const scala = Math.min(1, massimo / Math.max(larghezza, altezza));
  return {
    larghezza: Math.max(1, Math.round(larghezza * scala)),
    altezza: Math.max(1, Math.round(altezza * scala)),
  };
}

async function jpeg(
  sorgente: ImageBitmap,
  massimo: number,
  qualita: number,
): Promise<{ blob: Blob; larghezza: number; altezza: number }> {
  const misure = dimensioni(sorgente.width, sorgente.height, massimo);
  const tela = document.createElement('canvas');
  tela.width = misure.larghezza;
  tela.height = misure.altezza;
  const contesto = tela.getContext('2d');
  if (!contesto) throw new Error('Canvas non disponibile');
  contesto.imageSmoothingQuality = 'high';
  contesto.drawImage(sorgente, 0, 0, tela.width, tela.height);
  const blob = await new Promise<Blob>((risolvi, rifiuta) =>
    tela.toBlob(
      (b) => (b ? risolvi(b) : rifiuta(new Error('Immagine non creata'))),
      'image/jpeg',
      qualita,
    ),
  );
  // iOS tiene poca memoria per i canvas: si libera subito.
  tela.width = 0;
  tela.height = 0;
  return { blob, ...misure };
}

/** Una copia più piccola di una foto già salvata, per il report. */
export async function riduci(sorgente: Blob, massimo: number, qualita: number) {
  const bitmap = await createImageBitmap(sorgente);
  try {
    return (await jpeg(bitmap, massimo, qualita)).blob;
  } finally {
    bitmap.close();
  }
}

/** Da un file o da un fotogramma del video alle due immagini da salvare. */
export async function ridimensiona(sorgente: Blob | HTMLVideoElement): Promise<Immagine> {
  const bitmap = await createImageBitmap(sorgente, { imageOrientation: 'from-image' });
  try {
    const grande = await jpeg(bitmap, LATO_MASSIMO, 0.85);
    const piccola = await jpeg(bitmap, LATO_MINIATURA, 0.8);
    return { ...grande, miniatura: piccola.blob };
  } finally {
    bitmap.close();
  }
}
