// I testi del report per Claude (§6): markdown leggibile, con le date in AAAA-MM-GG.
import type { Attivita, Foto, Intervento, Pianta } from '../db/tipi';
import { CAMPI_MISURA, type CampoMisura, type VoceMisura } from '../diario/misure';
import { PRIORITA, TIPI_INTERVENTO } from '../ui/voci';

/** Dentro una cella niente a capo né barre, o la tabella si rompe. */
const cella = (testo: unknown) =>
  String(testo ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\s*\n\s*/g, ' ');

function tabella(intestazioni: string[], righe: unknown[][], vuota: string): string {
  if (!righe.length) return vuota;
  const riga = (celle: unknown[]) => `| ${celle.map(cella).join(' | ')} |`;
  return [
    riga(intestazioni),
    riga(intestazioni.map(() => '---')),
    ...righe.map(riga),
  ].join('\n');
}

export function leggimi(oggi: string, piante: Pick<Pianta, 'slug' | 'nome'>[]): string {
  const esempio = {
    formato: 'bonsai-piano',
    versione: 1,
    generatoIl: oggi,
    note: 'Osservazioni generali',
    attivita: [
      {
        pianta: piante[0]?.slug ?? 'pianta-di-esempio',
        tipo: 'potatura',
        titolo: 'Titolo breve del lavoro',
        dettagli: 'Come farlo',
        finestraInizio: oggi,
        finestraFine: oggi,
        condizione: 'Che cosa osservare prima di farlo',
        priorita: 3,
        motivo: 'Perché serve',
      },
    ],
  };
  return `# Report dei miei bonsai (${oggi})

Sei il mio consulente per i bonsai. In questo archivio trovi \`riepilogo.md\`, \`regole.md\`,
\`dati.json\` e una cartella per ogni pianta in \`piante/\`, con \`report.md\` e le foto.

## Cosa ti chiedo

1. Confronta le foto di controllo di ogni pianta nel tempo: densità della chioma, sviluppo
   dei rami, equilibrio tra apice e rami bassi, segni del filo, salute visibile.
2. Tieni conto della specie, degli obiettivi di styling, delle regole in \`regole.md\` e della
   data di oggi (${oggi}).
3. Distingui quello che si vede nelle foto da quello che è un'ipotesi.
4. Rispondi alle domande scritte in fondo ai \`report.md\`.
5. Proponi un piano con priorità: 1 salute, 2 finestre stagionali che si chiudono,
   3 lavori strutturali, 4 rifinitura. Non ripetere le attività già aperte che vanno bene.
6. Oltre alla spiegazione, dammi il piano **anche** come file \`piano.json\` da scaricare,
   nel formato qui sotto: lo importo nell'app.

## Formato di \`piano.json\`

\`\`\`json
${JSON.stringify(esempio, null, 2)}
\`\`\`

- \`pianta\` è uno di questi identificativi: ${piante.map((p) => `\`${p.slug}\` (${p.nome})`).join(', ')}.
- \`tipo\` è uno di: ${Object.keys(TIPI_INTERVENTO)
    .map((t) => `\`${t}\``)
    .join(', ')}.
- \`priorita\` è un numero da 1 a 4. Le date sono \`AAAA-MM-GG\`, con l'inizio non dopo la fine.
- \`dettagli\`, \`condizione\`, \`motivo\` e \`note\` sono facoltativi. \`versione\` resta 1.
- Per un \`rinvaso\`, in \`dettagli\` scrivi una voce per riga: \`Vaso nuovo: …\`, \`Misure interne: …\`,
  \`Volume vaso nuovo: …\`, \`Taglio delle radici: …\`, \`Terriccio: …\`, \`Funghi micorrizici: …\`. Il resto
  va in righe libere. L'app mette in evidenza quelle voci mentre lavoro.
`;
}

export function regole(oggi: string, elenco: string[]): string {
  return `# Regole comuni

Data di oggi: ${oggi}

${elenco.length ? elenco.map((r) => `- ${r}`).join('\n') : 'Nessuna regola annotata.'}
`;
}

export type RigaRiepilogo = {
  pianta: Pianta;
  ultimaFoto?: string;
  ultimoIntervento?: Intervento;
  aperte: number;
  senzaControllo: boolean;
};

