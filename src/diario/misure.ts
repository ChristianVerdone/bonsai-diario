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
