// Lettura del poco markdown usato nelle schede: titoli, paragrafi e tabelle.

export function pulisci(testo: string): string {
  return testo
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
}

export function titolo(markdown: string): string {
  return pulisci(/^# (.+)$/m.exec(markdown)?.[1] ?? '');
}

/** Sezioni di secondo livello: titolo → corpo. */
export function sezioni(markdown: string): Map<string, string> {
  const risultato = new Map<string, string>();
  for (const blocco of markdown.split(/^## /m).slice(1)) {
    const [intestazione = '', ...righe] = blocco.split(/\r?\n/);
    risultato.set(intestazione.trim(), righe.join('\n').trim());
  }
  return risultato;
}

/** Righe della tabella, senza intestazione né separatore. */
export function tabella(corpo: string): string[][] {
  return corpo
    .split(/\r?\n/)
    .filter((riga) => riga.trim().startsWith('|'))
    .slice(2)
    .map((riga) => riga.trim().slice(1, -1).split('|').map(pulisci));
}

/** Testo fuori dalle tabelle. */
export function paragrafi(corpo: string): string {
  return pulisci(
    corpo
      .split(/\r?\n/)
      .filter((riga) => !riga.trim().startsWith('|'))
      .join('\n'),
  );
}

/** Tabella a due colonne (voce → valore). */
export function voci(corpo: string): Record<string, string> {
  return Object.fromEntries(
    tabella(corpo)
      .filter(([chiave, valore]) => chiave && valore)
      .map(([chiave, valore]) => [chiave!, valore!]),
  );
}
