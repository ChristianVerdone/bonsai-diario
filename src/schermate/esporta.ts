// Esporta: report per Claude, calendario, backup completo e ripristino.
import { aggiornaImpostazioni, leggiImpostazioni, type Database } from '../db/database';
import { creaBackup, stimaBackup, type EsitoBackup } from '../export/backup';
import { creaCalendario, nomeCalendario } from '../export/calendario';
import { giorniTra } from '../export/promemoria';
import { dataLocale } from '../foto/linea';
import {
  anteprimaRipristino,
  leggiBackup,
  ripristina,
  type Anteprima,
  type Letto,
  type ModoRipristino,
} from '../import/ripristino';
import { chiedi } from '../ui/conferma';
import { consegna, megabyte, sceltaFile } from '../ui/consegna';
import { formattaData } from '../ui/date';
import { el } from '../ui/dom';
import { testata } from '../ui/testata';
import { sezioneReport } from './report';

const NOMI = {
  piante: 'Piante',
  interventi: 'Voci di diario',
  attivita: 'Attività',
  misure: 'Misure',
  foto: 'Foto',
} as const;

const messaggioErrore = (errore: unknown) =>
  errore instanceof DOMException && errore.name === 'QuotaExceededError'
    ? 'Non c’è abbastanza spazio sul telefono. Libera un po’ di memoria e riprova.'
    : `Qualcosa non ha funzionato: ${String(errore)}`;

