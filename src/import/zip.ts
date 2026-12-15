// Lettura di uno ZIP dalla directory centrale (in fondo al file).
// Non si scorre il file in streaming: lo ZIP scritto da fflate non dichiara le dimensioni
// nelle intestazioni locali, e leggendolo a pezzi una foto che contiene per caso i byte
// "PK\x07\x08" verrebbe troncata in silenzio. Qui le dimensioni vengono dalla directory.
import { inflateSync } from 'fflate';

export type VoceZip = {
  nome: string;
  /** 0 = non compresso, 8 = deflate. */
  metodo: number;
  /** Dimensione dei dati così come stanno nel file. */
  dimensione: number;
  /** Posizione dell'intestazione locale. */
  inizio: number;
};

const FINE_DIRECTORY = 0x06054b50;
const VOCE_DIRECTORY = 0x02014b50;
const VOCE_LOCALE = 0x04034b50;
const MAX_COMMENTO = 0xffff;

export async function elencaVoci(file: Blob): Promise<VoceZip[]> {
  const coda = new DataView(
    await file.slice(Math.max(0, file.size - MAX_COMMENTO - 22)).arrayBuffer(),
  );
  let fine = -1;
  for (let i = coda.byteLength - 22; i >= 0; i--) {
    // Anche dentro le foto possono capitare questi byte: la vera fine combacia con la coda.
    if (
      coda.getUint32(i, true) === FINE_DIRECTORY &&
      i + 22 + coda.getUint16(i + 20, true) === coda.byteLength
    ) {
      fine = i;
      break;
    }
  }
  if (fine < 0) throw new Error('Fine dello ZIP non trovata.');
  const totale = coda.getUint16(fine + 10, true);
  const dimensione = coda.getUint32(fine + 12, true);
  const inizio = coda.getUint32(fine + 16, true);
  if (totale === 0xffff || dimensione === 0xffffffff || inizio === 0xffffffff) {
    throw new Error('ZIP troppo grande.');
  }

  const directory = new DataView(
    await file.slice(inizio, inizio + dimensione).arrayBuffer(),
  );
  const nomi = new TextDecoder();
  const voci: VoceZip[] = [];
  let p = 0;
  for (let i = 0; i < totale; i++) {
    if (
      p + 46 > directory.byteLength ||
      directory.getUint32(p, true) !== VOCE_DIRECTORY
    ) {
      throw new Error('Directory dello ZIP danneggiata.');
    }
    const lunghezzaNome = directory.getUint16(p + 28, true);
    voci.push({
      nome: nomi.decode(new Uint8Array(directory.buffer, p + 46, lunghezzaNome)),
      metodo: directory.getUint16(p + 10, true),
      dimensione: directory.getUint32(p + 20, true),
      inizio: directory.getUint32(p + 42, true),
    });
    p +=
      46 +
      lunghezzaNome +
      directory.getUint16(p + 30, true) +
      directory.getUint16(p + 32, true);
  }
  return voci;
}

/** I byte di una voce, decompressi: sempre una copia nuova, mai un riferimento al file. */
export async function byteVoce(
  file: Blob,
  voce: VoceZip,
): Promise<Uint8Array<ArrayBuffer>> {
  const locale = new DataView(
    await file.slice(voce.inizio, voce.inizio + 30).arrayBuffer(),
  );
  if (locale.byteLength < 30 || locale.getUint32(0, true) !== VOCE_LOCALE) {
    throw new Error(`Voce ${voce.nome} danneggiata.`);
  }
  const da = voce.inizio + 30 + locale.getUint16(26, true) + locale.getUint16(28, true);
  const dati = new Uint8Array(await file.slice(da, da + voce.dimensione).arrayBuffer());
  if (dati.length !== voce.dimensione) throw new Error(`Voce ${voce.nome} troncata.`);
  if (voce.metodo === 0) return dati;
  if (voce.metodo === 8) return inflateSync(dati) as Uint8Array<ArrayBuffer>;
  throw new Error(`Compressione ${voce.metodo} non supportata.`);
}
