// Numeri scritti a mano e variazioni tra una misura e la precedente.
import type { Misura } from '../db/tipi';

export const CAMPI_MISURA = {
  altezzaCm: { nome: 'Altezza', unita: 'cm' },
  diametroTroncoMm: { nome: 'Diametro del tronco', unita: 'mm' },
  larghezzaChiomaCm: { nome: 'Larghezza della chioma', unita: 'cm' },
} as const;

export type CampoMisura = keyof typeof CAMPI_MISURA;

/** "12,5" → 12.5; vuoto → undefined; qualsiasi altra cosa non positiva → NaN. */
export function leggiNumero(testo: string): number | undefined {
  const pulito = testo.trim().replace(',', '.');
  if (!pulito) return undefined;
  const numero = /^\d+(\.\d+)?$/.test(pulito) ? Number(pulito) : NaN;
  return numero > 0 ? numero : NaN;
}

/** Per i campi: 12.5 → "12,5"; se manca o non è un numero, vuoto. */
export const scriviNumero = (n: number | undefined) =>
  n === undefined || Number.isNaN(n) ? '' : String(n).replace('.', ',');

const unDecimale = (n: number) => Math.round(n * 10) / 10;

// Si misura la circonferenza (cm, metro da sarta) e si salva solo il diametro (mm).
export const diametroMm = (circonferenzaCm: number) =>
  unDecimale((circonferenzaCm * 10) / Math.PI);
export const circonferenzaCm = (diametroMm: number) =>
  unDecimale((diametroMm * Math.PI) / 10);

export type VoceMisura = {
  misura: Misura;
  variazioni: Partial<Record<CampoMisura, number>>;
};

/** Dalla più recente, ognuna con la differenza dall'ultimo valore precedente. */
export function conVariazioni(misure: Misura[]): VoceMisura[] {
  const inOrdine = [...misure].sort(
    (a, b) => a.data.localeCompare(b.data) || a.creatoIl.localeCompare(b.creatoIl),
  );
  const ultimo: Partial<Record<CampoMisura, number>> = {};
  return inOrdine
    .map((misura) => {
      const variazioni: VoceMisura['variazioni'] = {};
      for (const campo of Object.keys(CAMPI_MISURA) as CampoMisura[]) {
        const valore = misura[campo];
        if (valore === undefined) continue;
        const prima = ultimo[campo];
        // Si arrotonda per non mostrare 0.20000000000000284.
        if (prima !== undefined) {
          variazioni[campo] = Math.round((valore - prima) * 100) / 100;
        }
        ultimo[campo] = valore;
      }
      return { misura, variazioni };
    })
    .reverse();
}
