// Scatto con la foto di riferimento in sovrapposizione (§10), con ripiego su iPhone.
import { leggiFoto, salvaFoto, type Database } from '../db/database';
import type { Foto } from '../db/tipi';
import { ridimensiona, type Immagine } from '../foto/immagini';
import { dataLocale } from '../foto/linea';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { etichettato, LATI, menu, TIPI, urlTemporaneo } from '../ui/foto';
import { icona } from '../ui/icone';
import { testata } from '../ui/testata';

/** Sotto questo lato lungo la foto dal vivo è peggio di quella di sistema. */
const LATO_SUFFICIENTE = 1600;

export async function fotocamera(
  db: Database,
  piantaId: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  if (!pianta) {
    return el(
      'section',
      {},
      testata('#/piante', 'Piante'),
      el('h1', { textContent: 'Pianta non trovata' }),
    );
  }
  const riferimento = (await leggiFoto(db, piantaId)).find(
    (f) => f.id === pianta.fotoRiferimentoId,
  );

  const video = el('video', { playsInline: true, muted: true, autoplay: true });
  const terzi = el('div', { className: 'terzi' });
  const mirino = el('div', { className: 'mirino' }, video, terzi);
  const messaggio = el('p', { className: 'avviso', hidden: true, role: 'status' });
  const orientamento = el('p', {
    className: 'avviso',
    hidden: true,
    textContent:
      'La foto di riferimento ha l’altro orientamento: gira il telefono per combaciare.',
  });
  const miniatura = riferimento
    ? el('img', {
        src: urlTemporaneo(riferimento.miniatura, segnale),
        alt: 'Foto di riferimento',
        className: 'riferimento-piccolo',
        hidden: true,
      })
    : null;

  const opacita = el('input', { type: 'range', min: '0', max: '60', value: '35' });
  const guida = riferimento
    ? el('img', {
        src: urlTemporaneo(riferimento.blob, segnale),
        alt: '',
        className: 'riferimento',
      })
    : null;
  if (guida) {
    guida.style.opacity = '0.35';
    mirino.insertBefore(guida, terzi);
    opacita.oninput = () => (guida.style.opacity = String(Number(opacita.value) / 100));
  }
  const regolaGuida = etichettato('Trasparenza della guida', opacita);

  const tipo = menu(TIPI, 'controllo');
  const lato = menu(LATI, 'fronte', 'Nessun lato');
  const campi = el(
    'div',
    { className: 'coppia' },
    etichettato('Tipo', tipo),
    etichettato('Lato', lato),
  );

  const scatta = el(
    'button',
    { type: 'button', ariaLabel: 'Scatta', disabled: true },
    icona('fotocamera'),
  );
  const scatto = el('div', { className: 'scatto' }, scatta);

  const daFile = (conFotocamera: boolean) => {
    const scelta = el('input', {
      type: 'file',
      accept: 'image/*',
      className: 'file-nascosto',
      tabIndex: -1,
    });
    if (conFotocamera) scelta.setAttribute('capture', 'environment');
    scelta.onchange = () => {
      const file = scelta.files?.[0];
      scelta.value = '';
      if (file) void mostraAnteprima(file);
    };
    return scelta;
  };
  const daSistema = daFile(true);
  const daGalleria = daFile(false);
  const sistema = el('button', {
    type: 'button',
    className: 'secondario',
    icona: 'fotocamera',
    textContent: 'Fotocamera di iPhone',
    onclick: () => daSistema.click(),
  });
  const galleria = el('button', {
    type: 'button',
    className: 'secondario',
    icona: 'foto',
    textContent: 'Dalla galleria',
    onclick: () => daGalleria.click(),
  });
  const altri = el('p', { className: 'altri' }, sistema, galleria, daSistema, daGalleria);

  const anteprima = el('img', { className: 'anteprima', alt: 'Foto appena scattata' });
  const data = el('input', { type: 'date' });
  const nota = el('textarea', { rows: 2 });
  const salva = el('button', { type: 'button', icona: 'fatto', textContent: 'Salva' });
  const rifai = el('button', {
    type: 'button',
    className: 'secondario',
    icona: 'ripristina',
    textContent: 'Rifai',
  });
  const salvataggio = el(
    'div',
    {},
    etichettato('Data', data),
    etichettato('Nota', nota),
    salva,
    rifai,
  );

  let flusso: MediaStream | undefined;
  let scattata: Immagine | undefined;
  let soloSistema = false;

  const avvisa = (testo: string) => {
    messaggio.textContent = testo;
    messaggio.hidden = !testo;
  };
  const preferisciSistema = () => sistema.classList.remove('secondario');

  function mostraRipresa(ripresa: boolean): void {
    const dalVivo = ripresa && !soloSistema;
    mirino.hidden = scatto.hidden = !dalVivo;
    regolaGuida.hidden = !dalVivo || !guida;
    if (miniatura) miniatura.hidden = !ripresa || !soloSistema;
    altri.hidden = !ripresa;
    anteprima.hidden = salvataggio.hidden = ripresa;
    if (!ripresa) orientamento.hidden = true;
  }

  function spegni(): void {
    flusso?.getTracks().forEach((t) => t.stop());
    flusso = undefined;
    video.srcObject = null;
    scatta.disabled = true;
  }

  async function accendi(): Promise<void> {
    // Dopo un rifiuto non si richiede: iOS si nasconde a ogni foto di sistema.
    if (segnale.aborted || document.hidden || flusso || scattata || soloSistema) return;
    try {
      const nuovo = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 4032 },
          height: { ideal: 3024 },
        },
        audio: false,
      });
      // Nel frattempo si può aver cambiato schermata o scelto un file.
      if (segnale.aborted || document.hidden || flusso || scattata) {
        nuovo.getTracks().forEach((t) => t.stop());
        return;
      }
      flusso = nuovo;
      video.srcObject = nuovo;
      await video.play();
    } catch (errore) {
      if (segnale.aborted || scattata) return;
      spegni();
      soloSistema = true;
      mostraRipresa(true);
      preferisciSistema();
      const motivo = errore instanceof Error ? errore.name : String(errore);
      avvisa(
        `Fotocamera dal vivo non disponibile (${motivo}): usa quella di iPhone o la galleria.`,
      );
    }
  }

  const misura = () => {
    const { videoWidth: l, videoHeight: a } = video;
    if (!l || !a || scattata) return;
    scatta.disabled = false;
    mirino.style.setProperty('--proporzione', String(l / a));
    if (riferimento) {
      const orizzontale = riferimento.larghezza > riferimento.altezza;
      orientamento.hidden = orizzontale === l > a;
    }
    if (Math.max(l, a) < LATO_SUFFICIENTE) {
      avvisa(
        `La fotocamera dal vivo arriva solo a ${l}×${a}: per le foto di controllo usa quella di iPhone.`,
      );
      preferisciSistema();
    }
  };
  video.onloadedmetadata = misura;
  video.onresize = misura;

  async function mostraAnteprima(sorgente: Blob | HTMLVideoElement): Promise<void> {
    let immagine: Immagine;
    try {
      immagine = await ridimensiona(sorgente);
    } catch (errore) {
      return avvisa(`Non riesco a leggere questa immagine: ${String(errore)}`);
    }
    if (segnale.aborted) return;
    scattata = immagine;
    spegni();
    avvisa('');
    anteprima.src = urlTemporaneo(immagine.blob, segnale);
    data.value = dataLocale();
    mostraRipresa(false);
  }

  scatta.onclick = () => void mostraAnteprima(video);
  rifai.onclick = () => {
    scattata = undefined;
    avvisa('');
    mostraRipresa(true);
    void accendi();
  };
  salva.onclick = () => {
    if (!scattata) return;
    salva.disabled = true;
    salvaFoto(db, {
      ...scattata,
      piantaId,
      data: data.value || dataLocale(),
      tipo: tipo.value as Foto['tipo'],
      lato: (lato.value || undefined) as Foto['lato'],
      nota: nota.value.trim() || undefined,
    }).then(
      () => (location.hash = `#/piante/${piantaId}/foto`),
      (errore: unknown) => {
        salva.disabled = false;
        avvisa(messaggioSalvataggio(errore));
      },
    );
  };

  document.addEventListener(
    'visibilitychange',
    () => (document.hidden ? spegni() : void accendi()),
    { signal: segnale },
  );
  segnale.addEventListener('abort', spegni);
  mostraRipresa(true);
  void accendi();

  return el(
    'section',
    { className: 'fotocamera' },
    testata(`#/piante/${piantaId}`, pianta.nome),
    mirino,
    anteprima,
    messaggio,
    orientamento,
    ...(miniatura ? [miniatura] : []),
    regolaGuida,
    campi,
    scatto,
    altri,
    salvataggio,
  );
}
