import { importaDati, type Database, type ModoImport } from '../db/database';
import type { FileDati } from '../db/tipi';
import { validaDati } from '../import/dati';
import { estraiJson, validaPiano } from '../import/piano';
import { chiedi } from '../ui/conferma';
import { sceltaFile } from '../ui/consegna';
import { el } from '../ui/dom';
import { anteprimaPiano } from './piano';
import { testata } from '../ui/testata';

const NOMI = {
  piante: 'Piante',
  interventi: 'Voci di diario',
  attivita: 'Attività',
  misure: 'Misure',
};

export function importa(db: Database): HTMLElement {
  const zona = el('div', { ariaLive: 'polite' });
  // Senza "text/plain" alcuni iPhone mostrano il file .json come non selezionabile.
  const scelta = el('input', {
    type: 'file',
    accept: '.json,application/json,text/plain',
  });

  const errore = (righe: string[]) =>
    zona.replaceChildren(
      el('p', { className: 'avviso', textContent: 'File non importato.' }),
      el('ul', {}, ...righe.map((r) => el('li', { textContent: r }))),
    );

  async function scrivi(dati: FileDati, modo: ModoImport): Promise<void> {
    await importaDati(db, dati, modo);
    zona.replaceChildren(
      el('p', { textContent: 'Importazione completata.' }),
      el('a', {
        href: '#/piante',
        className: 'pulsante',
        icona: 'foglia',
        textContent: 'Vai alle piante',
      }),
    );
  }

  /** Un piano di Claude o un file di dati: lo dice il campo "formato". */
  async function anteprima(testo: string): Promise<void> {
    let letto: unknown;
    try {
      letto = estraiJson(testo);
    } catch {
      return void errore(['Il testo non è un JSON leggibile.']);
    }
    const formato = (letto as { formato?: unknown } | null)?.formato;
    if (formato === 'bonsai-piano') {
      const piano = validaPiano(letto);
      if (!piano.ok) return void errore(piano.errori);
      return void zona.replaceChildren(...(await anteprimaPiano(db, piano.piano)));
    }
    const esito = validaDati(letto);
    if (!esito.ok) return void errore(esito.errori);
    const { dati } = esito;
    const conteggi = await importaDati(db, dati, 'aggiungi', true);
    const nomi = new Map(dati.piante.map((p) => [p.slug, p.nome]));
    const fallito = (e: unknown) => errore([String(e)]);

    zona.replaceChildren(
      el('h2', { icona: 'osservazione', textContent: 'Anteprima' }),
      el(
        'table',
        {},
        el(
          'tr',
          {},
          el('th', { textContent: '' }),
          el('th', { textContent: 'Nuovi' }),
          el('th', { textContent: 'Già presenti' }),
        ),
        ...Object.entries(conteggi).map(([chiave, c]) =>
          el(
            'tr',
            {},
            el('th', { textContent: NOMI[chiave as keyof typeof NOMI] }),
            el('td', { textContent: String(c.nuovi) }),
            el('td', { textContent: String(c.presenti) }),
          ),
        ),
      ),
      ...(dati.daRivedere.length
        ? [
            el('h2', { icona: 'attenzione', textContent: 'Da rivedere a mano' }),
            el('p', {
              textContent: 'Non diventano attività: restano nelle note della pianta.',
            }),
            el(
              'ul',
              {},
              ...dati.daRivedere.map((v) =>
                el('li', {
                  textContent: `${nomi.get(v.pianta) ?? v.pianta}: ${v.testo}`,
                }),
              ),
            ),
          ]
        : []),
      el('button', {
        type: 'button',
        icona: 'importa',
        textContent: 'Importa i nuovi',
        onclick: () => void scrivi(dati, 'aggiungi').catch(fallito),
      }),
      el('button', {
        type: 'button',
        className: 'secondario',
        icona: 'sostituisci',
        textContent: 'Sostituisci tutto',
        onclick: async () => {
          const conferma = await chiedi(
            'Sostituire tutto?',
            'Piante, diario, attività e misure dell’app vengono cancellati e rimpiazzati da quelli del file. Le foto restano solo per le piante presenti nel file.',
            [
              {
                valore: 'si',
                testo: 'Sostituisci',
                icona: 'sostituisci',
                pericolo: true,
              },
            ],
          );
          if (conferma) await scrivi(dati, 'sostituisci').catch(fallito);
        },
      }),
    );
  }

  scelta.onchange = () => {
    const file = scelta.files?.[0];
    if (file) {
      file
        .text()
        .then(anteprima)
        .catch((e: unknown) => errore([String(e)]));
    }
  };
  const incollato = el('textarea', { rows: 4, ariaLabel: 'Testo del piano' });
  const leggi = el('button', {
    type: 'button',
    className: 'secondario',
    icona: 'report',
    textContent: 'Leggi il testo incollato',
    onclick: () => void anteprima(incollato.value).catch((e) => errore([String(e)])),
  });

  return el(
    'section',
    {},
    testata('#/impostazioni', 'Impostazioni'),
    el('h1', { textContent: 'Importa' }),
    el('p', {
      textContent:
        'Scegli il piano.json di Claude (o import-iniziale.json). Prima di scrivere vedrai cosa contiene.',
    }),
    ...sceltaFile(scelta, 'Scegli il file'),
    el(
      'details',
      {},
      el('summary', {
        icona: 'report',
        textContent: 'Oppure incolla il testo del piano',
      }),
      incollato,
      leggi,
    ),
    zona,
  );
}
