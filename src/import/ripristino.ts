// Ripristino da backup (§7): anteprima, unione per id o sostituzione, collegamenti riparati.
import { strFromU8 } from 'fflate';
import type { IDBPTransaction } from 'idb';
import type { Database, SchemaDb } from '../db/database';
import { IMPOSTAZIONI_INIZIALI, type FileDati, type FotoInFile } from '../db/tipi';
import { validaDati } from './dati';
import { byteVoce, elencaVoci, type VoceZip } from './zip';

export type Letto = {
  dati: FileDati;
  /** Le foto di cui lo ZIP ha sia l'originale sia la miniatura. */
  presenti: Set<string>;
  /** Dove stanno, nello ZIP, le immagini delle foto presenti. */
  immagini: Map<string, { foto: VoceZip; miniature: VoceZip }>;
};
export type EsitoLettura = { ok: true; backup: Letto } | { ok: false; errori: string[] };
export type ModoRipristino = 'unisci' | 'sostituisci';

const ELENCHI = ['piante', 'interventi', 'attivita', 'misure', 'foto'] as const;
type Elenco = (typeof ELENCHI)[number];
export type Conteggio = { nuovi: number; aggiornati: number; invariati: number };
export type Anteprima = {
  elenchi: Record<Elenco, Conteggio>;
  /** Foto elencate in dati.json ma senza immagini nello ZIP: non si ripristinano. */
  senzaFile: number;
  /** Solo con "sostituisci": cosa c'è ora sul telefono e andrà perso. */
  daCancellare?: Record<Elenco, number>;
};

const VOCE_FOTO = /^(foto|miniature)\/([\w-]+)\.jpg$/;

/** Legge dati.json e controlla quali foto sono presenti, senza leggere i byte delle foto. */
export async function leggiBackup(file: Blob): Promise<EsitoLettura> {
  let voci: VoceZip[];
  try {
    voci = await elencaVoci(file);
  } catch {
    return { ok: false, errori: ['Il file non è un backup di Bonsai Diario leggibile.'] };
  }
  const voceDati = voci.find((v) => v.nome === 'dati.json');
  if (!voceDati) {
    return {
      ok: false,
      errori: ['Il file non è un backup di Bonsai Diario (manca dati.json).'],
    };
  }

  let letto: unknown;
  try {
    letto = JSON.parse(strFromU8(await byteVoce(file, voceDati)));
  } catch {
    return { ok: false, errori: ['Il file dati.json del backup non è leggibile.'] };
  }
  if ((letto as { formato?: unknown } | null)?.formato === 'bonsai-report') {
    return {
      ok: false,
      errori: ['Questo è un report per Claude, non un backup: non si può ripristinare.'],
    };
  }
  const esito = validaDati(letto);
  if (!esito.ok) return esito;

  const perId = new Map<string, { foto?: VoceZip; miniature?: VoceZip }>();
  for (const voce of voci) {
    const corrisponde = VOCE_FOTO.exec(voce.nome);
    if (!corrisponde) continue;
    const id = corrisponde[2]!;
    perId.set(id, { ...perId.get(id), [corrisponde[1]!]: voce });
  }
  const immagini = new Map<string, { foto: VoceZip; miniature: VoceZip }>();
  for (const { id } of esito.dati.foto) {
    const trovate = perId.get(id);
    if (trovate?.foto && trovate.miniature) {
      immagini.set(id, { foto: trovate.foto, miniature: trovate.miniature });
    }
  }
  return {
    ok: true,
    backup: { dati: esito.dati, presenti: new Set(immagini.keys()), immagini },
  };
}

type Decisione = 'nuovo' | 'aggiornato' | 'invariato';
type Piano = {
  anteprima: Anteprima;
  azioni: Record<Elenco, Map<string, Decisione>>;
  /** Id di una pianta del file → id della pianta che sul telefono ha lo stesso nome breve. */
  rimappa: Map<string, string>;
  restaurabili: FotoInFile[];
  /** Le foto che il telefono aveva già prima del ripristino. */
  fotoLocali: Set<string>;
};

