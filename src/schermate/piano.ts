// Anteprima obbligatoria di piano.json (§6.1): attività per pianta, caselle e doppioni.
import type { Database } from '../db/database';
import {
  confronta,
  importaPiano,
  type Azione,
  type Piano,
  type Voce,
} from '../import/piano';
import { formattaFinestra } from '../ui/date';
import { el } from '../ui/dom';
import { PRIORITA, TIPI_INTERVENTO } from '../ui/voci';

export async function anteprimaPiano(db: Database, piano: Piano): Promise<Node[]> {
  const [piante, attivita] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
  ]);
  const voci = confronta(piano, piante, attivita);
  const scelte: { voce: Voce; azione: () => Azione }[] = [];

  const descrizione = ({ voce }: Voce) => [
    el('strong', { textContent: voce.titolo }),
    el('span', {
      className: 'tenue',
      textContent: `${TIPI_INTERVENTO[voce.tipo]} · ${PRIORITA[voce.priorita]} · ${formattaFinestra(voce.finestraInizio, voce.finestraFine)}`,
    }),
    ...[voce.condizione, voce.dettagli, voce.motivo].flatMap((testo) =>
      testo ? [el('span', { className: 'tenue righe', textContent: testo })] : [],
    ),
  ];

  function riga(v: Voce): HTMLElement {
    const [doppione] = v.doppioni;
    if (doppione) {
      const scelta = el(
        'select',
        { ariaLabel: `Cosa fare di "${v.voce.titolo}"` },
        el('option', { value: 'salta', textContent: 'Salta: tieni quella che c’è' }),
        el('option', { value: 'sostituisci', textContent: 'Sostituisci quella che c’è' }),
        el('option', { value: 'aggiungi', textContent: 'Tieni entrambe' }),
      );
      scelte.push({ voce: v, azione: () => scelta.value as Azione });
      return el(
        'li',
        {},
        ...descrizione(v),
        el('span', {
          className: 'avviso',
          textContent: `Possibile doppione di "${doppione.titolo}" (${formattaFinestra(doppione.finestraInizio, doppione.finestraFine)}).`,
        }),
        scelta,
      );
    }
    const spunta = el('input', { type: 'checkbox', checked: true });
    scelte.push({ voce: v, azione: () => (spunta.checked ? 'aggiungi' : 'salta') });
    return el(
      'li',
      {},
      el('label', { className: 'spunta' }, spunta, 'Importa'),
      ...descrizione(v),
    );
  }

  const gruppi = piante
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
    .flatMap((p) => {
      const sue = voci.filter((v) => v.piantaId === p.id);
      return sue.length
        ? [
            el('h2', { icona: 'foglia', textContent: p.nome }),
            el('ul', { className: 'storico' }, ...sue.map(riga)),
          ]
        : [];
    });
  const sconosciute = voci.filter((v) => !v.piantaId);
  const esito = el('div', { ariaLive: 'polite' });
  const importa = el('button', {
    type: 'button',
    icona: 'importa',
    textContent: 'Importa le attività scelte',
    disabled: !scelte.length,
    onclick: async () => {
      importa.disabled = true;
      try {
        const n = await importaPiano(
          db,
          scelte.map((s) => ({ voce: s.voce, azione: s.azione() })),
        );
        esito.replaceChildren(
          el('p', { textContent: `Attività importate: ${n}.` }),
          el('a', {
            href: '#/oggi',
            className: 'pulsante',
            icona: 'calendario',
            textContent: 'Vai a Oggi',
          }),
        );
      } catch (errore) {
        importa.disabled = false;
        esito.replaceChildren(
          el('p', { className: 'avviso', role: 'alert', textContent: String(errore) }),
        );
      }
    },
  });

  return [
    el('h2', { icona: 'report', textContent: 'Piano di Claude' }),
    ...(piano.note ? [el('p', { className: 'righe', textContent: piano.note })] : []),
    ...(sconosciute.length
      ? [
          el('p', {
            className: 'avviso',
            textContent: `Non importabili, la pianta non esiste: ${sconosciute
              .map((v) => `${v.voce.pianta} (${v.voce.titolo})`)
              .join('; ')}.`,
          }),
        ]
      : []),
    ...gruppi,
    importa,
    esito,
  ];
}
