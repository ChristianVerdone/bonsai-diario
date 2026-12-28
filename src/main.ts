import './stile.css';
import { apriDatabase } from './db/database';
import { dettaglioAttivita, modificaAttivita, nuovaAttivita } from './schermate/attivita';
import { confronto } from './schermate/confronto';
import { esporta } from './schermate/esporta';
import { fotocamera } from './schermate/fotocamera';
import { giro } from './schermate/giro';
import { importa } from './schermate/importa';
import { impostazioni } from './schermate/impostazioni';
import { completaInsieme } from './schermate/insieme';
import {
  completaAttivita,
  modificaIntervento,
  nuovoIntervento,
} from './schermate/intervento';
import { lineaDelTempo } from './schermate/linea';
import { modificaMisura, nuovaMisura } from './schermate/misura';
import { moduloPianta } from './schermate/modifica';
import { oggi } from './schermate/oggi';
import { schedaPianta } from './schermate/pianta';
import { elencoPiante } from './schermate/piante';
import { prove } from './schermate/prove';
import { aggiornaBadge } from './ui/badge';
import { el } from './ui/dom';
import { icona, type Icona } from './ui/icone';
import { leggiRotta, sezioneDi, type Rotta } from './ui/rotte';

const schermata = document.querySelector<HTMLElement>('#schermata')!;
const database = apriDatabase();
// Chiede al telefono di non cancellare i dati quando manca spazio (§7).
navigator.storage?.persist?.().catch(() => {});

const ICONE: Record<string, Icona> = {
  oggi: 'calendario',
  piante: 'foglia',
  impostazioni: 'ingranaggio',
};
for (const link of document.querySelectorAll<HTMLAnchorElement>('.barra a')) {
  link.prepend(icona(ICONE[sezioneDi(leggiRotta(link.hash))]!));
}

// Dal dettaglio di un'attività "indietro" riporta a Oggi o alla pianta, da dove si veniva.
let daOggi = true;

async function vista(rotta: Rotta, segnale: AbortSignal): Promise<HTMLElement> {
  const ridisegna = () => {
    // Stessa schermata con dati nuovi: si resta dove si era arrivati a scorrere.
    const altezza = scrollY;
    void mostra().then(() => scrollTo(0, altezza));
  };
  switch (rotta.nome) {
    case 'prove':
      return prove();
    case 'impostazioni':
      return impostazioni(await database);
    case 'oggi':
      daOggi = true;
      return oggi(await database, ridisegna, segnale);
    case 'giro':
      return giro(await database, segnale, rotta.id);
    case 'insieme':
      return completaInsieme(await database, rotta.id, segnale);
    case 'esporta':
      return esporta(await database);
    case 'piante':
      return elencoPiante(await database, segnale);
    case 'importa':
      return importa(await database);
    case 'pianta-nuova':
      return moduloPianta(await database);
    case 'pianta':
      daOggi = false;
      return schedaPianta(await database, rotta.id, ridisegna, segnale);
    case 'pianta-modifica':
      return moduloPianta(await database, rotta.id);
    case 'pianta-foto':
      return lineaDelTempo(await database, rotta.id, ridisegna, segnale);
    case 'pianta-fotocamera':
      return fotocamera(await database, rotta.id, segnale);
    case 'pianta-confronto':
      return confronto(await database, rotta.id, segnale);
    case 'pianta-intervento':
      return nuovoIntervento(await database, rotta.id, segnale);
    case 'pianta-misura':
      return nuovaMisura(await database, rotta.id);
    case 'pianta-attivita':
      return nuovaAttivita(await database, rotta.id);
    case 'intervento':
      return modificaIntervento(await database, rotta.id, segnale);
    case 'misura':
      return modificaMisura(await database, rotta.id);
    case 'attivita':
      return dettaglioAttivita(await database, rotta.id, daOggi, ridisegna);
    case 'attivita-modifica':
      return modificaAttivita(await database, rotta.id);
    case 'attivita-fatta':
      return completaAttivita(await database, rotta.id, segnale);
  }
}

// Alla schermata successiva si annulla: spegne la fotocamera e libera le immagini.
let corrente: AbortController | undefined;

// Il numero sull'icona è un di più: se il telefono lo rifiuta, l'app va avanti.
const badge = () => void database.then(aggiornaBadge).catch(() => {});

async function mostra(): Promise<void> {
  corrente?.abort();
  const { signal } = (corrente = new AbortController());
  const rotta = leggiRotta(location.hash);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.barra a')) {
    if (sezioneDi(leggiRotta(link.hash)) === sezioneDi(rotta)) {
      link.setAttribute('aria-current', 'page');
    } else link.removeAttribute('aria-current');
  }
  let nodo: HTMLElement;
  try {
    nodo = await vista(rotta, signal);
  } catch (errore) {
    nodo = el(
      'p',
      { className: 'avviso', role: 'alert' },
      `Qualcosa non ha funzionato: ${String(errore)}`,
    );
  }
  // Se nel frattempo si è cambiata schermata, questo risultato è vecchio.
  if (signal.aborted) return;
  schermata.replaceChildren(nodo);
  badge();
  // Chi usa tastiera o VoiceOver riparte dall'inizio della schermata nuova.
  schermata.focus({ preventScroll: true });
  scrollTo(0, 0);
  nodo.querySelector('[data-mostra]')?.scrollIntoView();
}

addEventListener('hashchange', () => void mostra());
// L'app installata resta aperta per giorni: tornando in primo piano Oggi si aggiorna.
document.addEventListener('visibilitychange', () => {
  badge();
  if (!document.hidden && leggiRotta(location.hash).nome === 'oggi') void mostra();
});
void mostra();
