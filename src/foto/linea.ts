// Ordine, stagioni e scelta delle foto: solo calcoli, nessun accesso al database.
import type { Foto } from '../db/tipi';

const due = (n: number) => String(n).padStart(2, '0');

/** La data di oggi (AAAA-MM-GG) secondo l'orologio del telefono. */
export function dataLocale(d = new Date()): string {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

const STAGIONI = ['Primavera', 'Estate', 'Autunno', 'Inverno'];

/** La chiave ordina le stagioni nel tempo; l'inverno sta a cavallo di due anni. */
export function stagione(data: string): { chiave: string; nome: string } {
  const mese = Number(data.slice(5, 7));
  const indice = Math.floor(((mese + 9) % 12) / 3);
  const anno = Number(data.slice(0, 4)) - (mese <= 2 ? 1 : 0);
  const anni = indice === 3 ? `${anno}–${due((anno + 1) % 100)}` : String(anno);
  return { chiave: `${anno}-${indice}`, nome: `${STAGIONI[indice]} ${anni}` };
}

/** Dalla più recente; a pari giorno, l'ultima salvata. */
export function ordina<T extends Foto>(foto: T[]): T[] {
  return [...foto].sort(
    (a, b) => b.data.localeCompare(a.data) || b.creatoIl.localeCompare(a.creatoIl),
  );
}

export function raggruppa<T extends Foto>(foto: T[]): { nome: string; foto: T[] }[] {
  const gruppi = new Map<string, { nome: string; foto: T[] }>();
  for (const f of ordina(foto)) {
    const { chiave, nome } = stagione(f.data);
    const gruppo = gruppi.get(chiave) ?? { nome, foto: [] };
    gruppo.foto.push(f);
    gruppi.set(chiave, gruppo);
  }
  return [...gruppi.values()];
}

/** La prima e l'ultima foto di controllo, di fronte se ce ne sono almeno due. */
export function coppiaIniziale<T extends Foto>(foto: T[]): [T, T] | null {
  const controllo = foto.filter((f) => f.tipo === 'controllo');
  const fronte = controllo.filter((f) => f.lato === 'fronte');
  const scelte = [fronte, controllo, foto].find((elenco) => elenco.length >= 2);
  if (!scelte) return null;
  const ordinate = ordina(scelte);
  return [ordinate.at(-1)!, ordinate[0]!];
}

/** La foto più recente di ogni pianta. */
export function ultimePerPianta(foto: Foto[]): Map<string, Foto> {
  // Dalla più vecchia: per ogni pianta resta l'ultima scritta.
  return new Map(
    ordina(foto)
      .reverse()
      .map((f) => [f.piantaId, f]),
  );
}
