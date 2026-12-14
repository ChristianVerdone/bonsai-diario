import './stile.css';
import { prove } from './schermate/prove';
import { segnaposto } from './schermate/segnaposto';
import { leggiRotta } from './ui/rotte';

const schermata = document.querySelector<HTMLElement>('#schermata')!;

function mostra(): void {
  const rotta = leggiRotta(location.hash);
  schermata.replaceChildren(rotta === 'prove' ? prove() : segnaposto(rotta));
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.barra a')) {
    if (leggiRotta(link.hash) === rotta) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}

addEventListener('hashchange', mostra);
mostra();
