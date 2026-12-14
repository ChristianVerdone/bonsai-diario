import './stile.css';
import { apriDatabase } from './db/database';
import { confronto } from './schermate/confronto';
import { fotocamera } from './schermate/fotocamera';
import { importa } from './schermate/importa';
import { lineaDelTempo } from './schermate/linea';
import { moduloPianta } from './schermate/modifica';
import { schedaPianta } from './schermate/pianta';
import { elencoPiante } from './schermate/piante';
import { prove } from './schermate/prove';
import { segnaposto } from './schermate/segnaposto';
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
  esporta: 'esporta',
};
for (const link of document.querySelectorAll<HTMLAnchorElement>('.barra a')) {
  link.prepend(icona(ICONE[sezioneDi(leggiRotta(link.hash))]!));
}

async function vista(rotta: Rotta, segnale: AbortSignal): Promise<HTMLElement> {
  const ridisegna = () => void mostra();
  switch (rotta.nome) {
    case 'prove':
      return prove();
    case 'oggi':
    case 'esporta':
      return segnaposto(rotta.nome);
    case 'piante':
      return elencoPiante(await database, segnale);
    case 'importa':
      return importa(await database);
    case 'pianta-nuova':
      return moduloPianta(await database);
    case 'pianta':
      return schedaPianta(await database, rotta.id, ridisegna, segnale);
    case 'pianta-modifica':
      return moduloPianta(await database, rotta.id);
    case 'pianta-foto':
      return lineaDelTempo(await database, rotta.id, ridisegna, segnale);
    case 'pianta-fotocamera':
      return fotocamera(await database, rotta.id, segnale);
    case 'pianta-confronto':
      return confronto(await database, rotta.id, segnale);
  }
}

// Alla schermata successiva si annulla: spegne la fotocamera e libera le immagini.
let corrente: AbortController | undefined;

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
  scrollTo(0, 0);
}

addEventListener('hashchange', () => void mostra());
void mostra();
