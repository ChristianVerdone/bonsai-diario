// File calendario (§8): un evento di un giorno intero per ogni finestra ancora da chiudere.
import type { Attivita, Pianta } from '../db/tipi';
import { aggiungiGiorni, daFare } from '../diario/agenda';
import { giorniTra } from './promemoria';

const GIORNI_PRIMA_DELLA_CHIUSURA = 7;
const BYTE_PER_RIGA = 75;

export const nomeCalendario = (oggi: string) => `bonsai-calendario-${oggi}.ics`;

const giorno = (data: string) => data.replaceAll('-', '');

const testo = (valore: string) =>
  valore.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');

/** Le righe lunghe continuano dopo uno spazio; il limite è in byte, non in lettere. */
function piega(riga: string): string {
  const codifica = new TextEncoder();
  let uscita = '';
  let byte = 0;
  for (const lettera of riga) {
    const peso = codifica.encode(lettera).length;
    if (byte + peso > BYTE_PER_RIGA) {
      uscita += '\r\n ';
      byte = 1;
    }
    uscita += lettera;
    byte += peso;
  }
  return uscita;
}

/** Alle 9: senza ora, in un evento di un giorno intero suonerebbe a mezzanotte. */
const avviso = (giorniDallInizio: number, descrizione: string) => [
  'BEGIN:VALARM',
  'ACTION:DISPLAY',
  `DESCRIPTION:${testo(descrizione)}`,
  `TRIGGER:P${giorniDallInizio ? `${giorniDallInizio}D` : ''}T9H`,
  'END:VALARM',
];

function evento(a: Attivita, pianta: Pianta, adesso: Date): string[] {
  const titolo = `${pianta.nome}: ${a.titolo}`;
  const chiusura =
    giorniTra(a.finestraInizio, a.finestraFine) - GIORNI_PRIMA_DELLA_CHIUSURA;
  const descrizione = [a.condizione, a.dettagli, a.motivo].filter(Boolean).join('\n');
  // Cresce a ogni modifica: il calendario capisce che l'evento va aggiornato.
  const modificato = Math.max(
    Date.parse(a.modificatoIl),
    Date.parse(pianta.modificatoIl),
  );
  return [
    'BEGIN:VEVENT',
    `UID:${a.id}@bonsai-diario`,
    `SEQUENCE:${Math.floor(modificato / 1000)}`,
    `DTSTAMP:${adesso.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${giorno(a.finestraInizio)}`,
    `DTEND;VALUE=DATE:${giorno(aggiungiGiorni(a.finestraFine, 1))}`,
    `SUMMARY:${testo(titolo)}`,
    ...(descrizione ? [`DESCRIPTION:${testo(descrizione)}`] : []),
    // Una finestra di settimane non deve far risultare occupati.
    'TRANSP:TRANSPARENT',
    ...avviso(0, `Si apre: ${titolo}`),
    ...(chiusura > 0 ? avviso(chiusura, `Mancano 7 giorni: ${titolo}`) : []),
    'END:VEVENT',
  ];
}

export function creaCalendario(
  attivita: Attivita[],
  piante: Pianta[],
  oggi: string,
  adesso = new Date(),
): { testo: string; eventi: number } {
  const attive = new Map(piante.filter((p) => !p.archiviata).map((p) => [p.id, p]));
  const eventi = attivita
    .filter((a) => daFare(a) && a.finestraFine >= oggi && attive.has(a.piantaId))
    .sort((a, b) => a.finestraInizio.localeCompare(b.finestraInizio))
    .map((a) => evento(a, attive.get(a.piantaId)!, adesso));
  const righe = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bonsai Diario//IT',
    'CALSCALE:GREGORIAN',
    ...eventi.flat(),
    'END:VCALENDAR',
  ];
  return { testo: righe.map((r) => `${piega(r)}\r\n`).join(''), eventi: eventi.length };
}