export function esporta(db: Database): HTMLElement {
  const zonaBackup = el('div', { ariaLive: 'polite' });
  const zonaRipristino = el('div', { ariaLive: 'polite' });
  const ultimo = el('p', { className: 'tenue' });

  async function mostraUltimo(): Promise<void> {
    const { ultimoBackup } = await leggiImpostazioni(db);
    const giorni = ultimoBackup ? giorniTra(ultimoBackup, dataLocale()) : 0;
    const fa = giorni === 0 ? 'oggi' : giorni === 1 ? 'ieri' : `${giorni} giorni fa`;
    ultimo.textContent = ultimoBackup
      ? `Ultimo backup: ${formattaData(ultimoBackup)} (${fa}).`
      : 'Non hai ancora fatto nessun backup.';
  }

  // ----- Backup -----
  // Su iPhone condividere o scaricare deve partire direttamente dal tocco: il file si
  // prepara prima, e i due pulsanti lo usano subito.
  const segnaFatto = () =>
    aggiornaImpostazioni(db, { ultimoBackup: dataLocale() }).then(mostraUltimo);

  function pronto({ file, foto, saltate }: EsitoBackup): void {
    zonaBackup.replaceChildren(
      el('p', {
        textContent: `${file.name}: ${foto} foto, ${megabyte(file.size)}.`,
      }),
      ...(saltate.length
        ? [
            el('p', {
              className: 'avviso',
              textContent: `${saltate.length} foto non si sono potute leggere e non sono nel backup: ${saltate
                .map((s) => `${s.piantaNome} (${formattaData(s.data)})`)
                .join(', ')}.`,
            }),
          ]
        : []),
      ...consegna(file, 'Backup', segnaFatto),
      el('p', {
        className: 'tenue',
        textContent:
          'Salvalo in File, meglio su iCloud Drive, e tieni una seconda copia fuori dal telefono.',
      }),
    );
  }

  const prepara = el('button', {
    type: 'button',
    icona: 'backup',
    textContent: 'Prepara backup',
    onclick: () => {
      prepara.disabled = true;
      zonaBackup.replaceChildren(el('p', { textContent: 'Preparo il backup…' }));
      creaBackup(db, dataLocale())
        .then(pronto)
        .catch((errore: unknown) =>
          zonaBackup.replaceChildren(
            el('p', {
              className: 'avviso',
              role: 'alert',
              textContent: messaggioErrore(errore),
            }),
          ),
        )
        .finally(() => (prepara.disabled = false));
    },
  });

  const riepilogo = el('p', { className: 'tenue' });
  void stimaBackup(db).then(({ foto, byte }) => {
    riepilogo.textContent = foto
      ? `Nel backup entreranno ${foto} foto (circa ${megabyte(byte)}).`
      : 'Per ora non ci sono foto.';
  });
  void mostraUltimo();

  // ----- Ripristino -----
  const errore = (testo: string) =>
    zonaRipristino.replaceChildren(
      el('p', { className: 'avviso', role: 'alert', textContent: testo }),
    );

  function tabella(anteprima: Anteprima): HTMLElement {
    return el(
      'table',
      {},
      el(
        'tr',
        {},
        el('th', { textContent: '' }),
        el('th', { textContent: 'Nuovi' }),
        el('th', { textContent: 'Aggiornati' }),
        el('th', { textContent: 'Uguali' }),
      ),
      ...(Object.keys(NOMI) as (keyof typeof NOMI)[]).map((chiave) => {
        const c = anteprima.elenchi[chiave];
        return el(
          'tr',
          {},
          el('th', { textContent: NOMI[chiave] }),
          el('td', { textContent: String(c.nuovi) }),
          el('td', { textContent: String(c.aggiornati) }),
          el('td', { textContent: String(c.invariati) }),
        );
      }),
    );
  }

  async function esegui(file: File, letto: Letto, modo: ModoRipristino): Promise<void> {
    const stato = el('p', { textContent: 'Ripristino in corso…', ariaLive: 'polite' });
    zonaRipristino.replaceChildren(stato);
    try {
      await ripristina(db, file, letto, modo, (fatte, totale) => {
        if (totale) stato.textContent = `Foto ${fatte} di ${totale}…`;
      });
    } catch (e) {
      return errore(
        `${messaggioErrore(e)} Piante, diario e misure del telefono sono rimasti come prima.`,
      );
    }
    zonaRipristino.replaceChildren(
      el('p', { textContent: 'Ripristino completato.' }),
      el('a', {
        href: '#/piante',
        className: 'pulsante',
        icona: 'foglia',
        textContent: 'Vai alle piante',
      }),
    );
    void mostraUltimo();
  }

  const riepilogoFile = (file: File, { dati }: Letto) =>
    el('p', {
      textContent: `${file.name}, creato il ${formattaData(dati.generatoIl.slice(0, 10))}.`,
    });

  const scelte = (file: File, letto: Letto, modo: ModoRipristino) =>
    el(
      'div',
      { className: 'azioni' },
      ...(['unisci', 'sostituisci'] as const).map((m) =>
        el('button', {
          type: 'button',
          className: m === modo ? '' : 'secondario',
          icona: m === 'unisci' ? 'piu' : 'sostituisci',
          textContent: m === 'unisci' ? 'Unisci' : 'Sostituisci',
          ariaPressed: String(m === modo),
          onclick: () => void sceltaModo(file, letto, m),
        }),
      ),
    );

  async function sceltaModo(
    file: File,
    letto: Letto,
    modo: ModoRipristino,
  ): Promise<void> {
    const anteprima = await anteprimaRipristino(db, letto, modo);
    const { daCancellare } = anteprima;
    const conferma = async () => {
      if (modo === 'sostituisci') {
        const perde = daCancellare
          ? `Sul telefono ci sono ${daCancellare.piante} piante e ${daCancellare.foto} foto che verranno cancellate. `
          : '';
        const si = await chiedi(
          'Sostituire tutto?',
          `${perde}Dopo non si torna indietro: il telefono avrà solo ciò che c’è nel backup.`,
          [{ valore: 'si', testo: 'Sostituisci', icona: 'sostituisci', pericolo: true }],
        );
        if (!si) return;
      }
      await esegui(file, letto, modo);
    };
    zonaRipristino.replaceChildren(
      riepilogoFile(file, letto),
      scelte(file, letto, modo),
      tabella(anteprima),
      ...(anteprima.senzaFile
        ? [
            el('p', {
              className: 'avviso',
              textContent: `${anteprima.senzaFile} foto sono elencate nel backup ma i file mancano: non verranno ripristinate.`,
            }),
          ]
        : []),
      ...(modo === 'unisci'
        ? [
            el('p', {
              className: 'tenue',
              textContent:
                'Vince il record modificato più di recente. Quello che hai cancellato dopo il backup torna.',
            }),
          ]
        : []),
      el('button', {
        type: 'button',
        className: modo === 'sostituisci' ? 'pericolo' : '',
        icona: modo === 'unisci' ? 'piu' : 'sostituisci',
        textContent: modo === 'unisci' ? 'Unisci al telefono' : 'Sostituisci tutto',
        onclick: () => void conferma(),
      }),
    );
  }

  // Nessun filtro `accept`: su iPhone un filtro troppo stretto rende i file non selezionabili.
  const scelta = el('input', { type: 'file' });
  scelta.onchange = () => {
    const file = scelta.files?.[0];
    if (!file) return;
    zonaRipristino.replaceChildren(el('p', { textContent: 'Leggo il backup…' }));
    leggiBackup(file)
      .then((esito) => {
        if (!esito.ok) return errore(esito.errori.join(' '));
        return sceltaModo(file, esito.backup, 'unisci');
      })
      .catch((e: unknown) => errore(messaggioErrore(e)));
  };

  // ----- Calendario -----
  const zonaCalendario = el('div');
  void Promise.all([db.getAll('attivita'), db.getAll('piante')])
    .then(([attivita, piante]) => {
      const oggi = dataLocale();
      const { testo, eventi } = creaCalendario(attivita, piante, oggi);
      if (!eventi) {
        zonaCalendario.replaceChildren(
          el('p', {
            className: 'tenue',
            textContent: 'Per ora non ci sono attività aperte.',
          }),
        );
        return;
      }
      const file = new File([testo], nomeCalendario(oggi), { type: 'text/calendar' });
      zonaCalendario.replaceChildren(
        el('p', {
          className: 'tenue',
          textContent: `Nel file: ${eventi} attività. Il calendario non si aggiorna da solo: se cambi le attività, esporta di nuovo. Quelle fatte o saltate restano nel calendario finché non le cancelli.`,
        }),
        ...consegna(file, 'Calendario'),
      );
    })
    .catch((e: unknown) =>
      zonaCalendario.replaceChildren(
        el('p', { className: 'avviso', role: 'alert', textContent: messaggioErrore(e) }),
      ),
    );

  return el(
    'section',
    { className: 'compiti' },
    testata('#/impostazioni', 'Impostazioni'),
    el('h1', { textContent: 'Esporta' }),
    sezioneReport(db),
    el('h2', { icona: 'calendario', textContent: 'Calendario' }),
    el('p', {
      textContent:
        'Le attività aperte come eventi, con un avviso alle 9 del giorno in cui si apre la finestra e uno 7 giorni prima che si chiuda. Conviene importarle in un calendario a parte, per esempio «Bonsai».',
    }),
    zonaCalendario,
    el('h2', { icona: 'backup', textContent: 'Backup' }),
    el('p', {
      textContent:
        'Un unico file con tutti i dati e tutte le foto originali. È l’unica copia di sicurezza: le foto restano solo su questo telefono.',
    }),
    ultimo,
    riepilogo,
    prepara,
    zonaBackup,
    el('h2', { icona: 'ripristina', textContent: 'Ripristina' }),
    el('p', {
      textContent: 'Scegli un file di backup: prima di scrivere vedrai cosa contiene.',
    }),
    ...sceltaFile(scelta, 'Scegli il backup'),
    zonaRipristino,
  );
}
