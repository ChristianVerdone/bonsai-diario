// Consegna di un file già pronto: condivisione di sistema oppure download (§6, §7).
// Su iPhone devono partire direttamente dal tocco: il file si prepara prima.
import { el } from './dom';
import type { Icona } from './icone';

export const megabyte = (byte: number) =>
  `${(byte / 1_000_000).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;

/** I pulsanti e la riga dell'esito. `fatto` si chiama solo se il file è partito. */
export function consegna(
  file: File,
  cosa: 'Backup' | 'Report' | 'Calendario',
  fatto: () => unknown = () => {},
): HTMLElement[] {
  const puoCondividere = !!navigator.canShare?.({ files: [file] });
  const esito = el('p', { ariaLive: 'polite' });
  const condividi = el('button', {
    type: 'button',
    icona: 'esporta',
    textContent: 'Condividi o salva in File',
    onclick: () => {
      navigator.share({ files: [file], title: file.name }).then(
        () => {
          esito.textContent = `${cosa} salvato.`;
          return fatto();
        },
        (errore: unknown) => {
          if (!(errore instanceof DOMException && errore.name === 'AbortError')) {
            esito.textContent = `Condivisione non riuscita: ${String(errore)}`;
          }
        },
      );
    },
  });
  const scarica = el('button', {
    type: 'button',
    className: puoCondividere ? 'secondario' : '',
    icona: 'importa',
    textContent: 'Scarica',
    onclick: () => {
      const indirizzo = URL.createObjectURL(file);
      el('a', { href: indirizzo, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(indirizzo), 60_000);
      esito.textContent = `${cosa} scaricato.`;
      void fatto();
    },
  });
  return [...(puoCondividere ? [condividi] : []), scarica, esito];
}

/** Il pulsante di sistema per i file non accetta icone: lo apre uno nostro. */
export function sceltaFile(
  campo: HTMLInputElement,
  testo: string,
  icona: Icona = 'file',
): HTMLElement[] {
  campo.className = 'file-nascosto';
  campo.tabIndex = -1;
  return [
    el('button', {
      type: 'button',
      className: 'secondario',
      icona,
      textContent: testo,
      onclick: () => campo.click(),
    }),
    campo,
  ];
}
