import {
  eliminaPianta,
  leggiFoto,
  leggiStorico,
  salvaPianta,
  type Database,
} from '../db/database';
import type { Attivita, Foto, Intervento } from '../db/tipi';
import { daFare } from '../diario/agenda';
import { CAMPI_MISURA, conVariazioni, type CampoMisura } from '../diario/misure';
import { dataLocale } from '../foto/linea';
import { chiedi } from '../ui/conferma';
import { formattaData, formattaFinestra } from '../ui/date';
import { el } from '../ui/dom';
import { riquadroFoto, urlTemporaneo } from '../ui/foto';
import { icona, type Icona } from '../ui/icone';
import { aspettoLavoro, riquadroIcona } from '../ui/lavori';
import { testata } from '../ui/testata';
import { etichetteAttivita, TIPI_INTERVENTO } from '../ui/voci';

export type Sezione = 'attivita' | 'diario' | 'misure';

// Dopo un salvataggio la scheda si apre sulla sezione appena cambiata, una volta sola.
let daMostrare: Sezione | undefined;
export const apriSezione = (sezione: Sezione) => (daMostrare = sezione);

function sezione(
  icona: Icona,
  titolo: string,
  aperta: boolean,
  ...contenuto: Node[]
): HTMLElement {
  return el(
    'details',
    { open: aperta },
    el('summary', { icona, textContent: titolo }),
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

const storico = (voci: HTMLElement[]) => el('ul', { className: 'storico' }, ...voci);

const voce = (href: string, disegno: Icona, ...contenuto: Node[]) =>
  el(
    'li',
    {},
    el(
      'a',
      { href, className: 'pianta-lavoro' },
      riquadroIcona(disegno),
      el('span', { className: 'voce' }, ...contenuto),
    ),
  );

const numero = new Intl.NumberFormat('it-IT');
const differenza = new Intl.NumberFormat('it-IT', { signDisplay: 'exceptZero' });

function voceAttivita(a: Attivita): HTMLElement {
  const { icona: disegno, nome } = aspettoLavoro(a);
  return voce(
    `#/attivita/${a.id}`,
    disegno,
    el('strong', { textContent: nome }),
    el('span', { className: 'due-righe', textContent: a.titolo }),
    el('span', {
      className: 'tenue',
      textContent: formattaFinestra(a.finestraInizio, a.finestraFine),
    }),
    etichetteAttivita(a, dataLocale()),
  );
}

function voceDiario(
  i: Intervento,
  foto: Map<string, Foto>,
  segnale: AbortSignal,
): HTMLElement {
  const allegate = i.fotoIds.flatMap((id) => foto.get(id) ?? []);
  return voce(
    `#/interventi/${i.id}`,
    i.tipo,
    el('strong', { textContent: i.descrizione }),
    el('span', {
      className: 'tenue',
      textContent: `${formattaData(i.data)} · ${TIPI_INTERVENTO[i.tipo] ?? i.tipo}`,
    }),
    ...(i.note ? [el('span', { className: 'righe', textContent: i.note })] : []),
    ...(allegate.length
      ? [
          el(
            'span',
            { className: 'strisce' },
            ...allegate.map((f) =>
              el('img', {
                src: urlTemporaneo(f.miniatura, segnale),
                alt: `Foto del ${formattaData(f.data)}`,
                loading: 'lazy',
              }),
            ),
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
  const mostra = daMostrare;
  daMostrare = undefined;

  const archivia = async (archiviata: boolean) => {
    await salvaPianta(db, { ...pianta, archiviata }, id);
    ridisegna();
  };

  const elimina = async () => {
    const scelta = await chiedi(
      `Eliminare ${pianta.nome}?`,
      'Si perdono anche diario, attività, misure e foto. Se la pianta non c’è più, puoi archiviarla e conservare lo storico.',
      [
        { valore: 'archivia', testo: 'Archivia', icona: 'scatola' },
        {
          valore: 'elimina',
          testo: 'Elimina per sempre',
          icona: 'elimina',
          pericolo: true,
        },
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

  /** Una delle sezioni che cambiano: segnata se va portata in vista. */
  const mobile = (nome: Sezione, icona: Icona, titolo: string, ...contenuto: Node[]) => {
    // I lavori da fare si vedono subito, se non si torna da un'altra sezione.
    const lavori = nome === 'attivita' && !mostra && aperte.length > 0;
    const nodo = sezione(icona, titolo, mostra === nome || lavori, ...contenuto);
    if (mostra === nome) nodo.dataset['mostra'] = '';
    return nodo;
  };

  const perId = new Map(foto.map((f) => [f.id, f]));
  const aperte = attivita.filter(daFare);
  const concluse = attivita.filter((a) => !daFare(a)).reverse();
  const cura = Object.entries(pianta.cura ?? {});
  const sottotitolo = [pianta.specie, pianta.stile].filter(Boolean).join(' · ');

  const vociMisura = conVariazioni(misure).map(({ misura, variazioni }) =>
    voce(
      `#/misure/${misura.id}`,
      'misura',
      el('strong', { textContent: formattaData(misura.data) }),
      ...(Object.keys(CAMPI_MISURA) as CampoMisura[]).flatMap((campo) => {
        const valore = misura[campo];
        if (valore === undefined) return [];
        const { nome, unita } = CAMPI_MISURA[campo];
        const delta = variazioni[campo];
        const variazione =
          delta === undefined ? '' : ` (${differenza.format(delta)} ${unita})`;
        return el('span', {
          textContent: `${nome}: ${numero.format(valore)} ${unita}${variazione}`,
        });
      }),
      ...(misura.salute
        ? [el('span', { textContent: `Salute: ${misura.salute} su 5` })]
        : []),
      ...(misura.note
        ? [el('span', { className: 'righe', textContent: misura.note })]
        : []),
    ),
  );

  return el(
    'section',
    { className: 'scheda-pianta' },
    testata(
      '#/piante',
      'Piante',
      el('a', {
        href: `#/piante/${id}/modifica`,
        className: 'link',
        icona: 'modifica',
        textContent: 'Modifica',
      }),
    ),
    riquadroFoto(foto[0]?.blob, segnale, 'copertina'),
    el('h1', { textContent: pianta.nome }),
    ...(sottotitolo ? [el('p', { className: 'tenue', textContent: sottotitolo })] : []),
    ...(pianta.archiviata
      ? [el('p', { className: 'avviso', textContent: 'Archiviata' })]
      : []),
    el(
      'div',
      { className: 'azioni' },
      azione('intervento', 'piu', 'Nuovo intervento', 'secondario'),
      azione('misura', 'piu', 'Nuova misura', 'secondario'),
    ),
    // Prima quello che cambia, poi l'anagrafica.
    el(
      'div',
      { className: 'sezioni' },
      mobile(
        'attivita',
        'calendario',
        `Attività (${aperte.length})`,
        aperte.length
          ? storico(aperte.map(voceAttivita))
          : testo(undefined, 'Nessuna attività da fare.'),
        ...(concluse.length
          ? [
              sezione(
                'fatto',
                `Concluse (${concluse.length})`,
                false,
                storico(concluse.map(voceAttivita)),
              ),
            ]
          : []),
        el('a', {
          href: `#/piante/${id}/attivita`,
          className: 'link',
          icona: 'piu',
          textContent: 'Aggiungi un’attività',
        }),
      ),
      mobile(
        'diario',
        'diario',
        `Diario (${interventi.length})`,
        interventi.length
          ? storico(interventi.map((i) => voceDiario(i, perId, segnale)))
          : testo(undefined, 'Ancora nessuna voce.'),
      ),
      mobile(
        'misure',
        'misura',
        `Misure (${misure.length})`,
        vociMisura.length ? storico(vociMisura) : testo(undefined, 'Nessuna misura.'),
      ),
    ),
    el(
      'div',
      { className: 'sezioni' },
      sezione(
        'regole',
        'Dati',
        !mostra && !aperte.length,
        elencoVoci([
          ['Specie', pianta.specie],
          ['Stile', pianta.stile],
          ['Gruppo', pianta.gruppo],
          ['Vaso attuale', pianta.vaso],
        ]),
      ),
      sezione(
        'obiettivo',
        'Obiettivi di styling',
        false,
        testo(pianta.obiettiviStyling, 'Non ancora definiti.'),
      ),
      sezione(
        'goccia',
        'Cura',
        false,
        cura.length ? elencoVoci(cura) : testo(undefined, 'Nessuna indicazione.'),
      ),
      sezione('report', 'Note', false, testo(pianta.note, 'Nessuna nota.')),
    ),
    el('button', {
      type: 'button',
      className: 'secondario',
      icona: 'scatola',
      textContent: pianta.archiviata ? 'Togli dall’archivio' : 'Archivia',
      onclick: () => void archivia(!pianta.archiviata),
    }),
    el('button', {
      type: 'button',
      className: 'secondario pericolo',
      icona: 'elimina',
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