async function pianifica(
  db: Database,
  { dati, presenti }: Letto,
  modo: ModoRipristino,
): Promise<Piano> {
  const restaurabili = dati.foto.filter((f) => presenti.has(f.id));
  const locali = {} as Record<Elenco, Map<string, string>>;
  for (const nome of ['piante', 'interventi', 'attivita', 'misure'] as const) {
    locali[nome] = new Map((await db.getAll(nome)).map((r) => [r.id, r.modificatoIl]));
  }
  // Di una foto basta sapere id e data: i byte non servono.
  locali.foto = new Map();
  for (
    let c = await db.transaction('foto').store.openCursor();
    c;
    c = await c.continue()
  ) {
    locali.foto.set(c.value.id, c.value.modificatoIl);
  }

  const rimappa = new Map<string, string>();
  if (modo === 'unisci') {
    const perNome = new Map((await db.getAll('piante')).map((p) => [p.slug, p.id]));
    for (const p of dati.piante) {
      const presente = perNome.get(p.slug);
      if (!locali.piante.has(p.id) && presente) rimappa.set(p.id, presente);
    }
  }

  const elenchi = {} as Record<Elenco, Conteggio>;
  const azioni = {} as Record<Elenco, Map<string, Decisione>>;
  const inFile: Record<Elenco, { id: string; modificatoIl: string }[]> = {
    piante: dati.piante,
    interventi: dati.interventi,
    attivita: dati.attivita,
    misure: dati.misure,
    foto: restaurabili,
  };
  for (const nome of ELENCHI) {
    const conteggio: Conteggio = { nuovi: 0, aggiornati: 0, invariati: 0 };
    const decisioni = new Map<string, Decisione>();
    for (const record of inFile[nome]) {
      const id = nome === 'piante' ? (rimappa.get(record.id) ?? record.id) : record.id;
      const locale = modo === 'sostituisci' ? undefined : locali[nome].get(id);
      const decisione: Decisione =
        locale === undefined
          ? 'nuovo'
          : record.modificatoIl > locale
            ? 'aggiornato'
            : 'invariato';
      decisioni.set(record.id, decisione);
      conteggio[
        decisione === 'nuovo'
          ? 'nuovi'
          : decisione === 'aggiornato'
            ? 'aggiornati'
            : 'invariati'
      ]++;
    }
    elenchi[nome] = conteggio;
    azioni[nome] = decisioni;
  }

  const anteprima: Anteprima = {
    elenchi,
    senzaFile: dati.foto.length - restaurabili.length,
  };
  if (modo === 'sostituisci') {
    anteprima.daCancellare = Object.fromEntries(
      ELENCHI.map((nome) => [nome, locali[nome].size]),
    ) as Record<Elenco, number>;
  }
  return {
    anteprima,
    azioni,
    rimappa,
    restaurabili,
    fotoLocali: new Set(locali.foto.keys()),
  };
}

export async function anteprimaRipristino(
  db: Database,
  letto: Letto,
  modo: ModoRipristino,
): Promise<Anteprima> {
  return (await pianifica(db, letto, modo)).anteprima;
}

type Tx = IDBPTransaction<
  SchemaDb,
  ['piante', 'foto', 'interventi', 'attivita', 'misure', 'impostazioni'],
  'readwrite'
>;

/**
 * Toglie i riferimenti a cose che non ci sono più. Le foto non si toccano: riscrivere
 * un Blob letto dal database fa perdere i byte su WebKit.
 */
async function riparaCollegamenti(tx: Tx): Promise<void> {
  const foto = new Set(await tx.objectStore('foto').getAllKeys());
  const interventi = tx.objectStore('interventi');
  const attivita = tx.objectStore('attivita');
  const idInterventi = new Set(await interventi.getAllKeys());
  const idAttivita = new Set(await attivita.getAllKeys());

  for (const i of await interventi.getAll()) {
    const fotoIds = i.fotoIds.filter((id) => foto.has(id));
    const attivitaId =
      i.attivitaId && idAttivita.has(i.attivitaId) ? i.attivitaId : undefined;
    if (fotoIds.length !== i.fotoIds.length || attivitaId !== i.attivitaId) {
      await interventi.put({ ...i, fotoIds, attivitaId });
    }
  }
  for (const a of await attivita.getAll()) {
    if (a.interventoId && !idInterventi.has(a.interventoId)) {
      await attivita.put({ ...a, interventoId: undefined });
    }
  }
  const piante = tx.objectStore('piante');
  for (const p of await piante.getAll()) {
    if (p.fotoRiferimentoId && !foto.has(p.fotoRiferimentoId)) {
      await piante.put({ ...p, fotoRiferimentoId: undefined });
    }
  }
}