export function riepilogo(da: string, a: string, righe: RigaRiepilogo[]): string {
  return `# Riepilogo

Periodo: ${da || 'dall’inizio'} → ${a}

${tabella(
  [
    'Pianta',
    'Identificativo',
    'Ultima foto',
    'Ultimo intervento',
    'Attività aperte',
    'Note',
  ],
  righe.map((r) => [
    r.pianta.nome,
    r.pianta.slug,
    r.ultimaFoto ?? '—',
    r.ultimoIntervento
      ? `${r.ultimoIntervento.data} ${TIPI_INTERVENTO[r.ultimoIntervento.tipo]}`
      : '—',
    r.aperte,
    [
      r.senzaControllo ? 'nessuna foto di controllo nel periodo' : '',
      r.pianta.archiviata ? 'archiviata' : '',
    ]
      .filter(Boolean)
      .join('; '),
  ]),
  'Nessuna pianta.',
)}
`;
}

export type FotoNelReport = Pick<Foto, 'id' | 'data' | 'tipo' | 'lato' | 'nota'> & {
  nome: string;
};

export type Scheda = {
  pianta: Pianta;
  da: string;
  misure: VoceMisura[];
  interventi: Intervento[];
  attivita: Attivita[];
  foto: FotoNelReport[];
  domanda?: string;
};

function misura({ misura, variazioni }: VoceMisura, campo: CampoMisura): string {
  const valore = misura[campo];
  if (valore === undefined) return '';
  const delta = variazioni[campo];
  const segno = delta === undefined ? '' : ` (${delta > 0 ? '+' : ''}${delta})`;
  return `${valore} ${CAMPI_MISURA[campo].unita}${segno}`;
}

export function scheda({
  pianta,
  da,
  misure,
  interventi,
  attivita,
  foto,
  domanda,
}: Scheda): string {
  const dati = [
    ['Identificativo', pianta.slug],
    ['Specie', pianta.specie],
    ['Stile', pianta.stile],
    ['Gruppo', pianta.gruppo],
    ['Vaso', pianta.vaso],
  ].filter(([, valore]) => valore);
  const campi = Object.keys(CAMPI_MISURA) as CampoMisura[];
  const nomeFoto = new Map(foto.map((f) => [f.id, f.nome]));

  return `# ${pianta.nome}

${dati.map(([chiave, valore]) => `- ${chiave}: ${valore}`).join('\n')}

## Obiettivi di styling

${pianta.obiettiviStyling || 'Non annotati.'}

## Cura

${tabella(['Aspetto', 'Indicazioni'], Object.entries(pianta.cura ?? {}), 'Non annotata.')}

## Note

${pianta.note || 'Nessuna.'}

## Misure

${tabella(
  ['Data', ...campi.map((c) => CAMPI_MISURA[c].nome), 'Salute (1-5)', 'Note'],
  misure.map((v) => [
    v.misura.data,
    ...campi.map((c) => misura(v, c)),
    v.misura.salute,
    v.misura.note,
  ]),
  'Nessuna misura nel periodo.',
)}

## Diario

${tabella(
  ['Data', 'Tipo', 'Descrizione', 'Note', 'Foto'],
  interventi.map((i) => [
    i.data,
    TIPI_INTERVENTO[i.tipo],
    i.descrizione,
    i.note,
    i.fotoIds.flatMap((id) => nomeFoto.get(id) ?? []).join(', '),
  ]),
  'Nessuna voce nel periodo.',
)}

## Attività

${tabella(
  ['Stato', 'Titolo', 'Tipo', 'Finestra', 'Priorità', 'Condizione', 'Motivo', 'Dettagli'],
  attivita.map((a) => [
    a.stato,
    a.titolo,
    a.tipo,
    `${a.finestraInizio} → ${a.finestraFine}`,
    `${a.priorita} ${PRIORITA[a.priorita]}`,
    a.condizione,
    a.motivo,
    a.dettagli,
  ]),
  'Nessuna attività.',
)}

## Foto

${tabella(
  ['File', 'Data', 'Tipo', 'Lato', 'Nota'],
  foto.map((f) => [
    f.nome,
    f.data < da ? `${f.data} (prima del periodo, per confronto)` : f.data,
    f.tipo,
    f.lato,
    f.nota,
  ]),
  'Nessuna foto.',
)}

## Domande

${domanda?.trim() || 'Nessuna.'}
`;
}
