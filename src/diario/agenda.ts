// Cosa mostrare in Oggi e come si rimanda (§5, §13): solo calcoli sulle date.
import type { Attivita, Foto, Pianta } from '../db/tipi';
import { dataLocale } from '../foto/linea';

/** Quanto prima si annuncia un'attività che sta per aprirsi. */
const GIORNI_ANTICIPO = 30;
/** Il minimo lasciato per fare un lavoro rimandato oltre la sua scadenza. */
const GIORNI_MINIMI = 14;

export const daFare = (a: Pick<Attivita, 'stato'>) =>
  a.stato === 'da-fare' || a.stato === 'rimandata';

export function aggiungiGiorni(data: string, giorni: number): string {
  const [anno, mese, giorno] = data.split('-').map(Number) as [number, number, number];
  // Ora locale e numeri separati: nessuno slittamento di fuso.
  return dataLocale(new Date(anno, mese - 1, giorno + giorni));
}

export type Situazione = 'scaduta' | 'aperta' | 'in-apertura' | 'futura';

/** Dove cade la finestra di un'attività ancora da fare. */
export function situazione(a: Attivita, oggi: string): Situazione {
  if (a.finestraFine < oggi) return 'scaduta';
  if (a.finestraInizio <= oggi) return 'aperta';
  return a.finestraInizio <= aggiungiGiorni(oggi, GIORNI_ANTICIPO)
    ? 'in-apertura'
    : 'futura';
}

const perPriorita = (a: Attivita, b: Attivita) =>
  a.priorita - b.priorita || a.finestraFine.localeCompare(b.finestraFine);

export function agenda(attivita: Attivita[], piante: Pianta[], oggi: string) {
  const attive = new Set(piante.filter((p) => !p.archiviata).map((p) => p.id));
  const elenchi: Record<Situazione, Attivita[]> = {
    scaduta: [],
    aperta: [],
    'in-apertura': [],
    futura: [],
  };
  for (const a of attivita) {
    if (daFare(a) && attive.has(a.piantaId)) elenchi[situazione(a, oggi)].push(a);
  }
  return {
    scadute: elenchi.scaduta.sort(perPriorita),
    aperte: elenchi.aperta.sort(perPriorita),
    inApertura: elenchi['in-apertura'].sort(
      (a, b) => a.finestraInizio.localeCompare(b.finestraInizio) || perPriorita(a, b),
    ),
  };
}

/** Nei mesi di controllo: le piante che non hanno ancora la foto di questo mese. */
export function fotoDovute(
  piante: Pianta[],
  foto: Pick<Foto, 'piantaId' | 'data' | 'tipo'>[],
  mesiControllo: number[],
  oggi: string,
): Pianta[] {
  if (!mesiControllo.includes(Number(oggi.slice(5, 7)))) return [];
  const mese = oggi.slice(0, 7);
  const fatte = new Set(
    foto
      .filter((f) => f.tipo === 'controllo' && f.data.startsWith(mese))
      .map((f) => f.piantaId),
  );
  return piante
    .filter((p) => !p.archiviata && !fatte.has(p.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
}

export function rimandaDiGiorni(a: Attivita, giorni: number, oggi: string): Attivita {
  const base = a.finestraInizio > oggi ? a.finestraInizio : oggi;
  const finestraInizio = aggiungiGiorni(base, giorni);
  const minima = aggiungiGiorni(finestraInizio, GIORNI_MINIMI);
  return {
    ...a,
    finestraInizio,
    finestraFine: a.finestraFine > minima ? a.finestraFine : minima,
    stato: 'rimandata',
  };
}

function annoDopo(data: string, anni: number): string {
  const nuova = `${Number(data.slice(0, 4)) + anni}${data.slice(4)}`;
  if (!nuova.endsWith('-02-29')) return nuova;
  // Il 29 febbraio esiste solo se il giorno dopo il 28 è ancora febbraio.
  const ventotto = `${nuova.slice(0, 8)}28`;
  return aggiungiGiorni(ventotto, 1) === nuova ? nuova : ventotto;
}

/** Stesso periodo, il primo anno in cui la finestra non è già chiusa. */
export function rimandaAllAnnoDopo(a: Attivita, oggi: string): Attivita {
  let anni = 1;
  while (annoDopo(a.finestraFine, anni) < oggi) anni++;
  return {
    ...a,
    finestraInizio: annoDopo(a.finestraInizio, anni),
    finestraFine: annoDopo(a.finestraFine, anni),
    stato: 'rimandata',
  };
}
