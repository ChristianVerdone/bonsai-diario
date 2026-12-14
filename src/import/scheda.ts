// Da una scheda.md a pianta, diario e attività (§9 della specifica).
import type { Attivita, Intervento, Pianta } from '../db/tipi.ts';
import { deduciGruppo, deduciPriorita, deduciTipo } from './deduzioni.ts';
import { paragrafi, pulisci, sezioni, tabella, titolo, voci } from './markdown.ts';
import { finestra } from './periodi.ts';

export type Opzioni = {
  /** Id stabile a partire da una chiave: rieseguire l'import non crea doppioni. */
  creaId: (chiave: string) => string;
  adesso: string;
};

export type Scheda = {
  pianta: Pianta;
  interventi: Intervento[];
  attivita: Attivita[];
  daRivedere: { pianta: string; testo: string }[];
};

const VOCI_RINVASO_ESCLUSE = ['Periodo', 'Acquisto'];

export function leggiScheda(
  markdown: string,
  slug: string,
  { creaId, adesso }: Opzioni,
): Scheda {
  const parti = sezioni(markdown);
  const corpo = (nome: string) => parti.get(nome) ?? '';
  const base = (chiave: string) => ({
    id: creaId(`${slug}|${chiave}`),
    creatoIl: adesso,
    modificatoIl: adesso,
  });
  const daRivedere: Scheda['daRivedere'] = [];
  const segnala = (testo: string) => daRivedere.push({ pianta: slug, testo });

  const dati = voci(corpo('Dati'));
  const nome = titolo(markdown) || slug;
  const specie = dati['Specie'] ?? '';
  const gruppo = deduciGruppo(specie) ?? deduciGruppo(nome);
  if (!gruppo)
    segnala(`Gruppo non riconosciuto per "${specie}": impostato "latifoglia".`);
  const piantaId = base('pianta').id;

  const cura = voci(corpo('Cura di coltivazione'));
  const fonti = /^Fonti:\s*(.+)$/m.exec(paragrafi(corpo('Cura di coltivazione')))?.[1];
  if (fonti) cura['Fonti'] = fonti;

  const titoloRinvaso = [...parti.keys()].find((k) => k.startsWith('Piano di rinvaso'));
  const annoRinvaso = /\d{4}/.exec(titoloRinvaso ?? '')?.[0];
  const rinvaso = voci(corpo(titoloRinvaso ?? ''));
  const dettagliRinvaso = Object.entries(rinvaso)
    .filter(([voce]) => !VOCI_RINVASO_ESCLUSE.includes(voce))
    .map(([voce, valore]) => `${voce}: ${valore}`)
    .join('\n');
  const condizioneRinvaso = rinvaso['Periodo']?.split(',').slice(1).join(',').trim();
  let rinvasoCollocato = false;

  const attivita: Attivita[] = [];
  for (const [anno = '', periodo = '', intervento = ''] of tabella(
    corpo('Piano degli interventi'),
  )) {
    const quando = finestra(anno, periodo);
    if (!quando) {
      segnala(`${anno}, ${periodo}: ${intervento}`);
      continue;
    }
    const tipo = deduciTipo(intervento);
    const frase = intervento.split(/\.(?:\s|$)|;/)[0]!.trim();
    const primoRinvaso = !rinvasoCollocato && tipo === 'rinvaso' && anno === annoRinvaso;
    if (primoRinvaso) rinvasoCollocato = true;

    const dettagli = [
      intervento.replace(/\.$/, '') !== frase ? intervento : '',
      primoRinvaso ? dettagliRinvaso : '',
    ]
      .filter(Boolean)
      .join('\n');
    const condizione =
      quando.condizione ?? (primoRinvaso ? condizioneRinvaso : undefined);

    attivita.push({
      ...base(`attivita|${anno}|${periodo}|${intervento}`),
      piantaId,
      tipo,
      titolo: frase,
      ...(dettagli && { dettagli }),
      finestraInizio: quando.inizio,
      finestraFine: quando.fine,
      ...(condizione && { condizione }),
      priorita: deduciPriorita(tipo, intervento),
      stato: 'da-fare',
      origine: 'importata',
    });
  }

  const interventi: Intervento[] = [];
  for (const [data = '', cosa = '', note = ''] of tabella(corpo('Diario'))) {
    if (!cosa) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      segnala(`Riga del diario senza data valida: ${data} ${cosa}`.trim());
      continue;
    }
    interventi.push({
      ...base(`intervento|${data}|${cosa}`),
      piantaId,
      data,
      tipo: deduciTipo(cosa),
      descrizione: cosa,
      ...(note && { note }),
      fotoIds: [],
    });
  }

  const ispirazioni = pulisci(corpo('Ispirazioni'));
  const vasoDefinitivo = pulisci(corpo('Vaso definitivo'));
  const note = [
    vasoDefinitivo && `Vaso definitivo: ${vasoDefinitivo}`,
    ispirazioni &&
      !ispirazioni.startsWith('Nessuna per ora') &&
      `Ispirazioni: ${ispirazioni}`,
    !rinvasoCollocato &&
      dettagliRinvaso &&
      `Piano di rinvaso ${annoRinvaso}:\n${dettagliRinvaso}`,
    daRivedere.length &&
      `Da rivedere:\n${daRivedere.map((v) => `- ${v.testo}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const vaso = [dati['Vaso attuale'], dati['Volume attuale']].filter(Boolean).join('; ');
  const styling = pulisci(corpo('Styling'));

  return {
    pianta: {
      ...base('pianta'),
      slug,
      nome,
      specie,
      ...(dati['Stile'] && { stile: dati['Stile'] }),
      gruppo: gruppo ?? 'latifoglia',
      ...(vaso && { vaso }),
      ...(styling && { obiettiviStyling: styling }),
      ...(Object.keys(cura).length && { cura }),
      ...(note && { note }),
      archiviata: false,
    },
    interventi,
    attivita,
    daRivedere,
  };
}

/** Le frasi del paragrafo "Regole comuni" del README di C:\BONSAI. */
export function leggiRegole(readme: string): string[] {
  const intestazione = [...sezioni(readme)].find(([nome]) =>
    nome.startsWith('Regole comuni'),
  );
  return (intestazione?.[1] ?? '')
    .split(/(?<=\.)\s+(?=\p{Lu})/u)
    .map(pulisci)
    .filter(Boolean);
}
