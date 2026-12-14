// Scritture del diario: interventi, attività e misure, con i collegamenti tra loro.
import type { Immagine } from '../foto/immagini';
import { salvaFoto, type Database } from './database';
import type { Attivita, Base, Foto, Intervento, Misura } from './tipi';

type Dati<T> = Omit<T, keyof Base>;
export type DatiAttivita = Dati<Attivita>;
export type DatiMisura = Dati<Misura>;
/** L'id lo sceglie il modulo: riprovando dopo un errore non nascono doppioni. */
export type DatiIntervento = Omit<Dati<Intervento>, 'fotoIds'> & { id: string };
export type NuovaFoto = { id: string; tipo: Foto['tipo']; immagine: Immagine };

const adesso = () => new Date().toISOString();

export async function salvaAttivita(
  db: Database,
  dati: DatiAttivita,
  id: string = crypto.randomUUID(),
): Promise<Attivita> {
  const ora = adesso();
  const prima = await db.get('attivita', id);
  const attivita = { ...dati, id, creatoIl: prima?.creatoIl ?? ora, modificatoIl: ora };
  await db.put('attivita', attivita);
  return attivita;
}

export async function salvaMisura(
  db: Database,
  dati: DatiMisura,
  id: string = crypto.randomUUID(),
): Promise<Misura> {
  const ora = adesso();
  const prima = await db.get('misure', id);
  const misura = { ...dati, id, creatoIl: prima?.creatoIl ?? ora, modificatoIl: ora };
  await db.put('misure', misura);
  return misura;
}

/**
 * Crea o aggiorna una voce di diario, con le sue foto nuove. Se nasce da un'attività,
 * la segna come fatta.
 */
export async function salvaIntervento(
  db: Database,
  dati: DatiIntervento,
  nuoveFoto: NuovaFoto[],
): Promise<Intervento> {
  // Le foto prima: `salvaFoto` copia i byte e ha una sua transazione.
  for (const { id, tipo, immagine } of nuoveFoto) {
    await salvaFoto(
      db,
      {
        ...immagine,
        tipo,
        piantaId: dati.piantaId,
        data: dati.data,
        interventoId: dati.id,
      },
      id,
    );
  }

  const tx = db.transaction(['interventi', 'attivita'], 'readwrite');
  const prima = await tx.objectStore('interventi').get(dati.id);
  const ora = adesso();
  const attivitaId = dati.attivitaId ?? prima?.attivitaId;
  const intervento: Intervento = {
    ...dati,
    attivitaId,
    fotoIds: [...new Set([...(prima?.fotoIds ?? []), ...nuoveFoto.map((f) => f.id)])],
    creatoIl: prima?.creatoIl ?? ora,
    modificatoIl: ora,
  };
  await tx.objectStore('interventi').put(intervento);
  const attivita = attivitaId
    ? await tx.objectStore('attivita').get(attivitaId)
    : undefined;
  if (attivita && attivita.interventoId !== dati.id) {
    await tx.objectStore('attivita').put({
      ...attivita,
      stato: 'fatta',
      interventoId: dati.id,
      modificatoIl: ora,
    });
  }
  await tx.done;
  return intervento;
}

/** Le foto restano nella linea del tempo; l'attività collegata torna da fare. */
export async function eliminaIntervento(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['interventi', 'attivita'], 'readwrite');
  const intervento = await tx.objectStore('interventi').get(id);
  if (!intervento) return;
  await tx.objectStore('interventi').delete(id);
  const attivita = intervento.attivitaId
    ? await tx.objectStore('attivita').get(intervento.attivitaId)
    : undefined;
  if (attivita?.interventoId === id) {
    await tx.objectStore('attivita').put({
      ...attivita,
      stato: 'da-fare',
      interventoId: undefined,
      modificatoIl: adesso(),
    });
  }
  await tx.done;

  // Una foto rovinata non deve impedire di slegare le altre.
  await Promise.allSettled(
    intervento.fotoIds.map(async (fotoId) => {
      const foto = await db.get('foto', fotoId);
      if (foto) await salvaFoto(db, { ...foto, interventoId: undefined }, fotoId);
    }),
  );
}

export async function eliminaAttivita(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['interventi', 'attivita'], 'readwrite');
  const attivita = await tx.objectStore('attivita').get(id);
  await tx.objectStore('attivita').delete(id);
  const intervento = attivita?.interventoId
    ? await tx.objectStore('interventi').get(attivita.interventoId)
    : undefined;
  if (intervento) {
    await tx.objectStore('interventi').put({
      ...intervento,
      attivitaId: undefined,
      modificatoIl: adesso(),
    });
  }
  await tx.done;
}
