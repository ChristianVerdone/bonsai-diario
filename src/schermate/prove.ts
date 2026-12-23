import { creaZipDiProva } from '../export/zip-prova';
import { eInstallata } from '../ui/dispositivo';
import { sceltaFile } from '../ui/consegna';
import { el } from '../ui/dom';
import type { Icona } from '../ui/icone';
import { testata } from '../ui/testata';

// Schermata temporanea della Fase 0: verifica sul telefono i punti [DA VERIFICARE].

const esiti = new Map<string, string>();
let riquadroEsiti: HTMLTextAreaElement | undefined;

function annota(chiave: string, valore: unknown): void {
  esiti.set(chiave, String(valore));
  if (riquadroEsiti) {
    riquadroEsiti.value = [...esiti].map(([k, v]) => `${k}: ${v}`).join('\n');
  }
}

function messaggio(errore: unknown): string {
  return errore instanceof Error ? `${errore.name}: ${errore.message}` : String(errore);
}

function pulsante(icona: Icona, testo: string, azione: () => unknown): HTMLButtonElement {
  const errore = (e: unknown) => annota(`Errore (${testo})`, messaggio(e));
  return el('button', {
    type: 'button',
    icona,
    textContent: testo,
    onclick: () => {
      // L'azione parte subito: iOS concede condivisione e permessi solo dentro il tocco.
      try {
        Promise.resolve(azione()).catch(errore);
      } catch (e) {
        errore(e);
      }
    },
  });
}

async function disegnaFoto(
  lettera: string,
  disegno: (c: CanvasRenderingContext2D) => void,
): Promise<{ tela: HTMLCanvasElement; blob: Blob }> {
  const tela = el('canvas', { width: 800, height: 600, className: 'anteprima' });
  const c = tela.getContext('2d');
  if (!c) throw new Error('Canvas non disponibile');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 800, 600);
  disegno(c);
  c.fillStyle = '#000000';
  c.textAlign = 'left';
  c.font = 'bold 60px system-ui';
  c.fillText(`FOTO ${lettera}`, 40, 80);
  const blob = await new Promise<Blob>((risolvi, rifiuta) =>
    tela.toBlob(
      (b) => (b ? risolvi(b) : rifiuta(new Error('JPEG non creato'))),
      'image/jpeg',
      0.85,
    ),
  );
  return { tela, blob };
}

