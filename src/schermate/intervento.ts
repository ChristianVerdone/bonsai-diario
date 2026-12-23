// Modulo di una voce di diario: nuova, da un'attività fatta, o da correggere (§5).
import type { Database } from '../db/database';
import {
  eliminaIntervento,
  salvaIntervento,
  type DatiIntervento,
  type NuovaFoto,
} from '../db/diario';
import type { Attivita, Foto, Intervento, Pianta, TipoIntervento } from '../db/tipi';
import { ridimensiona } from '../foto/immagini';
import { dataLocale } from '../foto/linea';
import { el } from '../ui/dom';
import { etichettato, menu, TIPI, urlTemporaneo } from '../ui/foto';
import { icona } from '../ui/icone';
import { ErroreModulo, modulo, nonTrovato, vai } from '../ui/modulo';
import { TIPI_INTERVENTO } from '../ui/voci';
import { apriSezione } from './pianta';

export async function nuovoIntervento(
  db: Database,
  piantaId: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  if (!pianta) return nonTrovato('Pianta non trovata');
  return moduloIntervento(db, pianta, segnale, {});
}

export async function modificaIntervento(
  db: Database,
  id: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const intervento = await db.get('interventi', id);
  const pianta = intervento && (await db.get('piante', intervento.piantaId));
  if (!intervento || !pianta) return nonTrovato('Voce di diario non trovata');
  return moduloIntervento(db, pianta, segnale, { intervento });
}

/** "Fatta": il modulo arriva compilato e collega i due record. */
export async function completaAttivita(
  db: Database,
  attivitaId: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const attivita = await db.get('attivita', attivitaId);
  const pianta = attivita && (await db.get('piante', attivita.piantaId));
  if (!attivita || !pianta) return nonTrovato('Attività non trovata');
  // Tornando indietro su un'attività già fatta si corregge la voce, non se ne crea un'altra.
  const intervento = attivita.interventoId
    ? await db.get('interventi', attivita.interventoId)
    : undefined;
  return moduloIntervento(
    db,
    pianta,
    segnale,
    intervento ? { intervento } : { attivita },
  );
}

async function moduloIntervento(
  db: Database,
  pianta: Pianta,
  segnale: AbortSignal,
  { intervento, attivita }: { intervento?: Intervento; attivita?: Attivita },
): Promise<HTMLElement> {
  const id = intervento?.id ?? crypto.randomUUID();
  const tipo = menu(
    TIPI_INTERVENTO,
    intervento?.tipo ?? attivita?.tipo ?? 'osservazione',
  );
  const data = el('input', {
    type: 'date',
    required: true,
    value: intervento?.data ?? dataLocale(),
  });
  const descrizione = el('input', {
    required: true,
    value: intervento?.descrizione ?? attivita?.titolo ?? '',
  });
  const note = el('textarea', {
    rows: 4,
    value: intervento?.note ?? attivita?.dettagli ?? '',
  });

  const salvate = (
    await Promise.all((intervento?.fotoIds ?? []).map((f) => db.get('foto', f)))
  ).filter((f): f is Foto => !!f);

  const nuove = new Map<string, NuovaFoto>();
  const anteprime = el('ul', { className: 'allegati' });
  const stato = el('p', { className: 'tenue', role: 'status', hidden: true });
  let inCorso = 0;

  const immagine = (blob: Blob) =>
    el('img', { src: urlTemporaneo(blob, segnale), alt: 'Foto collegata' });
  anteprime.append(...salvate.map((f) => el('li', {}, immagine(f.miniatura))));

  function allega(nuova: NuovaFoto): void {
    nuove.set(nuova.id, nuova);
    const quando = menu(TIPI, nuova.tipo);
    quando.ariaLabel = 'Tipo di foto';
    quando.onchange = () => (nuova.tipo = quando.value as Foto['tipo']);
    const voce = el(
      'li',
      {},
      immagine(nuova.immagine.miniatura),
      quando,
      el('button', {
        type: 'button',
        className: 'secondario',
        icona: 'chiudi',
        textContent: 'Togli',
        onclick: () => {
          nuove.delete(nuova.id);
          voce.remove();
        },
      }),
    );
    anteprime.append(voce);
  }

  const { nodo, invia } = modulo({
    indietro: [`#/piante/${pianta.id}`, pianta.nome],
    titolo: intervento ? 'Diario' : attivita ? 'Attività fatta' : 'Nuovo intervento',
    campi: [
      etichettato('Tipo', tipo),
      etichettato('Data', data),
      etichettato('Che cosa hai fatto', descrizione),
      etichettato('Note', note),
      el('h2', { icona: 'foto', textContent: 'Foto' }),
      anteprime,
      stato,
    ],
    salva: async () => {
      if (!descrizione.value.trim()) throw new ErroreModulo('Scrivi che cosa hai fatto.');
      const dati: DatiIntervento = {
        id,
        piantaId: pianta.id,
        data: data.value || dataLocale(),
        tipo: tipo.value as TipoIntervento,
        descrizione: descrizione.value.trim(),
        note: note.value.trim() || undefined,
        attivitaId: intervento?.attivitaId ?? attivita?.id,
      };
      await salvaIntervento(db, dati, [...nuove.values()]);
      apriSezione('diario');
      vai(`#/piante/${pianta.id}`);
    },
    elimina: intervento && {
      domanda: 'Eliminare la voce di diario?',
      testo:
        'Le foto restano tra quelle della pianta. Se la voce viene da un’attività, l’attività torna da fare.',
      esegui: async () => {
        await eliminaIntervento(db, intervento.id);
        apriSezione('diario');
        vai(`#/piante/${pianta.id}`);
      },
    },
  });

  /** Una alla volta: sul telefono più foto grandi insieme esauriscono la memoria. */
  async function prepara(file: File[]): Promise<void> {
    inCorso++;
    invia.disabled = true;
    stato.hidden = false;
    stato.textContent = 'Preparo le foto…';
    let errore = '';
    for (const f of file) {
      try {
        const pronta = await ridimensiona(f);
        if (segnale.aborted) return;
        allega({ id: crypto.randomUUID(), tipo: 'dopo', immagine: pronta });
      } catch (e) {
        errore = `Non riesco a leggere un’immagine: ${String(e)}`;
      }
    }
    inCorso--;
    invia.disabled = inCorso > 0;
    stato.textContent = errore;
    stato.hidden = !errore;
  }

  const scelta = (etichettaPulsante: string, conFotocamera: boolean) => {
    const campo = el('input', {
      type: 'file',
      accept: 'image/*',
      multiple: !conFotocamera,
      className: 'file-nascosto',
      tabIndex: -1,
    });
    if (conFotocamera) campo.setAttribute('capture', 'environment');
    campo.onchange = () => {
      const file = [...(campo.files ?? [])];
      campo.value = '';
      if (file.length) void prepara(file);
    };
    return [
      el(
        'button',
        { type: 'button', className: 'secondario', onclick: () => campo.click() },
        icona(conFotocamera ? 'fotocamera' : 'foto'),
        etichettaPulsante,
      ),
      campo,
    ];
  };
  anteprime.after(
    el('p', {}, ...scelta('Scatta', true), ...scelta('Dalla galleria', false)),
  );

  return nodo;
}
