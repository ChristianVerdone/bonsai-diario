import { eInstallata, eIphone } from '../ui/dispositivo';
import { el } from '../ui/dom';
import { icona, type Icona } from '../ui/icone';

const TESTI: Record<'oggi' | 'esporta', { icona: Icona; titolo: string; testo: string }> =
  {
    oggi: {
      icona: 'calendario',
      titolo: 'Oggi',
      testo: 'Qui compariranno i lavori di stagione e le foto di controllo da fare.',
    },
    esporta: {
      icona: 'esporta',
      titolo: 'Esporta',
      testo: 'Qui potrai creare il report per Claude e il backup.',
    },
  };

export function segnaposto(quale: keyof typeof TESTI): HTMLElement {
  const { titolo, testo } = TESTI[quale];
  const riquadro = el(
    'div',
    { className: 'vuoto' },
    icona(TESTI[quale].icona),
    el('p', { textContent: testo }),
  );
  const sezione = el('section', {}, el('h1', { textContent: titolo }), riquadro);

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

  if (quale === 'esporta') {
    riquadro.append(
      el('a', { href: '#/importa', className: 'pulsante', textContent: 'Importa dati' }),
    );
  }

  if (quale === 'oggi') {
    riquadro.append(
      el('a', { href: '#/piante', className: 'pulsante', textContent: 'Le mie piante' }),
    );
    sezione.append(
      el(
        'p',
        {},
        el('a', {
          href: '#/prove',
          className: 'link',
          textContent: 'Prove sul telefono',
        }),
      ),
      el('p', { className: 'versione', textContent: `Versione ${__VERSIONE__}` }),
    );
  }

  return sezione;
}
