import './stile.css';
import { apriDatabase } from './db/database';
import { importa } from './schermate/importa';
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

async function vista(rotta: Rotta): Promise<HTMLElement> {
  switch (rotta.nome) {
    case 'prove':
      return prove();
    case 'oggi':
    case 'esporta':
      return segnaposto(rotta.nome);
    case 'piante':
      return elencoPiante(await database);
    case 'importa':
      return importa(await database);
    case 'pianta-nuova':
      return moduloPianta(await database);
    case 'pianta':
      return schedaPianta(await database, rotta.id, () => void mostra());
    case 'pianta-modifica':
      return moduloPianta(await database, rotta.id);
  }
}

let giro = 0;

async function mostra(): Promise<void> {
  const mio = ++giro;
  const rotta = leggiRotta(location.hash);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.barra a')) {
    if (sezioneDi(leggiRotta(link.hash)) === sezioneDi(rotta)) {
      link.setAttribute('aria-current', 'page');
    } else link.removeAttribute('aria-current');
  }
  let nodo: HTMLElement;
  try {
    nodo = await vista(rotta);
  } catch (errore) {
    nodo = el(
      'p',
      { className: 'avviso', role: 'alert' },
      `Qualcosa non ha funzionato: ${String(errore)}`,
    );
  }
  // Se nel frattempo si è cambiata schermata, questo risultato è vecchio.
  if (mio !== giro) return;
  schermata.replaceChildren(nodo);
  scrollTo(0, 0);
}

addEventListener('hashchange', () => void mostra());
void mostra();
