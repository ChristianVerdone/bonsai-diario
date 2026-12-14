import { eInstallata, eIphone } from '../ui/dispositivo';
import { el } from '../ui/dom';

const TESTI = {
  oggi: {
    titolo: 'Oggi',
    testo: 'Qui compariranno i lavori di stagione e le foto di controllo da fare.',
  },
  piante: { titolo: 'Piante', testo: 'Qui comparirà l’elenco delle tue piante.' },
  esporta: {
    titolo: 'Esporta',
    testo: 'Qui potrai creare il report per Claude e il backup.',
  },
};

export function segnaposto(quale: keyof typeof TESTI): HTMLElement {
  const { titolo, testo } = TESTI[quale];
  const sezione = el(
    'section',
    {},
    el('h1', { textContent: titolo }),
    el('p', { textContent: testo }),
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

  if (quale === 'esporta') {
    sezione.append(
      el('a', { href: '#/importa', className: 'pulsante', textContent: 'Importa dati' }),
    );
  }

  if (quale === 'oggi') {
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
