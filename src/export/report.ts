// Report per Claude (§6): scelta dei record del periodo e ZIP con testi e foto ridotte.
import { strToU8, zipSync, type Zippable } from 'fflate';
import { leggiImpostazioni, type Database } from '../db/database';
import { VERSIONE_SCHEMA, type Attivita, type Foto, type FotoInFile } from '../db/tipi';
import { daFare } from '../diario/agenda';
import { conVariazioni } from '../diario/misure';
import { dimensioni, riduci as riduciFoto } from '../foto/immagini';
import { dataLocale } from '../foto/linea';
import type { Saltata } from './backup';
import * as testi from './report-testi';

const LATO_REPORT = 1600;
export const nomeReport = (oggi: string) => `bonsai-report-${oggi}.zip`;

export type Periodo = { da: string; a: string };
export type TipoPeriodo = 'ultimo' | 'anno' | 'intervallo';

/** Senza un report di un giorno precedente, "dall'ultimo" vale gli ultimi 12 mesi. */
export function periodo(
  tipo: TipoPeriodo,
  oggi: string,
  ultimoReport?: string,
  da?: string,
  a?: string,
): Periodo {
  if (tipo === 'intervallo') return { da: da ?? '', a: a || oggi };
  if (tipo === 'ultimo' && ultimoReport && ultimoReport < oggi)
    return { da: ultimoReport, a: oggi };
  return { da: `${Number(oggi.slice(0, 4)) - 1}${oggi.slice(4)}`, a: oggi };
}

const nel = (data: string, { da, a }: Periodo) => data >= da && data <= a;

/**
 * Al massimo `massimo` foto: prima quelle di controllo, poi prima/dopo, poi le altre.
 * L'ultima di controllo precedente al periodo entra sempre in gara, per avere un confronto.
 */
export function scegliFoto<T extends Pick<Foto, 'id' | 'data' | 'tipo' | 'creatoIl'>>(
  foto: T[],
  tempo: Periodo,
  massimo: number,
): T[] {
  const inOrdine = [...foto].sort(
    (x, y) => x.data.localeCompare(y.data) || x.creatoIl.localeCompare(y.creatoIl),
  );
  const dentro = inOrdine.filter((f) => nel(f.data, tempo));
  const precedente = inOrdine
    .filter((f) => f.tipo === 'controllo' && f.data < tempo.da)
    .at(-1);
  const controllo = [
    ...(precedente ? [precedente] : []),
    ...dentro.filter((f) => f.tipo === 'controllo'),
  ];
  // Se sono troppe: la più vecchia, per il confronto, e le più recenti.
  const scelte =
    controllo.length <= massimo
      ? controllo
      : massimo === 1
        ? controllo.slice(-1)
        : [controllo[0]!, ...controllo.slice(1 - massimo)];
  const primaDopo = (f: T) => f.tipo === 'prima' || f.tipo === 'dopo';
  for (const gruppo of [
    dentro.filter(primaDopo),
    dentro.filter((f) => f.tipo !== 'controllo' && !primaDopo(f)),
  ]) {
    const posti = massimo - scelte.length;
    if (posti > 0) scelte.push(...gruppo.slice(-posti));
  }
  return inOrdine.filter((f) => scelte.includes(f));
}

/** Nomi dei file nel report; due foto uguali per data, tipo e lato si numerano. */
export function nomiFoto(
  foto: Pick<Foto, 'id' | 'data' | 'tipo' | 'lato'>[],
): Map<string, string> {
  const volte = new Map<string, number>();
  return new Map(
    foto.map((f) => {
      const base = [f.data, f.tipo, f.lato].filter(Boolean).join('_');
      const n = (volte.get(base) ?? 0) + 1;
      volte.set(base, n);
      return [f.id, `${base}${n > 1 ? `_${n}` : ''}.jpg`];
    }),
  );
}

/** Tutte le aperte, più quelle chiuse nel periodo (data del diario, o dell'ultima modifica). */
export function attivitaDelReport<
  T extends Pick<Attivita, 'stato' | 'modificatoIl' | 'interventoId'>,
>(attivita: T[], interventi: { id: string; data: string }[], tempo: Periodo): T[] {
  const date = new Map(interventi.map((i) => [i.id, i.data]));
  return attivita.filter(
    (a) =>
      daFare(a) ||
      nel(date.get(a.interventoId ?? '') ?? dataLocale(new Date(a.modificatoIl)), tempo),
  );
}

export type OpzioniReport = {
  periodo: Periodo;
  /** Id delle piante da includere. */
  piante: string[];
  massimo: number;
  /** Domande dell'utente, per id di pianta. */
  domande: Record<string, string>;
  oggi: string;
};

