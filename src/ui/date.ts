// Le date sono stringhe AAAA-MM-GG senza orario: si formattano in UTC per non slittare.
const GIORNO = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formattaData(iso: string): string {
  return GIORNO.format(new Date(`${iso}T00:00:00Z`));
}

/** "20 feb", con l'anno solo se non è quello di `oggi`. */
export const dataBreve = (iso: string, oggi: string) =>
  formattaData(iso).replace(` ${oggi.slice(0, 4)}`, '');

/** "20 feb – 31 mar 2027", ripetendo l'anno solo se cambia. */
export function formattaFinestra(inizio: string, fine: string): string {
  const da = formattaData(inizio);
  const anno = inizio.slice(0, 4);
  const breve = anno === fine.slice(0, 4) ? da.replace(` ${anno}`, '') : da;
  return `${breve} – ${formattaData(fine)}`;
}
