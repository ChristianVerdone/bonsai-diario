// Quando ricordare il backup (§7): solo calcoli sulle date.

const GIORNI_MASSIMI = 30;
const GIORNO_MS = 24 * 60 * 60 * 1000;

/** Giorni di calendario tra due date AAAA-MM-GG; in UTC, così il cambio dell'ora non conta. */
export function giorniTra(da: string, a: string): number {
  const ms = (data: string) => {
    const [anno, mese, giorno] = data.split('-').map(Number) as [number, number, number];
    return Date.UTC(anno, mese - 1, giorno);
  };
  return Math.round((ms(a) - ms(da)) / GIORNO_MS);
}

export type StatoBackup =
  { tipo: 'nessuno' } | { tipo: 'mai' } | { tipo: 'recente' | 'vecchio'; giorni: number };

/** `haDati`: finché l'app è vuota non c'è niente da proteggere. */
export function statoBackup(
  ultimo: string | undefined,
  oggi: string,
  haDati: boolean,
): StatoBackup {
  if (!ultimo) return haDati ? { tipo: 'mai' } : { tipo: 'nessuno' };
  const giorni = Math.max(0, giorniTra(ultimo, oggi));
  return { tipo: giorni > GIORNI_MASSIMI ? 'vecchio' : 'recente', giorni };
}
