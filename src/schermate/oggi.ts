// La home: lavori di stagione e foto di controllo da fare (§5).
import { leggiImpostazioni, type Database } from '../db/database';
import type { Attivita } from '../db/tipi';
import { agenda, fotoDovute } from '../diario/agenda';
import { statoBackup } from '../export/promemoria';
import { dataLocale, ultimePerPianta } from '../foto/linea';
import { formattaData, formattaFinestra } from '../ui/date';
import { eInstallata, eIphone } from '../ui/dispositivo';
import { el } from '../ui/dom';
import { riquadroFoto } from '../ui/foto';
import { icona } from '../ui/icone';
import { etichetteAttivita } from '../ui/voci';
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
  const daFotografare = fotoDovute(piante, foto, impostazioni.mesiControllo, data);

  const poi = (azione: Promise<boolean>) =>
    void azione.then((fatto) => fatto && ridisegna());
  const bottone = (testo: string, onclick: () => void) =>
    el('button', {
      type: 'button',
      className: 'secondario',
      textContent: testo,
      onclick,
    });

  const fatta = (a: Attivita) =>
    el('a', {
      href: `#/attivita/${a.id}/fatta`,
      className: 'pulsante',
      textContent: 'Fatta',
    });

  const lavoro = (a: Attivita, ...azioni: Node[]) =>
    el(
      'li',
      {},
      el(
        'a',
        { href: `#/attivita/${a.id}`, className: 'lavoro-testo' },
        riquadroFoto(ultime.get(a.piantaId)?.miniatura, segnale, 'francobollo'),
        el(
          'span',
          { className: 'voce' },
          el('strong', { textContent: a.titolo }),
          el('span', { textContent: nomi.get(a.piantaId) ?? '' }),
          el('span', {
            className: 'tenue',
            textContent: formattaFinestra(a.finestraInizio, a.finestraFine),
          }),
          ...(a.condizione
            ? [el('span', { className: 'tenue', textContent: a.condizione })]
            : []),
          etichetteAttivita(a, data),
        ),
      ),
      ...(azioni.length ? [el('div', { className: 'azioni' }, ...azioni)] : []),
    );

  const gruppo = (titolo: string, voci: HTMLElement[]) =>
    voci.length
      ? [
          el('h2', { textContent: `${titolo} (${voci.length})` }),
          el('ul', { className: 'lavori' }, ...voci),
        ]
      : [];

  const elenchi = [
    ...gruppo(
      'Scadute',
      scadute.map((a) =>
        lavoro(
          a,
          fatta(a),
          bottone('Rimanda', () => poi(rimanda(db, a))),
          bottone('Salta', () => poi(salta(db, a))),
        ),
      ),
    ),
    ...gruppo(
      'Da fare ora',
      aperte.map((a) => lavoro(a, fatta(a))),
    ),
    ...gruppo(
      'In apertura',
      inApertura.map((a) => lavoro(a)),
    ),
    ...gruppo(
      'Foto di controllo',
      daFotografare.map((p) =>
        el(
          'li',
          {},
          el(
            'a',
            { href: `#/piante/${p.id}/fotocamera`, className: 'riga-foto' },
            icona('fotocamera'),
            p.nome,
          ),
        ),
      ),
    ),
  ];

  const sezione = el(
    'section',
    {},
    el(
      'div',
      { className: 'intestazione' },
      el('h1', { textContent: 'Oggi' }),
      el('a', { href: '#/impostazioni', className: 'link', textContent: 'Impostazioni' }),
    ),
    el('p', { className: 'tenue', textContent: formattaData(data) }),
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
        el('a', { href: '#/esporta', className: 'link', textContent: 'Fai il backup' }),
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
