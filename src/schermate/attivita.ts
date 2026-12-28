// Dettaglio e modulo di un'attività, con Fatta, Rimanda e Salta (§5).
import type { Database } from '../db/database';
import { eliminaAttivita, salvaAttivita } from '../db/diario';
import type { Attivita, Pianta, Priorita, TipoIntervento } from '../db/tipi';
import {
  aggiungiGiorni,
  daFare,
  rimandaAllAnnoDopo,
  rimandaDiGiorni,
} from '../diario/agenda';
import { leggiRinvaso, type Tema } from '../diario/rinvaso';
import { dataLocale } from '../foto/linea';
import { chiedi } from '../ui/conferma';
import { formattaFinestra } from '../ui/date';
import { el } from '../ui/dom';
import { etichettato, menu } from '../ui/foto';
import type { Icona } from '../ui/icone';
import { aspettoLavoro, riquadroIcona, senzaTitolo } from '../ui/lavori';
import { ErroreModulo, modulo, nonTrovato, vai } from '../ui/modulo';
import { testata } from '../ui/testata';
import { etichetteAttivita, PRIORITA, TIPI_INTERVENTO } from '../ui/voci';
import { apriSezione } from './pianta';

/** Chiede di quanto rimandare; `false` se si annulla. */
export async function rimanda(db: Database, a: Attivita): Promise<boolean> {
  const scelta = await chiedi('Rimandare?', a.titolo, [
    { valore: '14', testo: 'Di 2 settimane', icona: 'rimanda' },
    { valore: '30', testo: 'Di un mese', icona: 'rimanda' },
    { valore: 'anno', testo: 'All’anno prossimo', icona: 'rimanda' },
  ]);
  if (!scelta) return false;
  const oggi = dataLocale();
  const nuova =
    scelta === 'anno'
      ? rimandaAllAnnoDopo(a, oggi)
      : rimandaDiGiorni(a, Number(scelta), oggi);
  await salvaAttivita(db, nuova, a.id);
  return true;
}

export async function salta(db: Database, a: Attivita): Promise<boolean> {
  const scelta = await chiedi('Saltare questa attività?', a.titolo, [
    { valore: 'si', testo: 'Salta', icona: 'salta' },
  ]);
  if (!scelta) return false;
  await salvaAttivita(db, { ...a, stato: 'saltata' }, a.id);
  return true;
}

const TEMI_RINVASO: Record<Tema, string> = {
  vaso: 'Vaso',
  radici: 'Taglio delle radici',
  terriccio: 'Terriccio',
  funghi: 'Funghi',
};

export async function dettaglioAttivita(
  db: Database,
  id: string,
  daOggi: boolean,
  ridisegna: () => void,
): Promise<HTMLElement> {
  const a = await db.get('attivita', id);
  const pianta = a && (await db.get('piante', a.piantaId));
  if (!a || !pianta) return nonTrovato('Attività non trovata');

  const poi = (azione: Promise<boolean>) =>
    void azione.then((fatto) => fatto && ridisegna());
  const bottone = (
    icona: Icona,
    testo: string,
    onclick: () => void,
    classe = 'secondario',
  ) =>
    el('button', {
      type: 'button',
      icona,
      textContent: testo,
      className: classe,
      onclick,
    });

  const dettagli = senzaTitolo(a.dettagli, a.titolo);
  const rinvaso =
    a.tipo === 'rinvaso' ? leggiRinvaso(dettagli) : { voci: [], resto: dettagli };
  // Si dice una volta sola: la pianta può stare già in testata, il tipo già nel titolo.
  const tipo = TIPI_INTERVENTO[a.tipo] ?? a.tipo;
  const sottotitolo = [
    ...(daOggi
      ? [
          el('a', {
            href: `#/piante/${pianta.id}`,
            className: 'link',
            icona: 'foglia',
            textContent: pianta.nome,
          }),
        ]
      : []),
    ...(a.titolo.toLowerCase().includes(tipo.toLowerCase())
      ? []
      : [daOggi ? ` · ${tipo}` : tipo]),
  ];
  const voci: [string, string | undefined][] = [
    ['Finestra', formattaFinestra(a.finestraInizio, a.finestraFine)],
    ['Condizione', a.condizione],
    ['Perché', a.motivo],
    ['Dettagli', rinvaso.resto],
  ];
  const azioni = daFare(a)
    ? [
        el('a', {
          href: `#/attivita/${id}/fatta`,
          className: 'pulsante',
          icona: 'fatto',
          textContent: 'Fatta',
        }),
        bottone('rimanda', 'Rimanda', () => poi(rimanda(db, a))),
        bottone('salta', 'Salta', () => poi(salta(db, a))),
      ]
    : a.stato === 'saltata'
      ? [
          bottone('ripristina', 'Riapri', () =>
            poi(salvaAttivita(db, { ...a, stato: 'da-fare' }, id).then(() => true)),
          ),
        ]
      : a.interventoId
        ? [
            el('a', {
              href: `#/interventi/${a.interventoId}`,
              className: 'pulsante secondario',
              icona: 'diario',
              textContent: 'Apri la voce di diario',
            }),
          ]
        : [];

  return el(
    'section',
    {},
    testata(
      daOggi ? '#/' : `#/piante/${pianta.id}`,
      daOggi ? 'Oggi' : pianta.nome,
      el('a', {
        href: `#/attivita/${id}/modifica`,
        className: 'link',
        icona: 'modifica',
        textContent: 'Modifica',
      }),
    ),
    el(
      'div',
      { className: 'lavoro' },
      riquadroIcona(aspettoLavoro(a).icona),
      el('h1', { textContent: a.titolo }),
    ),
    ...(sottotitolo.length ? [el('p', {}, ...sottotitolo)] : []),
    etichetteAttivita(a, dataLocale()),
    ...(rinvaso.voci.length
      ? [
          el(
            'ul',
            { className: 'rinvaso' },
            ...rinvaso.voci.map(({ tema, valore, altro }) =>
              el(
                'li',
                {},
                riquadroIcona(tema),
                el(
                  'div',
                  {},
                  el('span', { className: 'tenue', textContent: TEMI_RINVASO[tema] }),
                  el('strong', { textContent: valore }),
                  ...altro.map((riga) =>
                    // Sotto "Vaso" basta "Volume".
                    el('span', {
                      textContent: riga.replace(
                        /^volume( del)? vaso( nuovo)?/i,
                        'Volume',
                      ),
                    }),
                  ),
                ),
              ),
            ),
          ),
        ]
      : []),
    el(
      'dl',
      {},
      ...voci
        .filter(([, valore]) => valore)
        .flatMap(([nome, valore]) => [
          el('dt', { textContent: nome }),
          el('dd', { className: 'righe', textContent: valore! }),
        ]),
    ),
    el('div', { className: 'azioni' }, ...azioni),
  );
}

