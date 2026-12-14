import { strToU8, zipSync } from 'fflate';

const ISTRUZIONI = `# Prova di lettura

Apri le immagini nella cartella foto. Per ognuna descrivi forma, colore
ed eventuali scritte o numeri che vedi. Se non riesci a vedere le immagini,
dillo chiaramente senza indovinare.
`;

/** ZIP minimo per controllare se Claude vede le foto dentro un archivio. */
export function creaZipDiProva(
  fotoA: Uint8Array,
  fotoB: Uint8Array,
): Uint8Array<ArrayBuffer> {
  return zipSync({
    'LEGGIMI-CLAUDE.md': strToU8(ISTRUZIONI),
    // Le JPEG sono già compresse: level 0 le copia così come sono.
    'foto/foto-a.jpg': [fotoA, { level: 0 }],
    'foto/foto-b.jpg': [fotoB, { level: 0 }],
  }) as Uint8Array<ArrayBuffer>;
}
