// Impostazioni: esporta e importa, mesi di controllo, regole, numero sull'icona (§5).
import { aggiornaImpostazioni, leggiImpostazioni, type Database } from '../db/database';
import type { Impostazioni } from '../db/tipi';
import { aggiornaBadge, badgeDisponibile } from '../ui/badge';
import { megabyte } from '../ui/consegna';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { icona, type Icona } from '../ui/icone';
import { riquadroIcona } from '../ui/lavori';

const MESE = new Intl.DateTimeFormat('it-IT', { month: 'long', timeZone: 'UTC' });

const rigaMenu = (href: string, disegno: Icona, nome: string, cosa: string) =>
  el(
    'a',
    { href, className: 'riga-menu' },
    riquadroIcona(disegno),
    el(
      'span',
      { className: 'voce' },
      el('strong', { textContent: nome }),
      el('span', { className: 'tenue', textContent: cosa }),
    ),
    icona('avanti'),
  );

function sezioneBadge(db: Database): HTMLElement[] {
  const stato = el('p', { className: 'tenue', ariaLive: 'polite' });
  const attiva = el('button', {
    type: 'button',
    className: 'secondario',
    icona: 'campana',
    textContent: 'Attiva il numero',
    onclick: () => {
      // Il permesso si può chiedere solo dal tocco.
      void Notification.requestPermission().then(async (permesso) => {
        mostra(permesso);
        await aggiornaBadge(db).catch(() => {});
      });
    },
  });
  function mostra(permesso: NotificationPermission): void {
    attiva.hidden = permesso !== 'default';
    stato.textContent =
      permesso === 'granted'
        ? 'Attivo: conta le attività con la finestra aperta e si aggiorna quando usi l’app.'
        : permesso === 'denied'
          ? 'Le notifiche sono bloccate: consentile dalle Impostazioni del telefono, alla voce Notifiche.'
          : 'Mostra quante attività hanno la finestra aperta. Il telefono chiederà il permesso per le notifiche.';
  }
  if (badgeDisponibile() && 'Notification' in window) mostra(Notification.permission);
  else {
    attiva.hidden = true;
    stato.textContent = 'Funziona solo nell’app installata, se il telefono lo permette.';
  }
  return [
    el('h2', { icona: 'campana', textContent: 'Numero sull’icona' }),
    stato,
    attiva,
  ];
}

async function testoArchiviazione(): Promise<string> {
  const persistente = await navigator.storage?.persisted?.().catch(() => undefined);
  const stima = await navigator.storage?.estimate?.().catch(() => undefined);
  return [
    persistente === undefined
      ? undefined
      : persistente
        ? 'Il telefono ha promesso di non cancellare i dati.'
        : 'Il telefono non ha promesso di conservare i dati: fai il backup con regolarità.',
    stima?.usage !== undefined ? `Spazio usato: ${megabyte(stima.usage)}.` : undefined,
  ]
    .filter(Boolean)
    .join(' ');
}

export async function impostazioni(db: Database): Promise<HTMLElement> {
  const [{ mesiControllo, regoleComuni }, archiviazione] = await Promise.all([
    leggiImpostazioni(db),
    testoArchiviazione(),
  ]);

  // Ogni modifica si salva da sola: qui non c'è un pulsante Salva da dimenticare.
  const esito = el('p', { className: 'avviso', hidden: true, role: 'alert' });
  const salva = (parziale: Partial<Impostazioni>) =>
    void aggiornaImpostazioni(db, parziale).then(
      () => (esito.hidden = true),
      (errore: unknown) => {
        esito.textContent = messaggioSalvataggio(errore);
        esito.hidden = false;
      },
    );

  const mesi = Array.from({ length: 12 }, (_, i) =>
    el('input', {
      type: 'checkbox',
      value: String(i + 1),
      checked: mesiControllo.includes(i + 1),
      onchange: () =>
        salva({
          mesiControllo: mesi.filter((m) => m.checked).map((m) => Number(m.value)),
        }),
    }),
  );
  const regole = el('textarea', {
    rows: 5,
    ariaLabel: 'Regole comuni, una per riga',
    value: regoleComuni.join('\n'),
    oninput: () =>
      salva({
        regoleComuni: regole.value
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
      }),
  });

  return el(
    'section',
    {},
    el('h1', { textContent: 'Impostazioni' }),
    el(
      'div',
      { className: 'sezioni' },
      rigaMenu('#/esporta', 'esporta', 'Esporta', 'Report, calendario e backup'),
      rigaMenu('#/importa', 'importa', 'Importa', 'Il piano di Claude'),
    ),
    esito,
    el('h2', { icona: 'fotocamera', textContent: 'Foto di controllo' }),
    el(
      'fieldset',
      {},
      el('legend', { className: 'tenue', textContent: 'In quali mesi farle' }),
      el(
        'div',
        { className: 'coppia' },
        ...mesi.map((casella, i) =>
          el(
            'label',
            { className: 'spunta' },
            casella,
            MESE.format(new Date(Date.UTC(2000, i, 1))),
          ),
        ),
      ),
    ),
    el('h2', { icona: 'regole', textContent: 'Regole comuni' }),
    el('p', {
      className: 'tenue',
      textContent: 'Una per riga. Claude le trova nel report e ne tiene conto nel piano.',
    }),
    regole,
    ...sezioneBadge(db),
    el('h2', { icona: 'archivio', textContent: 'Archiviazione' }),
    el('p', { className: 'tenue', textContent: archiviazione }),
    el(
      'p',
      {},
      el('a', {
        href: '#/prove',
        className: 'link',
        icona: 'telefono',
        textContent: 'Prove sul telefono',
      }),
    ),
    el('p', { className: 'versione', textContent: `Versione ${__VERSIONE__}` }),
  );
}
