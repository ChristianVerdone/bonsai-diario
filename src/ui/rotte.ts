export type Rotta =
  | { nome: 'oggi' | (typeof FISSE)[keyof typeof FISSE] }
  | { nome: 'giro'; id?: string }
  | { nome: 'insieme'; id: string }
  | { nome: 'pianta' | `pianta-${Parte}`; id: string }
  | {
      nome: 'intervento' | 'misura' | 'attivita' | 'attivita-modifica' | 'attivita-fatta';
      id: string;
    };

type Parte =
  'modifica' | 'foto' | 'fotocamera' | 'confronto' | 'intervento' | 'misura' | 'attivita';

const FISSE = {
  '#/piante': 'piante',
  '#/piante/nuova': 'pianta-nuova',
  '#/esporta': 'esporta',
  '#/importa': 'importa',
  '#/impostazioni': 'impostazioni',
  '#/prove': 'prove',
} as const;

const PIANTA =
  /^#\/piante\/([^/]+)(?:\/(modifica|foto|fotocamera|confronto|intervento|misura|attivita))?$/;

export function leggiRotta(hash: string): Rotta {
  const fissa = FISSE[hash as keyof typeof FISSE];
  if (fissa) return { nome: fissa };
  const giro = /^#\/giro(?:\/([^/]+))?$/.exec(hash);
  if (giro) return giro[1] ? { nome: 'giro', id: giro[1] } : { nome: 'giro' };
  const insieme = /^#\/insieme\/([^/]+)$/.exec(hash);
  if (insieme) return { nome: 'insieme', id: insieme[1]! };
  const pianta = PIANTA.exec(hash);
  if (pianta) {
    const parte = pianta[2] as Parte | undefined;
    return { nome: parte ? `pianta-${parte}` : 'pianta', id: pianta[1]! };
  }
  const voce = /^#\/(interventi|misure)\/([^/]+)$/.exec(hash);
  if (voce) {
    return { nome: voce[1] === 'misure' ? 'misura' : 'intervento', id: voce[2]! };
  }
  const attivita = /^#\/attivita\/([^/]+)(?:\/(modifica|fatta))?$/.exec(hash);
  if (attivita) {
    const parte = attivita[2] as 'modifica' | 'fatta' | undefined;
    return { nome: parte ? `attivita-${parte}` : 'attivita', id: attivita[1]! };
  }
  return { nome: 'oggi' };
}

/** La voce della barra in basso da evidenziare. */
export function sezioneDi({ nome }: Rotta): 'oggi' | 'piante' | 'impostazioni' {
  if (['impostazioni', 'esporta', 'importa', 'prove'].includes(nome)) {
    return 'impostazioni';
  }
  return ['oggi', 'giro', 'insieme'].includes(nome) || nome.startsWith('attivita')
    ? 'oggi'
    : 'piante';
}
