// Due foto a confronto: cursore a tendina o affiancate (§5).
import { leggiFoto, type Database } from '../db/database';
import type { Foto } from '../db/tipi';
import { coppiaIniziale } from '../foto/linea';
import { formattaData } from '../ui/date';
import { el } from '../ui/dom';
import { etichettato, LATI, menu, TIPI, urlTemporaneo } from '../ui/foto';
import { icona } from '../ui/icone';
import { testata } from '../ui/testata';

const nome = (f: Foto) =>
  [formattaData(f.data), TIPI[f.tipo], f.lato ? LATI[f.lato].toLowerCase() : '']
    .filter(Boolean)
    .join(' · ');

export async function confronto(
  db: Database,
  piantaId: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  const foto = pianta ? await leggiFoto(db, piantaId) : [];
  const alta = testata(
    pianta ? `#/piante/${piantaId}` : '#/piante',
    pianta?.nome ?? 'Piante',
  );
  const coppia = coppiaIniziale(foto);
  if (!coppia) {
    return el(
      'section',
      {},
      alta,
      el('h1', { textContent: 'Confronto' }),
      el(
        'div',
        { className: 'vuoto' },
        icona('confronta'),
        el('p', { textContent: 'Servono almeno due foto di questa pianta.' }),
        ...(pianta
          ? [
              el('a', {
                href: `#/piante/${piantaId}/fotocamera`,
                className: 'pulsante',
                icona: 'fotocamera',
                textContent: 'Scatta una foto',
              }),
            ]
          : []),
      ),
    );
  }

  const indirizzi = new Map<string, string>();
  const indirizzo = (f: Foto) => {
    const url = indirizzi.get(f.id) ?? urlTemporaneo(f.blob, segnale);
    indirizzi.set(f.id, url);
    return url;
  };
  const voci = Object.fromEntries(foto.map((f) => [f.id, nome(f)]));
  const prima = menu(voci, coppia[0].id);
  const dopo = menu(voci, coppia[1].id);
  const cursore = el('input', {
    type: 'range',
    min: '0',
    max: '100',
    value: '50',
    ariaLabel: 'Cursore del confronto: a destra mostra di più la prima foto',
  });
  const zona = el('div', {});
  let affiancate = false;
  const modo = el('button', { type: 'button', className: 'secondario' });

  function disegna(): void {
    const [a, b] = [prima, dopo].map((s) => foto.find((f) => f.id === s.value)!);
    const immagine = (f: Foto, classe = '') =>
      el('img', { src: indirizzo(f), alt: nome(f), className: classe });
    modo.replaceChildren(
      icona(affiancate ? 'confronta' : 'foto'),
      affiancate ? 'Usa il cursore' : 'Mettile affiancate',
    );
    cursore.hidden = affiancate;
    if (affiancate) {
      zona.replaceChildren(
        el(
          'div',
          { className: 'affiancate' },
          ...[a!, b!].map((f) =>
            el(
              'figure',
              {},
              immagine(f),
              el('figcaption', {
                className: 'tenue',
                textContent: formattaData(f.data),
              }),
            ),
          ),
        ),
      );
      return;
    }
    const tendina = el(
      'div',
      { className: 'tendina' },
      immagine(b!),
      immagine(a!, 'sopra'),
    );
    tendina.style.setProperty('--proporzione', String(a!.larghezza / a!.altezza));
    tendina.style.setProperty('--taglio', `${cursore.value}%`);
    cursore.oninput = () => tendina.style.setProperty('--taglio', `${cursore.value}%`);
    zona.replaceChildren(
      tendina,
      el('p', {
        className: 'tenue',
        textContent: `A sinistra ${formattaData(a!.data)}, a destra ${formattaData(b!.data)}.`,
      }),
    );
  }

  prima.onchange = dopo.onchange = disegna;
  modo.onclick = () => {
    affiancate = !affiancate;
    disegna();
  };
  disegna();

  return el(
    'section',
    {},
    alta,
    el('h1', { textContent: 'Confronto' }),
    zona,
    cursore,
    etichettato('Prima', prima),
    etichettato('Dopo', dopo),
    modo,
  );
}
