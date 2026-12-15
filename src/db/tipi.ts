// Modello dati (§4 della specifica). Usato dall'app e dallo script di import.

export const VERSIONE_SCHEMA = 1;

export type Gruppo = 'latifoglia' | 'conifera' | 'mediterranea' | 'tropicale';
export const GRUPPI: Gruppo[] = ['latifoglia', 'conifera', 'mediterranea', 'tropicale'];

export type TipoIntervento =
  | 'rinvaso'
  | 'potatura'
  | 'cimatura'
  | 'filatura'
  | 'rimozione-filo'
  | 'defogliazione'
  | 'concimazione'
  | 'trattamento'
  | 'acquisto'
  | 'osservazione'
  | 'altro';

export type Priorita = 1 | 2 | 3 | 4;
export type StatoAttivita = 'da-fare' | 'fatta' | 'rimandata' | 'saltata';

/** Campi comuni. Le date `creatoIl` e `modificatoIl` sono ISO complete. */
export type Base = { id: string; creatoIl: string; modificatoIl: string };

export type Pianta = Base & {
  slug: string;
  nome: string;
  specie: string;
  stile?: string;
  gruppo: Gruppo;
  vaso?: string;
  obiettiviStyling?: string;
  cura?: Record<string, string>;
  note?: string;
  fotoRiferimentoId?: string;
  archiviata: boolean;
};

export type Foto = Base & {
  piantaId: string;
  data: string;
  tipo: 'controllo' | 'prima' | 'dopo' | 'dettaglio' | 'problema';
  lato?: 'fronte' | 'retro' | 'sinistra' | 'destra' | 'alto';
  blob: Blob;
  miniatura: Blob;
  larghezza: number;
  altezza: number;
  nota?: string;
  interventoId?: string;
};

export type Intervento = Base & {
  piantaId: string;
  data: string;
  tipo: TipoIntervento;
  descrizione: string;
  note?: string;
  fotoIds: string[];
  attivitaId?: string;
};

export type Attivita = Base & {
  piantaId: string;
  tipo: TipoIntervento;
  titolo: string;
  dettagli?: string;
  finestraInizio: string;
  finestraFine: string;
  condizione?: string;
  priorita: Priorita;
  motivo?: string;
  stato: StatoAttivita;
  origine: 'manuale' | 'piano-claude' | 'importata';
  pianoId?: string;
  interventoId?: string;
};

export type Misura = Base & {
  piantaId: string;
  data: string;
  altezzaCm?: number;
  diametroTroncoMm?: number;
  larghezzaChiomaCm?: number;
  salute?: 1 | 2 | 3 | 4 | 5;
  note?: string;
};

export type Impostazioni = {
  mesiControllo: number[];
  ultimoBackup?: string;
  ultimoReport?: string;
  regoleComuni: string[];
};

export const IMPOSTAZIONI_INIZIALI: Impostazioni = {
  mesiControllo: [3, 6, 9, 12],
  regoleComuni: [],
};

/** Una foto in `dati.json`: i byte stanno nel file ZIP, in `foto/<id>.jpg` e `miniature/<id>.jpg`. */
export type FotoInFile = Omit<Foto, 'blob' | 'miniatura'>;

/** Involucro di `dati.json`: import iniziale e backup; il report arriva nella Fase 5. */
export type FileDati = {
  formato: 'bonsai-dati';
  schemaVersione: number;
  generatoIl: string;
  piante: Pianta[];
  interventi: Intervento[];
  attivita: Attivita[];
  misure: Misura[];
  foto: FotoInFile[];
  daRivedere: { pianta: string; testo: string }[];
  impostazioni?: Impostazioni;
};
