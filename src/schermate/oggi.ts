// La home: lavori di stagione e foto di controllo da fare (§5).
import { leggiImpostazioni, type Database } from '../db/database';
import type { Attivita } from '../db/tipi';
import { agenda, chiedeFoto, giroFoto, LATI_GIRO } from '../diario/agenda';
import { statoBackup } from '../export/promemoria';
import { dataLocale, ultimePerPianta } from '../foto/linea';
import { dataBreve, formattaData } from '../ui/date';
import { eInstallata, eIphone } from '../ui/dispositivo';
import { el } from '../ui/dom';
import { riquadroFoto } from '../ui/foto';
import { icona, type Icona } from '../ui/icone';
import { aspettoLavoro, riquadroIcona, stessoLavoro } from '../ui/lavori';
import { etichetta, PRIORITA, TIPI_INTERVENTO } from '../ui/voci';
import { rimanda, salta } from './attivita';

export async function oggi(
  db: Database,
  ridisegna: () => void,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const [piante, attivita, foto, impostazioni] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
    db.getAll('foto'),
    leggiImpostazioni(db),
  ]);
  const data = dataLocale();
  const nomi = new Map(piante.map((p) => [p.id, p.nome]));
  const ultime = ultimePerPianta(foto);
  const { scadute, aperte, inApertura } = agenda(attivita, piante, data);
  const daFotografare = giroFoto(
    piante,
    attivita,
    foto,
    impostazioni.mesiControllo,
    data,
  );

  const poi = (azione: Promise<boolean>) =>
    void azione.then((fatto) => fatto && ridisegna());
  const bottone = (icona: Icona, testo: string, onclick: () => void) =>
    el('button', {
      type: 'button',
      className: 'secondario',
      icona,
      textContent: testo,
      onclick,
    });

  const foglio = (piantaId: string) =>
    riquadroFoto(ultime.get(piantaId)?.miniatura, segnale, 'francobollo');

  const fatta = (a: Attivita, lavoro: string) =>
    el(
      'a',
      {
        href: `#/attivita/${a.id}/fatta`,
        className: 'pulsante tondo',
        ariaLabel: `Fatta: ${lavoro}, ${nomi.get(a.piantaId) ?? ''}`,
      },
      icona('fatto'),
    );

  /** Una scheda per lavoro: icona e nome una volta sola, poi le piante. */
  const scheda = (disegno: Icona, nome: string, righe: HTMLElement[]) =>
    el(
      'li',
      {},
      el('h3', { className: 'lavoro' }, riquadroIcona(disegno), nome),
      el('ul', { className: 'piante-lavoro' }, ...righe),
    );

  type Opzioni = { quando: (a: Attivita) => string; azioni?: 'fatta' | 'tutte' };

  function riga(a: Attivita, lavoro: string, simili: Attivita[], opzioni: Opzioni) {
    // Il titolo serve solo se icona e pianta non bastano a capire di che si tratta.
    const ambigua =
      lavoro === TIPI_INTERVENTO.altro ||
      simili.filter((s) => s.piantaId === a.piantaId).length > 1;
    return el(
      'li',
      {},
      el(
        'a',
        { href: `#/attivita/${a.id}`, className: 'pianta-lavoro' },
        foglio(a.piantaId),
        el(
          'span',
          { className: 'voce' },
          el('strong', { textContent: nomi.get(a.piantaId) ?? '' }),
          ...(ambigua
            ? [el('span', { className: 'due-righe', textContent: a.titolo })]
            : []),
          el('span', { className: 'tenue', textContent: opzioni.quando(a) }),
          ...(a.priorita === 1 ? [etichetta(PRIORITA[1], 'salute')] : []),
        ),
      ),
      ...(opzioni.azioni ? [fatta(a, lavoro)] : []),
      ...(opzioni.azioni === 'tutte'
        ? [
            el(
              'div',
              { className: 'azioni' },
              bottone('rimanda', 'Rimanda', () => poi(rimanda(db, a))),
              bottone('salta', 'Salta', () => poi(salta(db, a))),
            ),
          ]
        : []),
    );
  }

  /** Per i lavori ripetuti; sotto "Altro" finiscono invece cose diverse tra loro. */
  function insieme(lavoro: string, simili: Attivita[]): HTMLElement[] {
    const uguali = stessoLavoro(simili, simili[0]!);
    if (lavoro === TIPI_INTERVENTO.altro || uguali.length < 2) return [];
    return [
      el(
        'li',
        {},
        el('a', {
          href: `#/insieme/${uguali[0]!.id}`,
          className: 'pulsante secondario largo',
          icona: 'fatto',
          textContent: 'Fatta per più piante',
        }),
      ),
    ];
  }

  const gruppo = (icona: Icona, titolo: string, quante: number, schede: HTMLElement[]) =>
    quante
      ? [
          el('h2', { icona, textContent: `${titolo} (${quante})` }),
          el('ul', { className: 'lavori' }, ...schede),
        ]
      : [];

  // I gruppi restano nell'ordine dell'agenda: per primo quello con il lavoro più urgente.
  const perLavoro = (
    icona: Icona,
    titolo: string,
    elenco: Attivita[],
    opzioni: Opzioni,
  ) =>
    gruppo(
      icona,
      titolo,
      elenco.length,
      [...Map.groupBy(elenco, (a) => aspettoLavoro(a).nome)].map(([nome, simili]) =>
        scheda(aspettoLavoro(simili[0]!).icona, nome, [
          ...simili.map((a) => riga(a, nome, simili, opzioni)),
          ...(opzioni.azioni ? insieme(nome, simili) : []),
        ]),
      ),
    );

  const elenchi = [
    ...perLavoro('attenzione', 'Scadute', scadute, {
      quando: (a) => `Scaduta il ${dataBreve(a.finestraFine, data)}`,
      azioni: 'tutte',
    }),
    // Le attività di foto aperte stanno nel giro, più sotto.
    ...perLavoro(
      'orologio',
      'Da fare ora',
      aperte.filter((a) => !chiedeFoto(a)),
      {
        quando: (a) => `Entro il ${dataBreve(a.finestraFine, data)}`,
        azioni: 'fatta',
      },
    ),
    ...gruppo('fotocamera', 'Foto di controllo', daFotografare.length, [
      scheda('fotocamera', 'Giro foto', [
        el(
          'li',
          {},
          el('a', {
            href: '#/giro',
            className: 'pulsante largo',
            icona: 'fotocamera',
            textContent: 'Inizia il giro',
          }),
        ),
        ...daFotografare.map(({ pianta, attivita: richieste, fatti }) => {
          const scadenza = richieste.map((a) => a.finestraFine).sort()[0];
          return el(
            'li',
            {},
            el(
              'a',
              { href: `#/giro/${pianta.id}`, className: 'pianta-lavoro' },
              foglio(pianta.id),
              el(
                'span',
                { className: 'voce' },
                el('strong', { textContent: pianta.nome }),
                el('span', {
                  className: 'tenue',
                  textContent: [
                    `${fatti.size} lati su ${LATI_GIRO.length}`,
                    ...(scadenza ? [`entro il ${dataBreve(scadenza, data)}`] : []),
                  ].join(' · '),
                }),
              ),
              icona('avanti'),
            ),
          );
        }),
      ]),
    ]),
    ...perLavoro('calendario', 'In apertura', inApertura, {
      quando: (a) => `Dal ${dataBreve(a.finestraInizio, data)}`,
    }),
  ];

  const sezione = el(
    'section',
    {},
    el(
      'div',
      { className: 'intestazione' },
      el('h1', { textContent: 'Oggi' }),
      el('span', { className: 'tenue', textContent: formattaData(data) }),
    ),
  );

  if (eIphone() && !eInstallata()) {
    sezione.append(
      el(
        'p',
        { className: 'avviso' },
        'Installa l’app prima di usarla: tocca Condividi, poi “Aggiungi alla schermata Home”. ' +
          'I dati inseriti in Safari non passano all’app installata e Safari può cancellarli.',
      ),
    );
  }

  const backup = statoBackup(
    impostazioni.ultimoBackup,
    data,
    piante.length > 0 || foto.length > 0,
  );
  if (backup.tipo === 'mai' || backup.tipo === 'vecchio') {
    sezione.append(
      el(
        'p',
        { className: 'avviso' },
        backup.tipo === 'mai'
          ? 'Non hai ancora fatto nessun backup: le foto stanno solo su questo telefono. '
          : `L’ultimo backup risale a ${backup.giorni} giorni fa. `,
        el('a', {
          href: '#/esporta',
          className: 'link',
          icona: 'backup',
          textContent: 'Fai il backup',
        }),
      ),
    );
  }

  if (elenchi.length) {
    sezione.append(...elenchi);
  } else {
    sezione.append(
      el(
        'div',
        { className: 'vuoto' },
        icona('calendario'),
        el('p', {
          textContent: piante.length
            ? 'Niente da fare per ora.'
            : 'Qui compariranno i lavori di stagione e le foto di controllo da fare.',
        }),
        el('a', {
          href: '#/piante',
          className: 'pulsante',
          icona: 'foglia',
          textContent: 'Le mie piante',
        }),
      ),
    );
  }

  sezione.append(
    el('p', { className: 'versione', textContent: `Versione ${__VERSIONE__}` }),
  );
  return sezione;
}
