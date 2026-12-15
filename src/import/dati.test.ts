import { describe, expect, it } from 'vitest';
import { validaDati } from './dati';

const base = { id: 'p1', creatoIl: 'ora', modificatoIl: 'ora' };
const pianta = {
  ...base,
  slug: 'prova',
  nome: 'Prova',
  specie: '',
  gruppo: 'conifera',
  archiviata: false,
};
const attivita = {
  ...base,
  id: 'a1',
  piantaId: 'p1',
  tipo: 'rinvaso',
  titolo: 'Rinvaso',
  finestraInizio: '2027-03-01',
  finestraFine: '2027-03-31',
  priorita: 2,
  stato: 'da-fare',
};
const file = (extra: object = {}) => ({
  formato: 'bonsai-dati',
  schemaVersione: 1,
  generatoIl: 'ora',
  piante: [pianta],
  interventi: [],
  attivita: [attivita],
  misure: [],
  ...extra,
});

const errori = (x: unknown) => {
  const esito = validaDati(x);
  return esito.ok ? [] : esito.errori;
};

describe('validaDati', () => {
  it('accetta un file corretto', () => {
    expect(validaDati(file()).ok).toBe(true);
  });

  it('rifiuta file estranei e versioni sconosciute', () => {
    expect(errori('ciao')[0]).toContain('Non è un file');
    expect(errori(file({ schemaVersione: 9 }))[0]).toContain('più recente');
    expect(errori(file({ schemaVersione: 0 }))[0]).toContain('non supportata');
  });

  it('applica le migrazioni ai file di una versione più vecchia', () => {
    const migrazioni = {
      1: (x: Record<string, unknown>) => ({ ...x, schemaVersione: 2, nuovo: true }),
    };
    const esito = validaDati(file(), migrazioni, 2);
    expect(esito.ok && (esito.dati as unknown as { nuovo: boolean }).nuovo).toBe(true);
  });

  describe('foto', () => {
    const foto = {
      ...base,
      id: 'f1',
      piantaId: 'p1',
      data: '2027-03-01',
      tipo: 'controllo',
      larghezza: 3,
      altezza: 4,
    };

    it('sono facoltative e di default vuote', () => {
      const esito = validaDati(file());
      expect(esito.ok && esito.dati.foto).toEqual([]);
    });

    it('si conservano quando sono valide', () => {
      const esito = validaDati(file({ foto: [foto] }));
      expect(esito.ok && esito.dati.foto).toHaveLength(1);
    });

    it('indicano il campo sbagliato', () => {
      const esito = errori(
        file({
          foto: [
            { ...foto, tipo: 'strano' },
            { ...foto, id: '../fuori', piantaId: 'altra', data: 'ieri', larghezza: 0 },
          ],
        }),
      );
      expect(esito).toContain('foto[0].tipo: valore non valido.');
      expect(esito).toContain('foto[1].id: valore non valido.');
      expect(esito).toContain('foto[1].piantaId: la pianta non è nel file.');
      expect(esito).toContain('foto[1].data: valore non valido.');
      expect(esito).toContain('foto[1].larghezza: valore non valido.');
    });
  });

  it('indica il campo sbagliato', () => {
    const esito = errori(
      file({
        attivita: [
          { ...attivita, finestraFine: '2027-01-01' },
          { ...attivita, piantaId: 'altra', priorita: 7 },
        ],
      }),
    );
    expect(esito).toContain("attivita[0].finestraFine: precede l'inizio.");
    expect(esito).toContain('attivita[1].priorita: valore non valido.');
    expect(esito).toContain('attivita[1].piantaId: la pianta non è nel file.');
  });

  it('segnala un elenco mancante', () => {
    expect(errori(file({ misure: undefined }))).toEqual(['Manca l\'elenco "misure".']);
  });
});
