export type Rotta = 'oggi' | 'piante' | 'esporta' | 'prove';

const ROTTE: Record<string, Rotta> = {
  '#/piante': 'piante',
  '#/esporta': 'esporta',
  '#/prove': 'prove',
};

export function leggiRotta(hash: string): Rotta {
  return ROTTE[hash] ?? 'oggi';
}
