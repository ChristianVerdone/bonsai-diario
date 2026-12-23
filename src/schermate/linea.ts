// Linea del tempo delle foto di una pianta, con modifica e riferimento (§5, §10).
import {
  eliminaFoto,
  leggiFoto,
  salvaFoto,
  salvaPianta,
  type Database,
} from '../db/database';
import type { Foto, Pianta } from '../db/tipi';
import { raggruppa } from '../foto/linea';
import { chiedi } from '../ui/conferma';
import { formattaData } from '../ui/date';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { etichettato, LATI, menu, TIPI, urlTemporaneo } from '../ui/foto';
import { icona, type Icona } from '../ui/icone';
import { testata } from '../ui/testata';

const descrizione = (f: Foto) =>
  [TIPI[f.tipo], f.lato ? LATI[f.lato].toLowerCase() : ''].filter(Boolean).join(', ');

function apriFoto(
  db: Database,
  pianta: Pianta,
  foto: Foto,
  ridisegna: () => void,
  segnale: AbortSignal,
): void {
  const chiusura = new AbortController();
  const data = el('input', { type: 'date', value: foto.data });
  const tipo = menu(TIPI, foto.tipo);
  const lato = menu(LATI, foto.lato ?? '', 'Nessun lato');
  const nota = el('textarea', { rows: 2, value: foto.nota ?? '' });
  const errore = el('p', { className: 'avviso', hidden: true, role: 'alert' });
  const dialogo = el('dialog', { ariaLabel: `Foto del ${formattaData(foto.data)}` });

  const esegui = (lavoro: () => Promise<unknown>) => () => {
    lavoro().then(
      () => {
        dialogo.close();
        ridisegna();
      },
      (e: unknown) => {
        errore.textContent = messaggioSalvataggio(e);
        errore.hidden = false;
      },
    );
  };
  const salva = () =>
    salvaFoto(
      db,
      {
        ...foto,
        data: data.value || foto.data,
        tipo: tipo.value as Foto['tipo'],
        lato: (lato.value || undefined) as Foto['lato'],
        nota: nota.value.trim() || undefined,
      },
      foto.id,
    );
  const elimina = async () => {
    const scelta = await chiedi('Eliminare la foto?', 'Non si può annullare.', [
      { valore: 'si', testo: 'Elimina', icona: 'elimina', pericolo: true },
    ]);
    if (!scelta) return;
    await eliminaFoto(db, foto.id);
    dialogo.close();
    ridisegna();
  };
  const bottone = (icona: Icona, testo: string, onclick: () => void, classe = '') =>
    el('button', {
      type: 'button',
      icona,
      textContent: testo,
      className: classe,
      onclick,
    });

  dialogo.append(
    el('img', {
      className: 'foto-grande',
      src: urlTemporaneo(foto.blob, chiusura.signal),
      alt: descrizione(foto),
    }),
    etichettato('Data', data),
    el(
      'div',
      { className: 'coppia' },
      etichettato('Tipo', tipo),
      etichettato('Lato', lato),
    ),
    etichettato('Nota', nota),
    errore,
    bottone('fatto', 'Salva', esegui(salva)),
    pianta.fotoRiferimentoId === foto.id
      ? el('p', { className: 'tenue', textContent: 'È la guida per l’inquadratura.' })
      : bottone(
          'obiettivo',
          'Usa come guida',
          esegui(() =>
            salvaPianta(db, { ...pianta, fotoRiferimentoId: foto.id }, pianta.id),
          ),
          'secondario',
        ),
    bottone('elimina', 'Elimina', () => void elimina(), 'secondario pericolo'),
    bottone('chiudi', 'Chiudi', () => dialogo.close(), 'secondario'),
  );
  const via = () => dialogo.close();
  segnale.addEventListener('abort', via);
  dialogo.onclose = () => {
    segnale.removeEventListener('abort', via);
    chiusura.abort();
    dialogo.remove();
  };
  document.body.append(dialogo);
  dialogo.showModal();
}

export async function lineaDelTempo(
  db: Database,
  piantaId: string,
  ridisegna: () => void,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  if (!pianta) {
    return el(
      'section',
      {},
      testata('#/piante', 'Piante'),
      el('h1', { textContent: 'Pianta non trovata' }),
    );
  }
  const foto = await leggiFoto(db, piantaId);
  const alta = testata(
    `#/piante/${piantaId}`,
    pianta.nome,
    foto.length >= 2
      ? el(
          'a',
          { href: `#/piante/${piantaId}/confronto`, className: 'link' },
          icona('confronta'),
          'Confronta',
        )
      : undefined,
  );
  const scattare = el(
    'a',
    { href: `#/piante/${piantaId}/fotocamera`, className: 'pulsante' },
    icona('fotocamera'),
    'Foto di controllo',
  );

  if (!foto.length) {
    return el(
      'section',
      {},
      alta,
      el('h1', { textContent: 'Foto' }),
      el(
        'div',
        { className: 'vuoto' },
        icona('foto'),
        el('p', { textContent: 'Ancora nessuna foto di questa pianta.' }),
        scattare,
      ),
    );
  }

  const tipo = menu(TIPI, '', 'Tutti i tipi');
  const lato = menu(LATI, '', 'Tutti i lati');
  const elenco = el('div', {});
  // Le miniature si creano una volta sola: i filtri le spostano soltanto.
  const celle = new Map(
    foto.map((f) => [
      f.id,
      el(
        'li',
        {},
        el(
          'button',
          {
            type: 'button',
            ariaLabel: `${descrizione(f)}, ${formattaData(f.data)}`,
            onclick: () => apriFoto(db, pianta, f, ridisegna, segnale),
          },
          el('img', {
            src: urlTemporaneo(f.miniatura, segnale),
            alt: '',
            loading: 'lazy',
          }),
          el('span', {
            textContent:
              formattaData(f.data) +
              (pianta.fotoRiferimentoId === f.id ? ' · guida' : ''),
          }),
        ),
      ),
    ]),
  );

  function aggiorna(): void {
    const visibili = foto.filter(
      (f) =>
        (!tipo.value || f.tipo === tipo.value) && (!lato.value || f.lato === lato.value),
    );
    elenco.replaceChildren(
      ...raggruppa(visibili).flatMap((g) => [
        el('h2', { icona: 'calendario', textContent: g.nome }),
        el('ul', { className: 'miniature' }, ...g.foto.map((f) => celle.get(f.id)!)),
      ]),
    );
    if (!visibili.length) {
      elenco.append(el('p', { textContent: 'Nessuna foto con questi filtri.' }));
    }
  }
  tipo.onchange = lato.onchange = aggiorna;
  aggiorna();

  return el(
    'section',
    {},
    alta,
    el('h1', { textContent: 'Foto' }),
    scattare,
    el(
      'div',
      { className: 'coppia' },
      etichettato('Tipo', tipo),
      etichettato('Lato', lato),
    ),
    elenco,
  );
}