async function preparaZip(): Promise<{ file: File; anteprime: HTMLCanvasElement[] }> {
  const a = await disegnaFoto('A', (c) => {
    c.fillStyle = '#c62828';
    c.beginPath();
    c.moveTo(400, 130);
    c.lineTo(620, 500);
    c.lineTo(180, 500);
    c.fill();
  });
  const b = await disegnaFoto('B', (c) => {
    c.fillStyle = '#1565c0';
    c.beginPath();
    c.arc(400, 340, 200, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 240px system-ui';
    c.textAlign = 'center';
    c.fillText('7', 400, 425);
  });
  const zip = creaZipDiProva(
    new Uint8Array(await a.blob.arrayBuffer()),
    new Uint8Array(await b.blob.arrayBuffer()),
  );
  const file = new File([zip], 'bonsai-prova.zip', { type: 'application/zip' });
  return { file, anteprime: [a.tela, b.tela] };
}

function scarica(file: File): void {
  const url = URL.createObjectURL(file);
  el('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  annota('Download ZIP', 'avviato (controlla che il file sia in File)');
}

async function provaMemoria(): Promise<void> {
  if (!navigator.storage?.persist) return annota('Archiviazione', 'API non disponibile');
  annota('Persistente prima', await navigator.storage.persisted());
  annota('Richiesta persist()', await navigator.storage.persist());
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  annota(
    'Spazio',
    `${(usage / 1e6).toFixed(1)} MB usati su ${(quota / 1e6).toFixed(0)} MB`,
  );
}

async function provaBadge(): Promise<void> {
  if (!('setAppBadge' in navigator)) return annota('Badge', 'non supportato');
  if ('Notification' in window) {
    annota('Permesso notifiche', await Notification.requestPermission());
  }
  await navigator.setAppBadge(3);
  annota('Badge', 'impostato a 3: controlla l’icona sulla schermata Home');
}

function provaFotocamera(video: HTMLVideoElement): Promise<void> {
  return navigator.mediaDevices
    .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    .then(async (flusso) => {
      video.srcObject = flusso;
      video.hidden = false;
      await video.play();
      annota('Fotocamera dal vivo', `${video.videoWidth}×${video.videoHeight}`);
      // Si spegne da sola: non resta accesa se si cambia schermata.
      setTimeout(() => {
        flusso.getTracks().forEach((t) => t.stop());
        video.hidden = true;
      }, 8000);
    });
}

async function provaOrientamento(file: File, tela: HTMLCanvasElement): Promise<void> {
  const immagine = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scala = 320 / Math.max(immagine.width, immagine.height);
  tela.width = Math.round(immagine.width * scala);
  tela.height = Math.round(immagine.height * scala);
  tela.getContext('2d')?.drawImage(immagine, 0, 0, tela.width, tela.height);
  tela.hidden = false;
  annota(
    'Foto scattata',
    `${immagine.width}×${immagine.height} (${immagine.height > immagine.width ? 'verticale' : 'orizzontale'})`,
  );
  immagine.close();
}

export function prove(): HTMLElement {
  riquadroEsiti = el('textarea', { readOnly: true, rows: 14, ariaLabel: 'Esiti' });
  esiti.clear();
  annota('Versione', __VERSIONE__);
  annota('Installata', eInstallata() ? 'sì' : 'no');
  annota('Sistema', navigator.userAgent);

  const video = el('video', { playsInline: true, muted: true, hidden: true });
  const tela = el('canvas', { hidden: true, className: 'anteprima' });
  const scelta = el('input', {
    type: 'file',
    accept: 'image/*',
  });
  scelta.setAttribute('capture', 'environment');
  scelta.onchange = () => {
    const file = scelta.files?.[0];
    if (file) {
      provaOrientamento(file, tela).catch((e: unknown) =>
        annota('Errore foto', messaggio(e)),
      );
    }
  };

  // Lo ZIP è preparato prima del tocco: iOS apre la condivisione solo dentro un gesto.
  const zona = el('div', {}, el('p', { textContent: 'Preparazione dello ZIP…' }));
  preparaZip()
    .then(({ file, anteprime }) => {
      const condivisibile = navigator.canShare?.({ files: [file] }) ?? false;
      annota('canShare ZIP', condivisibile ? 'sì' : 'no');
      zona.replaceChildren(
        ...anteprime,
        pulsante('esporta', 'Condividi ZIP', async () => {
          await navigator.share({ files: [file] });
          annota('Condivisione ZIP', 'completata');
        }),
        pulsante('importa', 'Scarica ZIP', () => scarica(file)),
      );
    })
    .catch((e: unknown) => annota('Errore ZIP', messaggio(e)));

  return el(
    'section',
    { className: 'prove' },
    testata('#/impostazioni', 'Impostazioni'),
    el('h1', { textContent: 'Prove sul telefono' }),
    el('h2', { icona: 'report', textContent: '1. ZIP per Claude' }),
    el('p', {
      textContent:
        'Condividi lo ZIP con l’app Claude e scrivi: “Leggi il file e segui le istruzioni”. La prova passa solo se descrive forme, colori e numero giusti.',
    }),
    zona,
    el('h2', { icona: 'archivio', textContent: '2. Archiviazione' }),
    pulsante('archivio', 'Controlla archiviazione', provaMemoria),
    el('h2', { icona: 'campana', textContent: '3. Badge sull’icona' }),
    pulsante('campana', 'Prova badge', provaBadge),
    pulsante('chiudi', 'Togli badge', () => navigator.clearAppBadge?.()),
    el('h2', { icona: 'fotocamera', textContent: '4. Fotocamera dal vivo' }),
    pulsante('fotocamera', 'Apri fotocamera', () => provaFotocamera(video)),
    video,
    el('h2', { icona: 'foto', textContent: '5. Orientamento delle foto' }),
    el('p', {
      textContent:
        'Scatta una foto tenendo il telefono in verticale: l’anteprima deve essere dritta.',
    }),
    ...sceltaFile(scelta, 'Scatta la foto di prova', 'fotocamera'),
    tela,
    el('h2', { icona: 'regole', textContent: 'Esiti' }),
    riquadroEsiti,
    pulsante('report', 'Copia esiti', () =>
      navigator.clipboard.writeText(riquadroEsiti!.value),
    ),
  );
}
