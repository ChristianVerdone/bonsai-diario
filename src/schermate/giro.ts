// Il giro foto: una pianta dopo l'altra, quattro lati ciascuna, tutte foto di controllo.
import { leggiImpostazioni, type Database } from '../db/database';
import { salvaIntervento } from '../db/diario';
import { giroFoto, LATI_GIRO, type LatoGiro, type Tappa } from '../diario/agenda';
import { dataLocale } from '../foto/linea';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { LATI } from '../ui/foto';
import { icona } from '../ui/icone';
import { testata } from '../ui/testata';
import { fotocamera } from './fotocamera';

export async function giro(
  db: Database,
  segnale: AbortSignal,
  daPianta?: string,
): Promise<HTMLElement> {
  const [piante, attivita, foto, { mesiControllo }] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
    db.getAll('foto'),
    leggiImpostazioni(db),
  ]);
  const tutte = giroFoto(piante, attivita, foto, mesiControllo, dataLocale());
  // Partendo da una pianta si prosegue con le successive, poi con quelle prima.
  const inizio = Math.max(
    0,
    tutte.findIndex((t) => t.pianta.id === daPianta),
  );
  const tappe = [...tutte.slice(inizio), ...tutte.slice(0, inizio)];

  const contenitore = el('div');
  const sessione = { soloSistema: false };
  let scattate = 0;
  let passo: AbortController | undefined;
  segnale.addEventListener('abort', () => passo?.abort());

  /** Cambia passo: spegne la fotocamera del precedente e libera le sue immagini. */
  async function mostra(
    crea: (s: AbortSignal) => HTMLElement | Promise<HTMLElement>,
  ): Promise<void> {
    passo?.abort();
    const { signal } = (passo = new AbortController());
    if (segnale.aborted) return passo.abort();
    const nodo = await crea(signal);
    if (signal.aborted) return;
    contenitore.replaceChildren(nodo);
    const titolo = nodo.querySelector('h1');
    if (titolo) {
      titolo.tabIndex = -1;
      titolo.focus({ preventScroll: true });
    }
  }

  const prossimoLato = ({ fatti }: Tappa) => LATI_GIRO.find((l) => !fatti.has(l));

  function vaiA(indice: number): void {
    const tappa = tappe[indice];
    if (!tappa) return void mostra(fine);
    const lato = prossimoLato(tappa);
    if (lato) scatta(indice, lato);
    else chiudi(indice);
  }

  function scatta(indice: number, lato: LatoGiro): void {
    const tappa = tappe[indice]!;
    const { pianta, fatti } = tappa;
    void mostra((s) =>
      fotocamera(db, pianta.id, s, {
        lato,
        sessione,
        comandi: el(
          'div',
          { className: 'giro' },
          el('h1', { textContent: pianta.nome }),
          el('p', {
            className: 'tenue',
            textContent: `Pianta ${indice + 1} di ${tappe.length}`,
          }),
          el(
            'div',
            { className: 'lati' },
            ...LATI_GIRO.map((l) => {
              const scelta = el('button', {
                type: 'button',
                className: l === lato ? '' : 'secondario',
                icona: fatti.has(l) ? 'fatto' : 'fotocamera',
                textContent: LATI[l],
                ariaLabel: fatti.has(l) ? `${LATI[l]}, già scattato` : LATI[l],
                onclick: () => scatta(indice, l),
              });
              if (l === lato) scelta.setAttribute('aria-current', 'step');
              return scelta;
            }),
          ),
        ),
        avanti: el('button', {
          type: 'button',
          className: 'secondario',
          icona: 'avanti',
          textContent: indice + 1 < tappe.length ? 'Pianta successiva' : 'Fine del giro',
          onclick: () => chiudi(indice),
        }),
        salvata: () => {
          fatti.add(lato);
          scattate++;
          if (!s.aborted) vaiA(indice);
        },
      }),
    );
  }

  /** Lasciando una pianta fotografata, propone di segnare fatta la sua attività di foto. */
  function chiudi(indice: number): void {
    const { pianta, attivita: daChiudere, fatti } = tappe[indice]!;
    if (!daChiudere.length || !fatti.size) return vaiA(indice + 1);

    const errore = el('p', { className: 'avviso', hidden: true, role: 'alert' });
    const segna = el('button', {
      type: 'button',
      icona: 'fatto',
      textContent: 'Fatta',
      onclick: async () => {
        segna.disabled = true;
        try {
          // Tolte man mano: riprovando dopo un errore non nascono doppioni.
          while (daChiudere.length) {
            const a = daChiudere[0]!;
            await salvaIntervento(
              db,
              {
                id: crypto.randomUUID(),
                piantaId: pianta.id,
                data: dataLocale(),
                tipo: a.tipo,
                descrizione: a.titolo,
                note: `Foto di controllo: ${LATI_GIRO.filter((l) => fatti.has(l))
                  .map((l) => LATI[l].toLowerCase())
                  .join(', ')}.`,
                attivitaId: a.id,
              },
              [],
            );
            daChiudere.shift();
          }
          if (!segnale.aborted) vaiA(indice + 1);
        } catch (e) {
          segna.disabled = false;
          errore.textContent = messaggioSalvataggio(e);
          errore.hidden = false;
        }
      },
    });
    void mostra(() =>
      el(
        'section',
        {},
        testata('#/', 'Oggi'),
        el('h1', { textContent: pianta.nome }),
        el('p', {
          textContent: `Lati fotografati: ${fatti.size} di ${LATI_GIRO.length}. Segno fatta questa attività?`,
        }),
        // Le istruzioni possono chiedere altro (misure, dettagli): si leggono prima di chiudere.
        ...daChiudere.map((a) =>
          el(
            'div',
            {},
            el('strong', { textContent: a.titolo }),
            ...(a.dettagli ? [el('p', { textContent: a.dettagli })] : []),
          ),
        ),
        errore,
        segna,
        el('button', {
          type: 'button',
          className: 'secondario',
          icona: 'avanti',
          textContent: 'Lasciala da fare',
          onclick: () => vaiA(indice + 1),
        }),
      ),
    );
  }

  const fine = () =>
    el(
      'section',
      {},
      testata('#/', 'Oggi'),
      el(
        'div',
        { className: 'vuoto' },
        icona(scattate ? 'fatto' : 'fotocamera'),
        el('h1', { textContent: scattate ? 'Giro finito' : 'Nessuna foto scattata' }),
        ...(scattate
          ? [
              el('p', {
                textContent: `Foto salvate: ${scattate}. Stanno solo su questo telefono: conviene fare un backup.`,
              }),
              el('a', {
                href: '#/esporta',
                className: 'pulsante',
                icona: 'backup',
                textContent: 'Fai il backup',
              }),
            ]
          : []),
        el('a', {
          href: '#/',
          className: 'pulsante secondario',
          icona: 'calendario',
          textContent: 'Vai a Oggi',
        }),
      ),
    );

  vaiA(0);
  return contenitore;
}