export async function nuovaAttivita(
  db: Database,
  piantaId: string,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  if (!pianta) return nonTrovato('Pianta non trovata');
  return moduloAttivita(db, pianta);
}

export async function modificaAttivita(db: Database, id: string): Promise<HTMLElement> {
  const attivita = await db.get('attivita', id);
  const pianta = attivita && (await db.get('piante', attivita.piantaId));
  if (!attivita || !pianta) return nonTrovato('Attività non trovata');
  return moduloAttivita(db, pianta, attivita);
}

function moduloAttivita(db: Database, pianta: Pianta, a?: Attivita): HTMLElement {
  const oggi = dataLocale();
  const tipo = menu(TIPI_INTERVENTO, a?.tipo ?? 'potatura');
  const titolo = el('input', { required: true, value: a?.titolo ?? '' });
  const dettagli = el('textarea', { rows: 3, value: a?.dettagli ?? '' });
  const data = (value: string) => el('input', { type: 'date', required: true, value });
  const inizio = data(a?.finestraInizio ?? oggi);
  const fine = data(a?.finestraFine ?? aggiungiGiorni(oggi, 30));
  const condizione = el('input', { value: a?.condizione ?? '' });
  const priorita = menu(
    Object.fromEntries(Object.entries(PRIORITA).map(([n, t]) => [n, `${n} · ${t}`])),
    String(a?.priorita ?? 3),
  );
  const motivo = el('textarea', { rows: 2, value: a?.motivo ?? '' });
  const tornaAllaPianta = () => {
    apriSezione('attivita');
    vai(`#/piante/${pianta.id}`);
  };

  return modulo({
    indietro: a
      ? [`#/attivita/${a.id}`, 'Attività']
      : [`#/piante/${pianta.id}`, pianta.nome],
    titolo: a ? 'Modifica attività' : 'Nuova attività',
    campi: [
      etichettato('Titolo', titolo),
      etichettato('Tipo', tipo),
      el(
        'div',
        { className: 'coppia' },
        etichettato('Dal', inizio),
        etichettato('Al', fine),
      ),
      etichettato('Priorità', priorita),
      etichettato('Condizione', condizione),
      etichettato('Dettagli', dettagli),
      etichettato('Perché', motivo),
    ],
    salva: async () => {
      if (!titolo.value.trim()) throw new ErroreModulo('Scrivi un titolo.');
      if (fine.value < inizio.value) {
        throw new ErroreModulo('La data “Al” viene prima della data “Dal”.');
      }
      const salvata = await salvaAttivita(
        db,
        {
          piantaId: pianta.id,
          tipo: tipo.value as TipoIntervento,
          titolo: titolo.value.trim(),
          dettagli: dettagli.value.trim() || undefined,
          finestraInizio: inizio.value,
          finestraFine: fine.value,
          condizione: condizione.value.trim() || undefined,
          priorita: Number(priorita.value) as Priorita,
          motivo: motivo.value.trim() || undefined,
          stato: a?.stato ?? 'da-fare',
          origine: a?.origine ?? 'manuale',
          pianoId: a?.pianoId,
          interventoId: a?.interventoId,
        },
        a?.id,
      );
      if (a) vai(`#/attivita/${salvata.id}`);
      else tornaAllaPianta();
    },
    elimina: a && {
      domanda: 'Eliminare l’attività?',
      testo: 'La voce di diario collegata, se c’è, resta.',
      esegui: async () => {
        await eliminaAttivita(db, a.id);
        tornaAllaPianta();
      },
    },
  }).nodo;
}
