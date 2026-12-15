// Backup completo (§7): un ZIP con dati.json per primo e le foto originali, una alla volta.
import { strToU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { leggiImpostazioni, type Database } from '../db/database';
import { VERSIONE_SCHEMA, type FileDati, type FotoInFile } from '../db/tipi';

export const percorsoFoto = (id: string) => `foto/${id}.jpg`;
export const percorsoMiniatura = (id: string) => `miniature/${id}.jpg`;
export const nomeBackup = (oggi: string) => `bonsai-backup-${oggi}.zip`;

export type Lettore = (blob: Blob) => Promise<ArrayBuffer>;
export type Saltata = { piantaNome: string; data: string };
export type EsitoBackup = { file: File; foto: number; saltate: Saltata[] };

/**
 * Le foto illegibili si saltano e si segnalano: un backup senza una foto vale più
 * di nessun backup. Il lettore si può sostituire nei test.
 */
export async function creaBackup(
  db: Database,
  oggi: string,
  leggi: Lettore = (blob) => blob.arrayBuffer(),
): Promise<EsitoBackup> {
  const [piante, interventi, attivita, misure, impostazioni] = await Promise.all([
    db.getAll('piante'),
    db.getAll('interventi'),
    db.getAll('attivita'),
    db.getAll('misure'),
    leggiImpostazioni(db),
  ]);
  const nomi = new Map(piante.map((p) => [p.id, p.nome]));

  // Prima si controlla cosa si legge, così dati.json può andare per primo e dire il vero.
  // I byte si buttano subito: in memoria non resta più di una foto per volta.
  const chiavi = await db.getAllKeys('foto');
  const foto: FotoInFile[] = [];
  const saltate: Saltata[] = [];
  for (const chiave of chiavi) {
    const intera = await db.get('foto', chiave);
    if (!intera) continue;
    try {
      await leggi(intera.blob);
      await leggi(intera.miniatura);
    } catch {
      saltate.push({ piantaNome: nomi.get(intera.piantaId) ?? '?', data: intera.data });
      continue;
    }
    const { blob: _blob, miniatura: _miniatura, ...record } = intera;
    void _blob;
    void _miniatura;
    foto.push(record);
  }

  const dati: FileDati = {
    formato: 'bonsai-dati',
    schemaVersione: VERSIONE_SCHEMA,
    generatoIl: new Date().toISOString(),
    piante,
    interventi,
    attivita,
    misure,
    foto,
    daRivedere: [],
    impostazioni: { ...impostazioni, ultimoBackup: oggi },
  };

  let errore: unknown;
  const parti: BlobPart[] = [];
  const zip = new Zip((e, pezzo) => {
    if (e) errore = e;
    else parti.push(pezzo as Uint8Array<ArrayBuffer>);
  });
  // Quello che è già nello ZIP passa in un unico Blob, che il browser può tenere su disco.
  const compatta = () => {
    const unico = new Blob(parti);
    parti.length = 0;
    parti.push(unico);
  };

  const json = new ZipDeflate('dati.json', { level: 6 });
  zip.add(json);
  json.push(strToU8(JSON.stringify(dati)), true);

  const aggiungi = async (nome: string, blob: Blob) => {
    const voce = new ZipPassThrough(nome);
    zip.add(voce);
    // Le JPEG sono già compresse: si copiano così come sono.
    voce.push(new Uint8Array(await leggi(blob)), true);
  };
  for (const { id } of foto) {
    const intera = await db.get('foto', id);
    if (!intera) throw new Error('Una foto è sparita durante il backup: riprova.');
    await aggiungi(percorsoFoto(id), intera.blob);
    await aggiungi(percorsoMiniatura(id), intera.miniatura);
    compatta();
  }
  zip.end();
  if (errore) throw errore;

  const file = new File(parti, nomeBackup(oggi), { type: 'application/zip' });
  return { file, foto: foto.length, saltate };
}

/** Quante foto e quanto spazio occupano: la dimensione del backup sarà poco più grande. */
export async function stimaBackup(db: Database): Promise<{ foto: number; byte: number }> {
  let foto = 0;
  let byte = 0;
  let cursore = await db.transaction('foto').store.openCursor();
  while (cursore) {
    foto++;
    byte += cursore.value.blob.size + cursore.value.miniatura.size;
    cursore = await cursore.continue();
  }
  return { foto, byte };
}
