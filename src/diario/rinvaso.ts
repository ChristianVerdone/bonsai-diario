// Le istruzioni di un rinvaso, scritte una voce per riga ("Terriccio: 2 l"), divise per tema.

const TEMI = {
  vaso: /^(vaso( nuovo)?|misure interne|volume( del)? vaso( nuovo)?)$/i,
  radici: /^(riduzione|taglio)\b.*\bradici$/i,
  terriccio: /^(terriccio|substrato)$/i,
  funghi: /^(funghi( micorrizici)?|micorrize)$/i,
};
export type Tema = keyof typeof TEMI;

export type VoceRinvaso = {
  tema: Tema;
  valore: string;
  /** Le altre righe dello stesso tema, intere: per il vaso, misure e volume. */
  altro: string[];
};

/** Le righe non riconosciute restano in `resto`: nessuna istruzione va persa. */
export function leggiRinvaso(dettagli = ''): { voci: VoceRinvaso[]; resto: string } {
  const voci = new Map<Tema, VoceRinvaso>();
  const resto: string[] = [];
  for (const riga of dettagli.split('\n')) {
    const [, nome = '', valore = ''] = /^\s*([^:]+?)\s*:\s*(.*\S)\s*$/.exec(riga) ?? [];
    const tema = (Object.keys(TEMI) as Tema[]).find((t) => TEMI[t].test(nome));
    if (!tema || !valore) {
      resto.push(riga);
      continue;
    }
    const voce = voci.get(tema);
    if (voce) voce.altro.push(riga.trim());
    else voci.set(tema, { tema, valore, altro: [] });
  }
  return { voci: [...voci.values()], resto: resto.join('\n').trim() };
}
