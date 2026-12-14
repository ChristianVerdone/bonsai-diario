/** Messaggio leggibile per un salvataggio non riuscito. */
export function messaggioSalvataggio(errore: unknown): string {
  if (errore instanceof DOMException && errore.name === 'QuotaExceededError') {
    return 'Spazio esaurito sul telefono: non è stato salvato. Elimina le foto doppie e riprova.';
  }
  return `Salvataggio non riuscito: ${String(errore)}`;
}
