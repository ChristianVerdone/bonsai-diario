// Impostazioni: mesi di controllo, regole comuni, numero sull'icona e archiviazione (§5).
import { aggiornaImpostazioni, leggiImpostazioni, type Database } from '../db/database';
import { aggiornaBadge, badgeDisponibile } from '../ui/badge';
import { megabyte } from '../ui/consegna';
import { el } from '../ui/dom';
import { etichettato } from '../ui/foto';
import { modulo, vai } from '../ui/modulo';

const MESE = new Intl.DateTimeFormat('it-IT', { month: 'long', timeZone: 'UTC' });

function sezioneBadge(db: Database): HTMLElement[] {
  const stato = el('p', { className: 'tenue', ariaLive: 'polite' });
  const attiva = el('button', {
    type: 'button',
    className: 'secondario',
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
  return [el('h2', { textContent: 'Numero sull’icona' }), stato, attiva];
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
  const mesi = Array.from({ length: 12 }, (_, i) =>
    el('input', {
      type: 'checkbox',
      value: String(i + 1),
      checked: mesiControllo.includes(i + 1),
    }),
  );
  const regole = el('textarea', { rows: 5, value: regoleComuni.join('\n') });

  const { nodo } = modulo({
    indietro: ['#/', 'Oggi'],
    titolo: 'Impostazioni',
    campi: [
      el(
        'fieldset',
        {},
        el('legend', { textContent: 'Mesi delle foto di controllo' }),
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
      etichettato('Regole comuni (una per riga)', regole),
      el('p', {
        className: 'tenue',
        textContent:
          'Finiscono nel report: Claude ne tiene conto quando propone il piano.',
      }),
    ],
    salva: async () => {
      await aggiornaImpostazioni(db, {
        mesiControllo: mesi.filter((m) => m.checked).map((m) => Number(m.value)),
        regoleComuni: regole.value
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
      });
      vai('#/');
    },
  });

  nodo.append(
    ...sezioneBadge(db),
    el('h2', { textContent: 'Archiviazione' }),
    el('p', { className: 'tenue', textContent: archiviazione }),
    el(
      'p',
      {},
      el('a', { href: '#/prove', className: 'link', textContent: 'Prove sul telefono' }),
    ),
    el('p', { className: 'versione', textContent: `Versione ${__VERSIONE__}` }),
  );
  return nodo;
}
