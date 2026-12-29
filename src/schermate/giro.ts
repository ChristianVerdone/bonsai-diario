// Il giro foto: una pianta dopo l'altra, quattro lati ciascuna, tutte foto di controllo.
import { leggiImpostazioni, type Database } from '../db/database';
import { salvaIntervento, salvaMisura } from '../db/diario';
import { giroFoto, LATI_GIRO, type LatoGiro, type Tappa } from '../diario/agenda';
import { diametroMm, leggiNumero, scriviNumero } from '../diario/misure';
import { dataLocale } from '../foto/linea';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { etichettato, LATI } from '../ui/foto';
import { icona } from '../ui/icone';
import { ErroreModulo } from '../ui/modulo';
import { testata } from '../ui/testata';
import { fotocamera } from './fotocamera';
import { campoNumero, CIRCONFERENZA, numeroDi } from './misura';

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
    const altezza = campoNumero();
    const circonferenza = campoNumero();
    const diametro = el('p', { className: 'tenue', ariaLive: 'polite' });
    circonferenza.oninput = () => {
      const cm = leggiNumero(circonferenza.value);
      diametro.textContent = cm ? `Diametro: ${scriviNumero(diametroMm(cm))} mm` : '';
    };
    // L'id nasce con la schermata: riprovando dopo un errore non nascono doppioni.
    const misuraId = crypto.randomUUID();

    async function salvaMisure(): Promise<void> {
      const altezzaCm = numeroDi('Altezza', altezza);
      const cm = numeroDi(CIRCONFERENZA, circonferenza);
      if (!altezzaCm && !cm) return;
      await salvaMisura(
        db,
        {
          piantaId: pianta.id,
          data: dataLocale(),
          altezzaCm,
          diametroTroncoMm: cm && diametroMm(cm),
        },
        misuraId,
      );
    }

    async function segnaFatte(): Promise<void> {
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
    }

    /** Le misure scritte si salvano comunque, anche lasciando l'attività da fare. */
    async function prosegui(fatta: boolean): Promise<void> {
      segna.disabled = lascia.disabled = true;
      try {
        await salvaMisure();
        if (fatta) await segnaFatte();
        if (!segnale.aborted) vaiA(indice + 1);
      } catch (e) {
        segna.disabled = lascia.disabled = false;
        errore.textContent =
          e instanceof ErroreModulo ? e.message : messaggioSalvataggio(e);
        errore.hidden = false;
      }
    }
    const segna = el('button', {
      type: 'button',
      icona: 'fatto',
      textContent: 'Fatta',
      onclick: () => void prosegui(true),
    });
    const lascia = el('button', {
      type: 'button',
      className: 'secondario',
      icona: 'avanti',
      textContent: 'Lasciala da fare',
      onclick: () => void prosegui(false),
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
        el('h2', { icona: 'misura', textContent: 'Misure (facoltative)' }),
        etichettato('Altezza (cm)', altezza),
        etichettato(`${CIRCONFERENZA} (cm)`, circonferenza),
        diametro,
        errore,
        segna,
        lascia,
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