/**
 * Prima si scrivono le foto, una per volta (si possono ripetere senza danni); poi, in
 * un'unica transazione, tutto il resto. Se qualcosa fallisce, i dati del telefono restano
 * come erano e le foto aggiunte si tolgono.
 */
export async function ripristina(
  db: Database,
  file: Blob,
  letto: Letto,
  modo: ModoRipristino,
  avanzamento?: (fatte: number, totale: number) => void,
): Promise<Anteprima> {
  const { dati } = letto;
  const { anteprima, azioni, rimappa, restaurabili, fotoLocali } = await pianifica(
    db,
    letto,
    modo,
  );
  const piantaDi = (id: string) => rimappa.get(id) ?? id;
  const daScrivere = new Map(
    restaurabili
      .filter((f) => azioni.foto.get(f.id) !== 'invariato')
      .map((f) => [f.id, f]),
  );
  const aggiunte: string[] = [];

  try {
    await scriviFoto(
      db,
      file,
      letto,
      daScrivere,
      piantaDi,
      aggiunte,
      fotoLocali,
      avanzamento,
    );

    const tx = db.transaction(
      ['piante', 'foto', 'interventi', 'attivita', 'misure', 'impostazioni'],
      'readwrite',
    );
    try {
      if (modo === 'sostituisci') {
        for (const nome of [
          'piante',
          'interventi',
          'attivita',
          'misure',
          'impostazioni',
        ] as const) {
          await tx.objectStore(nome).clear();
        }
        const tengo = new Set(restaurabili.map((f) => f.id));
        const archivio = tx.objectStore('foto');
        for (const chiave of await archivio.getAllKeys()) {
          if (!tengo.has(chiave)) await archivio.delete(chiave);
        }
      }
      for (const p of dati.piante) {
        if (azioni.piante.get(p.id) !== 'invariato') {
          await tx.objectStore('piante').put({ ...p, id: piantaDi(p.id) });
        }
      }
      for (const nome of ['interventi', 'attivita', 'misure'] as const) {
        for (const record of dati[nome]) {
          if (azioni[nome].get(record.id) === 'invariato') continue;
          await tx
            .objectStore(nome)
            .put({ ...record, piantaId: piantaDi(record.piantaId) } as never);
        }
      }
      const impostazioni = tx.objectStore('impostazioni');
      if (modo === 'sostituisci' || !(await impostazioni.getKey('generali'))) {
        await impostazioni.put(dati.impostazioni ?? IMPOSTAZIONI_INIZIALI, 'generali');
      }
      await riparaCollegamenti(tx);
      await tx.done;
    } catch (errore) {
      // Un errore nostro lascerebbe la transazione a chiudersi da sola, con metà dei dati.
      try {
        tx.abort();
      } catch {
        // già chiusa
      }
      // L'abort fa fallire `done`: nessuno lo aspetta più, e non deve restare non gestito.
      tx.done.catch(() => {});
      throw errore;
    }
  } catch (errore) {
    await Promise.allSettled(aggiunte.map((id) => db.delete('foto', id)));
    throw errore;
  }
  return anteprima;
}

async function scriviFoto(
  db: Database,
  file: Blob,
  { immagini }: Letto,
  daScrivere: Map<string, FotoInFile>,
  piantaDi: (id: string) => string,
  aggiunte: string[],
  fotoLocali: Set<string>,
  avanzamento?: (fatte: number, totale: number) => void,
): Promise<void> {
  let fatte = 0;
  avanzamento?.(0, daScrivere.size);
  for (const [id, record] of daScrivere) {
    const voci = immagini.get(id)!;
    // I byte arrivano dallo ZIP, non dal database: sono una copia nuova.
    const blob = new Blob([await byteVoce(file, voci.foto)], { type: 'image/jpeg' });
    const miniatura = new Blob([await byteVoce(file, voci.miniature)], {
      type: 'image/jpeg',
    });
    // Si toglie, in caso di errore, solo ciò che prima non c'era.
    if (!fotoLocali.has(id)) aggiunte.push(id);
    await db.put('foto', {
      ...record,
      piantaId: piantaDi(record.piantaId),
      blob,
      miniatura,
    });
    avanzamento?.(++fatte, daScrivere.size);
  }
}
