export type Rotta =
  | { nome: 'oggi' | 'piante' | 'esporta' | 'prove' | 'importa' | 'pianta-nuova' }
  | { nome: 'pianta' | `pianta-${Parte}`; id: string };

type Parte = 'modifica' | 'foto' | 'fotocamera' | 'confronto';

const FISSE = {
  '#/piante': 'piante',
  '#/piante/nuova': 'pianta-nuova',
  '#/esporta': 'esporta',
  '#/importa': 'importa',
  '#/prove': 'prove',
} as const;

export function leggiRotta(hash: string): Rotta {
  const fissa = FISSE[hash as keyof typeof FISSE];
  if (fissa) return { nome: fissa };
  const pianta = /^#\/piante\/([^/]+)(?:\/(modifica|foto|fotocamera|confronto))?$/.exec(
    hash,
  );
  if (pianta) {
    const parte = pianta[2] as Parte | undefined;
    return { nome: parte ? `pianta-${parte}` : 'pianta', id: pianta[1]! };
  }
  return { nome: 'oggi' };
}

/** La voce della barra in basso da evidenziare. */
export function sezioneDi({ nome }: Rotta): 'oggi' | 'piante' | 'esporta' {
  if (nome.startsWith('pianta') || nome === 'piante') return 'piante';
  return nome === 'esporta' || nome === 'importa' ? 'esporta' : 'oggi';
}
