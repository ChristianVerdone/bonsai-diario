// Pezzi comuni ai moduli di intervento, misura e attività.
import { chiedi } from './conferma';
import { el } from './dom';
import { messaggioSalvataggio } from './errori';
import { testata } from './testata';

export function nonTrovato(cosa: string): HTMLElement {
  return el(
    'section',
    {},
    testata('#/piante', 'Piante'),
    el('h1', { textContent: cosa }),
  );
}

/** Cambia schermata togliendo il modulo dalla cronologia: indietro non lo riapre. */
export const vai = (hash: string) => location.replace(hash);

type Modulo = {
  indietro: [href: string, testo: string];
  titolo: string;
  campi: Node[];
  salva: () => Promise<void>;
  /** Con `elimina` compare il pulsante, che chiede conferma. */
  elimina?: { domanda: string; testo: string; esegui: () => Promise<void> };
};

export function modulo({ indietro, titolo, campi, salva, elimina }: Modulo) {
  const errore = el('p', { className: 'avviso', hidden: true, role: 'alert' });
  const invia = el('button', { type: 'submit', icona: 'fatto', textContent: 'Salva' });
  const mostra = (testo: string) => {
    errore.textContent = testo;
    errore.hidden = !testo;
    if (testo) errore.scrollIntoView({ block: 'center' });
  };

  const eliminazione = elimina
    ? el('button', {
        type: 'button',
        className: 'secondario pericolo',
        icona: 'elimina',
        textContent: 'Elimina',
        onclick: async () => {
          const scelta = await chiedi(elimina.domanda, elimina.testo, [
            { valore: 'si', testo: 'Elimina', icona: 'elimina', pericolo: true },
          ]);
          if (scelta)
            await elimina.esegui().catch((e) => mostra(messaggioSalvataggio(e)));
        },
      })
    : null;

  const form = el(
    'form',
    {
      onsubmit: (evento: Event) => {
        evento.preventDefault();
        // Un secondo tocco mentre salva creerebbe un doppione.
        if (invia.disabled) return;
        invia.disabled = true;
        mostra('');
        salva().catch((e: unknown) => {
          invia.disabled = false;
          mostra(e instanceof ErroreModulo ? e.message : messaggioSalvataggio(e));
        });
      },
    },
    ...campi,
    errore,
    invia,
    el('a', {
      href: indietro[0],
      className: 'link',
      icona: 'chiudi',
      textContent: 'Annulla',
    }),
    ...(eliminazione ? [el('p', {}, eliminazione)] : []),
  );

  const nodo = el(
    'section',
    {},
    testata(...indietro),
    el('h1', { textContent: titolo }),
    form,
  );
  return { nodo, invia };
}

/** Un dato mancante o sbagliato: il messaggio si mostra così com'è. */
export class ErroreModulo extends Error {}
