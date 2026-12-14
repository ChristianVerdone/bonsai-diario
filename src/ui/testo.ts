/** Nome breve per indirizzi e file: "Olmo di prova" → "olmo-di-prova". */
export function slugifica(nome: string): string {
  return (
    nome
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'pianta'
  );
}

export function slugLibero(nome: string, occupati: Set<string>): string {
  const base = slugifica(nome);
  let slug = base;
  for (let n = 2; occupati.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Confronto per la ricerca: ignora maiuscole e accenti. */
export function contiene(testo: string, cercato: string): boolean {
  const normale = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  return normale(testo).includes(normale(cercato.trim()));
}
