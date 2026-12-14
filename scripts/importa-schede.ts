// Legge C:\BONSAI\<pianta>\scheda.md (sola lettura) e scrive dati-locali/import-iniziale.json.
// Uso: npm run importa-schede -- [cartella con le schede]
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { IMPOSTAZIONI_INIZIALI, VERSIONE_SCHEMA, type FileDati } from '../src/db/tipi.ts';
import { validaDati } from '../src/import/dati.ts';
import { leggiRegole, leggiScheda } from '../src/import/scheda.ts';

const progetto = resolve(import.meta.dirname, '..');
const sorgente = resolve(process.argv[2] ?? join(progetto, '..'));
const uscita = join(progetto, 'dati-locali');

/** UUID derivato dal contenuto, così ogni esecuzione dà gli stessi id. */
function creaId(chiave: string): string {
  const h = createHash('sha256').update(chiave).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const dati: FileDati = {
  formato: 'bonsai-dati',
  schemaVersione: VERSIONE_SCHEMA,
  generatoIl: new Date().toISOString(),
  piante: [],
  interventi: [],
  attivita: [],
  misure: [],
  foto: [],
  daRivedere: [],
};

const cartelle = readdirSync(sorgente, { withFileTypes: true })
  .filter((v) => v.isDirectory() && existsSync(join(sorgente, v.name, 'scheda.md')))
  .map((v) => v.name)
  .sort();

for (const slug of cartelle) {
  const file = join(sorgente, slug, 'scheda.md');
  const scheda = leggiScheda(readFileSync(file, 'utf8'), slug, {
    creaId,
    adesso: statSync(file).mtime.toISOString(),
  });
  dati.piante.push(scheda.pianta);
  dati.interventi.push(...scheda.interventi);
  dati.attivita.push(...scheda.attivita);
  dati.daRivedere.push(...scheda.daRivedere);
}

const readme = join(sorgente, 'README.md');
if (existsSync(readme)) {
  dati.impostazioni = {
    ...IMPOSTAZIONI_INIZIALI,
    regoleComuni: leggiRegole(readFileSync(readme, 'utf8')),
  };
}

const esito = validaDati(dati);
if (!cartelle.length || !esito.ok) {
  console.error(esito.ok ? `Nessuna scheda.md in ${sorgente}` : esito.errori.join('\n'));
  process.exit(1);
}

const nomi = new Map(dati.piante.map((p) => [p.id, p.nome]));
const riepilogo = [
  '# Riepilogo dell’import',
  '',
  '## Piante e gruppo',
  '',
  ...dati.piante.map((p) => `- ${p.nome}: ${p.gruppo} (specie: ${p.specie})`),
  '',
  '## Attività',
  '',
  '| Pianta | Da | A | Tipo | Priorità | Titolo |',
  '| --- | --- | --- | --- | --- | --- |',
  ...dati.attivita.map(
    (a) =>
      `| ${nomi.get(a.piantaId)} | ${a.finestraInizio} | ${a.finestraFine} | ${a.tipo} | ${a.priorita} | ${a.titolo} |`,
  ),
  '',
  '## Da rivedere a mano',
  '',
  ...dati.daRivedere.map((v) => `- ${v.pianta}: ${v.testo}`),
  '',
  '## Regole comuni',
  '',
  ...(dati.impostazioni?.regoleComuni ?? []).map((r) => `- ${r}`),
  '',
].join('\n');

mkdirSync(uscita, { recursive: true });
writeFileSync(join(uscita, 'import-iniziale.json'), JSON.stringify(dati, null, 2));
writeFileSync(join(uscita, 'riepilogo-import.md'), riepilogo);
console.log(
  `${dati.piante.length} piante, ${dati.attivita.length} attività, ${dati.interventi.length} voci di diario, ${dati.daRivedere.length} da rivedere.\nScritto in ${uscita}`,
);