async function raccogli(
  db: Database,
  { periodo: tempo, piante, massimo }: OpzioniReport,
) {
  const scelte = (await db.getAll('piante'))
    .filter((p) => piante.includes(p.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  return Promise.all(
    scelte.map(async (pianta) => {
      const [interventi, attivita, misure, foto] = await Promise.all([
        db.getAllFromIndex('interventi', 'piantaId', pianta.id),
        db.getAllFromIndex('attivita', 'piantaId', pianta.id),
        db.getAllFromIndex('misure', 'piantaId', pianta.id),
        db.getAllFromIndex('foto', 'piantaId', pianta.id),
      ]);
      interventi.sort((a, b) => a.data.localeCompare(b.data));
      attivita.sort((a, b) => a.finestraInizio.localeCompare(b.finestraInizio));
      return {
        pianta,
        interventi: interventi.filter((i) => nel(i.data, tempo)),
        attivita: attivitaDelReport(attivita, interventi, tempo),
        // Le variazioni si calcolano su tutte, poi si tiene il periodo.
        misure: conVariazioni(misure)
          .filter((v) => nel(v.misura.data, tempo))
          .reverse(),
        foto: scegliFoto(foto, tempo, massimo),
        ultimaFoto: foto
          .map((f) => f.data)
          .sort()
          .at(-1),
        ultimoIntervento: interventi.at(-1),
        aperte: attivita.filter(daFare).length,
        senzaControllo: !foto.some((f) => f.tipo === 'controllo' && nel(f.data, tempo)),
      };
    }),
  );
}

/** Quante foto entrano e quanto peseranno ridotte: i testi sono trascurabili. */
export async function stimaReport(
  db: Database,
  opzioni: OpzioniReport,
): Promise<{ foto: number; byte: number }> {
  const foto = (await raccogli(db, opzioni)).flatMap((r) => r.foto);
  const byte = foto.reduce((somma, f) => {
    const ridotta = dimensioni(f.larghezza, f.altezza, LATO_REPORT);
    return somma + f.blob.size * (ridotta.larghezza / f.larghezza) ** 2;
  }, 0);
  return { foto: foto.length, byte: Math.round(byte) };
}

export type Riduttore = (blob: Blob) => Promise<Blob>;
export type EsitoReport = { file: File; foto: number; saltate: Saltata[] };

export async function creaReport(
  db: Database,
  opzioni: OpzioniReport,
  riduci: Riduttore = (blob) => riduciFoto(blob, LATO_REPORT, 0.8),
  avanzamento?: (fatte: number, totale: number) => void,
): Promise<EsitoReport> {
  const { periodo: tempo, oggi, domande } = opzioni;
  const [raccolte, impostazioni] = await Promise.all([
    raccogli(db, opzioni),
    leggiImpostazioni(db),
  ]);
  const totale = raccolte.reduce((n, r) => n + r.foto.length, 0);
  const voci: Zippable = {};
  const testo = (nome: string, contenuto: string) => {
    voci[nome] = [strToU8(contenuto), { level: 6 }];
  };
  const fotoDati: (FotoInFile & { file: string })[] = [];
  const saltate: Saltata[] = [];
  let fatte = 0;

  // Una foto per volta: ridurle tutte insieme riempirebbe la memoria del telefono.
  for (const r of raccolte) {
    const nomi = nomiFoto(r.foto);
    const incluse: testi.FotoNelReport[] = [];
    for (const { blob, miniatura: _miniatura, ...f } of r.foto) {
      void _miniatura;
      const nome = nomi.get(f.id)!;
      const file = `piante/${r.pianta.slug}/foto/${nome}`;
      try {
        const ridotta = await riduci(blob);
        // Le JPEG sono già compresse: si copiano così come sono.
        voci[file] = [new Uint8Array(await ridotta.arrayBuffer()), { level: 0 }];
        incluse.push({ ...f, nome });
        fotoDati.push({ ...f, file });
      } catch {
        saltate.push({ piantaNome: r.pianta.nome, data: f.data });
      }
      avanzamento?.(++fatte, totale);
    }
    testo(
      `piante/${r.pianta.slug}/report.md`,
      testi.scheda({
        ...r,
        da: tempo.da,
        foto: incluse,
        domanda: domande[r.pianta.id],
      }),
    );
  }

  const piante = raccolte.map((r) => r.pianta);
  testo('LEGGIMI-CLAUDE.md', testi.leggimi(oggi, piante));
  testo('riepilogo.md', testi.riepilogo(tempo.da, tempo.a, raccolte));
  testo('regole.md', testi.regole(oggi, impostazioni.regoleComuni));
  // Formato diverso dal backup: un report non deve potersi ripristinare.
  testo(
    'dati.json',
    JSON.stringify({
      formato: 'bonsai-report',
      schemaVersione: VERSIONE_SCHEMA,
      generatoIl: new Date().toISOString(),
      periodo: tempo,
      piante,
      interventi: raccolte.flatMap((r) => r.interventi),
      attivita: raccolte.flatMap((r) => r.attivita),
      misure: raccolte.flatMap((r) => r.misure.map((v) => v.misura)),
      foto: fotoDati,
      impostazioni: {
        mesiControllo: impostazioni.mesiControllo,
        regoleComuni: impostazioni.regoleComuni,
      },
    }),
  );

  const file = new File([zipSync(voci) as Uint8Array<ArrayBuffer>], nomeReport(oggi), {
    type: 'application/zip',
  });
  return { file, foto: fotoDati.length, saltate };
}
