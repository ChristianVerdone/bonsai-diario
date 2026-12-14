// Nomi italiani dei valori del modello dati, ed etichette condivise tra le schermate.
import type { Attivita, Priorita, TipoIntervento } from '../db/tipi';
import { situazione } from '../diario/agenda';
import { el } from './dom';

export const TIPI_INTERVENTO: Record<TipoIntervento, string> = {
  rinvaso: 'Rinvaso',
  potatura: 'Potatura',
  cimatura: 'Cimatura',
  filatura: 'Filatura',
  'rimozione-filo': 'Rimozione del filo',
  defogliazione: 'Defogliazione',
  concimazione: 'Concimazione',
  trattamento: 'Trattamento',
  acquisto: 'Acquisto',
  osservazione: 'Osservazione',
  altro: 'Altro',
};

export const PRIORITA: Record<Priorita, string> = {
  1: 'Salute',
  2: 'Stagionale',
  3: 'Struttura',
  4: 'Rifinitura',
};

export const etichetta = (testo: string, classe = '') =>
  el('span', { className: `etichetta ${classe}`.trim(), textContent: testo });

/** Priorità e, se serve saperlo, lo stato dell'attività rispetto a oggi. */
export function etichetteAttivita(a: Attivita, oggi: string): HTMLElement {
  const priorita = etichetta(PRIORITA[a.priorita], a.priorita === 1 ? 'salute' : '');
  const stato =
    a.stato === 'fatta'
      ? 'Fatta'
      : a.stato === 'saltata'
        ? 'Saltata'
        : situazione(a, oggi) === 'scaduta'
          ? 'Scaduta'
          : a.stato === 'rimandata'
            ? 'Rimandata'
            : undefined;
  return el(
    'span',
    { className: 'etichette' },
    priorita,
    ...(stato ? [etichetta(stato, stato === 'Scaduta' ? 'salute' : 'info')] : []),
  );
}
