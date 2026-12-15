// Ripristino da backup (§7): anteprima, unione per id o sostituzione, collegamenti riparati.
import { strFromU8, Unzip, UnzipInflate, type UnzipFile } from 'fflate';
import type { IDBPTransaction } from 'idb';
import type { Database, SchemaDb } from '../db/database';
import { IMPOSTAZIONI_INIZIALI, type FileDati, type FotoInFile } from '../db/tipi';
import { validaDati } from './dati';

export type Letto = {
  dati: FileDati;
  /** Le foto di cui lo ZIP ha sia l'originale sia la miniatura. */
  presenti: Set<string>;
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

/** Scorre lo ZIP a pezzi: in memoria resta una foto per volta, non l'intero file. */
async function scorri(
  file: Blob,
  aVoce: (voce: UnzipFile) => void,
  dopoPezzo?: () => Promise<void>,
): Promise<void> {
  const unzip = new Unzip();
  unzip.register(UnzipInflate);
  unzip.onfile = aVoce;
  const lettore = file.stream().getReader();
  for (;;) {
    const { done, value } = await lettore.read();
    unzip.push(done ? new Uint8Array(0) : value, done);
    await dopoPezzo?.();
    if (done) break;
  }
}

/** Legge dati.json e controlla quali foto sono presenti, senza tenere i byte delle foto. */
export async function leggiBackup(file: Blob): Promise<EsitoLettura> {
  const json: Uint8Array[] = [];
  const meta = new Map<string, Set<string>>();
  let guasto = false;
  let trovato = false;
  try {
    await scorri(file, (voce) => {
      const foto = VOCE_FOTO.exec(voce.name);
      if (voce.name !== 'dati.json' && !foto) return;
      trovato ||= voce.name === 'dati.json';
      voce.ondata = (errore, pezzo, fine) => {
        if (errore) guasto = true;
        else if (voce.name === 'dati.json') json.push(pezzo);
        else if (fine) {
          const id = foto![2]!;
          meta.set(id, (meta.get(id) ?? new Set()).add(foto![1]!));
        }
      };
      voce.start();
    });
  } catch {
    return { ok: false, errori: ['Il file non è un backup di Bonsai Diario leggibile.'] };
  }
  if (!trovato) {
    return {
      ok: false,
      errori: ['Il file non è un backup di Bonsai Diario (manca dati.json).'],
    };
  }
  if (guasto) return { ok: false, errori: ['Il backup è danneggiato.'] };

  let letto: unknown;
  try {
    letto = JSON.parse(strFromU8(concatena(json)));
  } catch {
    return { ok: false, errori: ['Il file dati.json del backup non è leggibile.'] };
  }
  const esito = validaDati(letto);
  if (!esito.ok) return esito;
  const presenti = new Set(
    esito.dati.foto
      .map((f) => f.id)
      .filter((id) => meta.get(id)?.has('foto') && meta.get(id)?.has('miniature')),
  );
  return { ok: true, backup: { dati: esito.dati, presenti } };
}

function concatena(pezzi: Uint8Array[]): Uint8Array {
  const tutto = new Uint8Array(pezzi.reduce((n, p) => n + p.length, 0));
  let da = 0;
  for (const pezzo of pezzi) {
    tutto.set(pezzo, da);
    da += pezzo.length;
  }
  return tutto;
}

type Decisione = 'nuovo' | 'aggiornato' | 'invariato';
type Piano = {
  anteprima: Anteprima;
  azioni: Record<Elenco, Map<string, Decisione>>;
  /** Id di una pianta del file → id della pianta che sul telefono ha lo stesso nome breve. */
  rimappa: Map<string, string>;
  restaurabili: FotoInFile[];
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
  return { anteprima, azioni, rimappa, restaurabili };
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
  const { anteprima, azioni, rimappa, restaurabili } = await pianifica(db, letto, modo);
  const piantaDi = (id: string) => rimappa.get(id) ?? id;
  const daScrivere = new Map(
    restaurabili
      .filter((f) => azioni.foto.get(f.id) !== 'invariato')
      .map((f) => [f.id, f]),
  );
  const aggiunte: string[] = [];

  try {
    await scriviFoto(db, file, daScrivere, piantaDi, aggiunte, azioni.foto, avanzamento);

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

type PezziFoto = { foto?: Blob; miniature?: Blob };

async function scriviFoto(
  db: Database,
  file: Blob,
  daScrivere: Map<string, FotoInFile>,
  piantaDi: (id: string) => string,
  aggiunte: string[],
  azioni: Map<string, Decisione>,
  avanzamento?: (fatte: number, totale: number) => void,
): Promise<void> {
  const pezzi = new Map<string, PezziFoto>();
  const pronte: string[] = [];
  let fatte = 0;
  avanzamento?.(0, daScrivere.size);

  await scorri(
    file,
    (voce) => {
      const corrisponde = VOCE_FOTO.exec(voce.name);
      const id = corrisponde?.[2];
      const serve = !!id && daScrivere.has(id);
      const parti: Uint8Array[] = [];
      voce.ondata = (errore, pezzo, fine) => {
        if (errore) throw errore;
        if (!serve) return;
        parti.push(pezzo);
        if (fine) {
          // Una copia dei byte: il Blob nasce dallo ZIP, non dal database.
          const attuale = pezzi.get(id) ?? {};
          attuale[corrisponde![1] as keyof PezziFoto] = new Blob(parti as BlobPart[], {
            type: 'image/jpeg',
          });
          pezzi.set(id, attuale);
          if (attuale.foto && attuale.miniature) pronte.push(id);
        }
      };
      voce.start();
    },
    async () => {
      while (pronte.length) {
        const id = pronte.shift()!;
        const { foto, miniature } = pezzi.get(id)!;
        pezzi.delete(id);
        const record = daScrivere.get(id)!;
        if (azioni.get(id) === 'nuovo') aggiunte.push(id);
        await db.put('foto', {
          ...record,
          piantaId: piantaDi(record.piantaId),
          blob: foto!,
          miniatura: miniature!,
        });
        avanzamento?.(++fatte, daScrivere.size);
      }
    },
  );
}
