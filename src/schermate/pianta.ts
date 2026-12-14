import {
  eliminaPianta,
  leggiFoto,
  leggiStorico,
  salvaPianta,
  type Database,
} from '../db/database';
import type { Attivita, Priorita } from '../db/tipi';
import { chiedi } from '../ui/conferma';
import { formattaData, formattaFinestra } from '../ui/date';
import { el } from '../ui/dom';
import { riquadroFoto } from '../ui/foto';
import { icona, type Icona } from '../ui/icone';
import { testata } from '../ui/testata';

const PRIORITA: Record<Priorita, string> = {
  1: 'salute',
  2: 'stagionale',
  3: 'struttura',
  4: 'rifinitura',
};

function sezione(titolo: string, aperta: boolean, ...contenuto: Node[]): HTMLElement {
  return el(
    'details',
    { open: aperta },
    el('summary', { textContent: titolo }),
    ...contenuto,
  );
}

function elencoVoci(voci: [string, string | undefined][]): HTMLElement {
  return el(
    'dl',
    {},
    ...voci
      .filter(([, valore]) => valore)
      .flatMap(([nome, valore]) => [
        el('dt', { textContent: nome }),
        el('dd', { textContent: valore! }),
      ]),
  );
}

const testo = (t: string | undefined, vuoto: string) =>
  el('p', { className: t ? 'righe' : 'tenue', textContent: t || vuoto });

function voceAttivita(a: Attivita): HTMLElement {
  return el(
    'li',
    {},
    el('strong', { textContent: a.titolo }),
    el('span', {
      className: 'tenue',
      textContent: `${formattaFinestra(a.finestraInizio, a.finestraFine)} · ${PRIORITA[a.priorita]}`,
    }),
    ...(a.condizione ? [el('span', { textContent: a.condizione })] : []),
    ...(a.dettagli
      ? [
          sezione(
            'Dettagli',
            false,
            el('p', { className: 'righe', textContent: a.dettagli }),
          ),
        ]
      : []),
  );
}

export async function schedaPianta(
  db: Database,
  id: string,
  ridisegna: () => void,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', id);
  if (!pianta) {
    return el(
      'section',
      {},
      testata('#/piante', 'Piante'),
      el('h1', { textContent: 'Pianta non trovata' }),
    );
  }
  const [{ attivita, interventi, misure }, foto] = await Promise.all([
    leggiStorico(db, id),
    leggiFoto(db, id),
  ]);

  const archivia = async (archiviata: boolean) => {
    await salvaPianta(db, { ...pianta, archiviata }, id);
    ridisegna();
  };

  const elimina = async () => {
    const scelta = await chiedi(
      `Eliminare ${pianta.nome}?`,
      'Si perdono anche diario, attività, misure e foto. Se la pianta non c’è più, puoi archiviarla e conservare lo storico.',
      [
        { valore: 'archivia', testo: 'Archivia' },
        { valore: 'elimina', testo: 'Elimina per sempre', pericolo: true },
      ],
    );
    if (scelta === 'archivia') await archivia(true);
    if (scelta === 'elimina') {
      await eliminaPianta(db, id);
      location.hash = '#/piante';
    }
  };

  const azione = (parte: string, nome: Icona, etichetta: string, classe: string) =>
    el(
      'a',
      { href: `#/piante/${id}/${parte}`, className: `pulsante ${classe}` },
      icona(nome),
      etichetta,
    );

  const cura = Object.entries(pianta.cura ?? {});
  const sottotitolo = [pianta.specie, pianta.stile].filter(Boolean).join(' · ');

  return el(
    'section',
    { className: 'scheda-pianta' },
    testata(
      '#/piante',
      'Piante',
      el('a', {
        href: `#/piante/${id}/modifica`,
        className: 'link',
        textContent: 'Modifica',
      }),
    ),
    riquadroFoto(foto[0]?.blob, segnale, 'copertina'),
    el('h1', { textContent: pianta.nome }),
    ...(sottotitolo ? [el('p', { className: 'tenue', textContent: sottotitolo })] : []),
    ...(pianta.archiviata
      ? [el('p', { className: 'avviso', textContent: 'Archiviata' })]
      : []),
    sezione(
      'Dati',
      true,
      elencoVoci([
        ['Specie', pianta.specie],
        ['Stile', pianta.stile],
        ['Gruppo', pianta.gruppo],
        ['Vaso attuale', pianta.vaso],
      ]),
    ),
    sezione(
      'Obiettivi di styling',
      false,
      testo(pianta.obiettiviStyling, 'Non ancora definiti.'),
    ),
    sezione(
      'Cura',
      false,
      cura.length ? elencoVoci(cura) : testo(undefined, 'Nessuna indicazione.'),
    ),
    sezione(
      `Attività (${attivita.length})`,
      false,
      attivita.length
        ? el('ul', { className: 'storico' }, ...attivita.map(voceAttivita))
        : testo(undefined, 'Nessuna attività.'),
    ),
    sezione(
      `Diario (${interventi.length})`,
      false,
      interventi.length
        ? el(
            'ul',
            { className: 'storico' },
            ...interventi.map((i) =>
              el(
                'li',
                {},
                el('strong', { textContent: i.descrizione }),
                el('span', { className: 'tenue', textContent: formattaData(i.data) }),
                ...(i.note ? [el('span', { textContent: i.note })] : []),
              ),
            ),
          )
        : testo(undefined, 'Ancora nessuna voce.'),
    ),
    sezione(
      `Misure (${misure.length})`,
      false,
      testo(
        undefined,
        misure.length ? 'Visibili dalla prossima fase.' : 'Nessuna misura.',
      ),
    ),
    sezione('Note', false, testo(pianta.note, 'Nessuna nota.')),
    el('p', {}),
    el('button', {
      type: 'button',
      className: 'secondario',
      textContent: pianta.archiviata ? 'Togli dall’archivio' : 'Archivia',
      onclick: () => void archivia(!pianta.archiviata),
    }),
    el('button', {
      type: 'button',
      className: 'pericolo',
      textContent: 'Elimina',
      onclick: () => void elimina(),
    }),
    el(
      'div',
      { className: 'azioni-fisse' },
      azione('fotocamera', 'fotocamera', 'Foto di controllo', 'principale'),
      azione('foto', 'foto', `Foto (${foto.length})`, 'secondario'),
      ...(foto.length >= 2
        ? [azione('confronto', 'confronta', 'Confronta', 'secondario')]
        : []),
    ),
  );
}
