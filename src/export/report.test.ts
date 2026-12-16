import 'fake-indexeddb/auto';
import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  aggiornaImpostazioni,
  apriDatabase,
  salvaFoto,
  salvaPianta,
  type Database,
} from '../db/database';
import { salvaAttivita, salvaIntervento, salvaMisura } from '../db/diario';
import { leggiPiano } from '../import/piano';
import { leggiBackup } from '../import/ripristino';
import {
  attivitaDelReport,
  creaReport,
  nomiFoto,
  periodo,
  scegliFoto,
  stimaReport,
  type OpzioniReport,
} from './report';

const jpg = (n: number) =>
  new Blob([new Uint8Array([0xff, 0xd8, n, 0xff, 0xd9])], { type: 'image/jpeg' });
const riduci = async (blob: Blob) => blob;

const scatto = (
  id: string,
  data: string,
  tipo: 'controllo' | 'prima' | 'dopo' | 'dettaglio' | 'problema' = 'controllo',
) => ({ id, data, tipo, creatoIl: data });

describe('periodo', () => {
  it('parte dall’ultimo report, o da 12 mesi fa se non ce n’è uno', () => {
    expect(periodo('ultimo', '2027-03-15', '2027-01-10')).toEqual({
      da: '2027-01-10',
      a: '2027-03-15',
    });
    expect(periodo('ultimo', '2027-03-15')).toEqual({
      da: '2026-03-15',
      a: '2027-03-15',
    });
    expect(periodo('anno', '2027-03-15', '2027-01-10').da).toBe('2026-03-15');
    // Rifare il report nello stesso giorno non deve dare un file quasi vuoto.
    expect(periodo('ultimo', '2027-03-15', '2027-03-15').da).toBe('2026-03-15');
  });

  it('accetta un intervallo scelto a mano', () => {
    expect(
      periodo('intervallo', '2027-03-15', undefined, '2027-01-01', '2027-02-01'),
    ).toEqual({ da: '2027-01-01', a: '2027-02-01' });
    expect(periodo('intervallo', '2027-03-15')).toEqual({ da: '', a: '2027-03-15' });
  });
});

describe('scegliFoto', () => {
  const tempo = { da: '2027-01-01', a: '2027-12-31' };
  const ids = (foto: { id: string }[]) => foto.map((f) => f.id);

  it('mette prima le foto di controllo, poi prima/dopo, poi le altre', () => {
    const foto = [
      scatto('d', '2027-05-01', 'dettaglio'),
      scatto('p', '2027-04-01', 'prima'),
      scatto('c', '2027-03-01'),
      scatto('q', '2027-06-01', 'dopo'),
    ];
    expect(ids(scegliFoto(foto, tempo, 2))).toEqual(['c', 'q']);
    expect(ids(scegliFoto(foto, tempo, 9))).toEqual(['c', 'p', 'd', 'q']);
  });

  it('con troppe foto di controllo tiene la più vecchia e le più recenti', () => {
    const foto = [1, 2, 3, 4, 5].map((m) => scatto(`c${m}`, `2027-0${m}-01`));
    expect(ids(scegliFoto(foto, tempo, 3))).toEqual(['c1', 'c4', 'c5']);
    expect(ids(scegliFoto(foto, tempo, 1))).toEqual(['c5']);
  });

  it('aggiunge l’ultima foto di controllo precedente, per il confronto', () => {
    const foto = [
      scatto('vecchia', '2026-03-01'),
      scatto('ultima', '2026-09-01'),
      scatto('nuova', '2027-03-01'),
      scatto('dopo', '2028-01-01'),
    ];
    expect(ids(scegliFoto(foto, tempo, 12))).toEqual(['ultima', 'nuova']);
  });
});

describe('nomiFoto', () => {
  it('usa data, tipo e lato, e numera i doppioni', () => {
    const nomi = nomiFoto([
      { id: 'a', data: '2027-03-01', tipo: 'controllo', lato: 'fronte' },
      { id: 'b', data: '2027-03-01', tipo: 'controllo', lato: 'fronte' },
      { id: 'c', data: '2027-03-01', tipo: 'dettaglio' },
    ]);
    expect([...nomi.values()]).toEqual([
      '2027-03-01_controllo_fronte.jpg',
      '2027-03-01_controllo_fronte_2.jpg',
      '2027-03-01_dettaglio.jpg',
    ]);
  });
});

describe('attivitaDelReport', () => {
  const attivita = (
    id: string,
    stato: 'da-fare' | 'fatta' | 'saltata',
    modificatoIl = '2025-01-01T10:00:00.000Z',
    interventoId?: string,
  ) => ({ id, stato, modificatoIl, interventoId });

  it('tiene le aperte e quelle chiuse nel periodo', () => {
    const scelte = attivitaDelReport(
      [
        attivita('aperta', 'da-fare'),
        attivita('fatta-dentro', 'fatta', undefined, 'i'),
        attivita('saltata-dentro', 'saltata', '2027-03-01T10:00:00.000Z'),
        attivita('vecchia', 'fatta'),
      ],
      [{ id: 'i', data: '2027-02-10' }],
      { da: '2027-01-01', a: '2027-12-31' },
    );

    expect(scelte.map((a) => a.id)).toEqual(['aperta', 'fatta-dentro', 'saltata-dentro']);
  });
});

describe('creaReport', () => {
  let numero = 0;
  let db: Database;
  let opzioni: OpzioniReport;

  beforeEach(async () => {
    db = await apriDatabase(`report-${numero++}`);
    const pianta = await salvaPianta(db, {
      slug: 'pianta-di-esempio',
      nome: 'Pianta di esempio',
      specie: 'Specie',
      gruppo: 'conifera',
      obiettiviStyling: 'Apice più basso',
      cura: { Acqua: 'Quando il terriccio è asciutto' },
      archiviata: false,
    });
    const altra = await salvaPianta(db, {
      slug: 'senza-foto',
      nome: 'Senza foto',
      specie: '',
      gruppo: 'latifoglia',
      archiviata: false,
    });
    await salvaAttivita(db, {
      piantaId: pianta.id,
      tipo: 'potatura',
      titolo: 'Accorciare',
      motivo: 'Troppo vigore | in alto',
      finestraInizio: '2027-03-01',
      finestraFine: '2027-03-31',
      priorita: 3,
      stato: 'da-fare',
      origine: 'manuale',
    });
    await salvaIntervento(
      db,
      {
        id: 'i1',
        piantaId: pianta.id,
        data: '2027-02-10',
        tipo: 'osservazione',
        descrizione: 'Gemme chiuse',
      },
      [],
    );
    await salvaMisura(db, { piantaId: pianta.id, data: '2026-01-10', altezzaCm: 28 });
    await salvaMisura(db, { piantaId: pianta.id, data: '2027-02-10', altezzaCm: 30 });
    for (const [id, n] of [
      ['f1', 1],
      ['f2', 2],
    ] as const) {
      await salvaFoto(
        db,
        {
          blob: jpg(n),
          miniatura: jpg(n),
          larghezza: 2560,
          altezza: 1920,
          piantaId: pianta.id,
          data: '2027-02-11',
          tipo: 'controllo',
          lato: 'fronte',
          nota: 'Vista di fronte',
        },
        id,
      );
    }
    await aggiornaImpostazioni(db, { regoleComuni: ['Niente rinvasi in estate.'] });
    opzioni = {
      periodo: { da: '2027-01-01', a: '2027-03-15' },
      piante: [pianta.id, altra.id],
      massimo: 12,
      domande: { [pianta.id]: 'Il ramo basso è debole?' },
      oggi: '2027-03-15',
    };
  });

  const apri = async (file: File) =>
    Object.fromEntries(
      Object.entries(unzipSync(new Uint8Array(await file.arrayBuffer()))).map(
        ([nome, byte]) => [nome, nome.endsWith('.jpg') ? '' : strFromU8(byte)],
      ),
    );

  it('ha la struttura della specifica', async () => {
    const { file, foto, saltate } = await creaReport(db, opzioni, riduci);

    expect(file.name).toBe('bonsai-report-2027-03-15.zip');
    expect(foto).toBe(2);
    expect(saltate).toEqual([]);
    expect(Object.keys(await apri(file)).sort()).toEqual([
      'LEGGIMI-CLAUDE.md',
      'dati.json',
      'piante/pianta-di-esempio/foto/2027-02-11_controllo_fronte.jpg',
      'piante/pianta-di-esempio/foto/2027-02-11_controllo_fronte_2.jpg',
      'piante/pianta-di-esempio/report.md',
      'piante/senza-foto/report.md',
      'regole.md',
      'riepilogo.md',
    ]);
  });

  it('scrive scheda, riepilogo e regole', async () => {
    const zip = await apri((await creaReport(db, opzioni, riduci)).file);
    const scheda = zip['piante/pianta-di-esempio/report.md']!;

    for (const atteso of [
      'Pianta di esempio',
      'Apice più basso',
      'Quando il terriccio è asciutto',
      '30 cm (+2)',
      'Gemme chiuse',
      'Accorciare',
      'Troppo vigore \\| in alto',
      '2027-02-11_controllo_fronte.jpg',
      'Vista di fronte',
      'Il ramo basso è debole?',
    ]) {
      expect(scheda).toContain(atteso);
    }
    expect(scheda).not.toContain('2026-01-10');
    expect(zip['riepilogo.md']).toMatch(/senza-foto.*nessuna foto di controllo/);
    expect(zip['regole.md']).toContain('Niente rinvasi in estate.');
    expect(zip['regole.md']).toContain('2027-03-15');
  });

  it('il piano di esempio in LEGGIMI è accettato dall’app', async () => {
    const zip = await apri((await creaReport(db, opzioni, riduci)).file);
    const leggimi = zip['LEGGIMI-CLAUDE.md']!;

    expect(leggimi).toContain('senza-foto');
    const esempio = /```json\n([\s\S]+?)\n```/.exec(leggimi)![1]!;
    expect(leggiPiano(esempio)).toMatchObject({ ok: true });
  });

  it('dati.json non si può scambiare per un backup', async () => {
    const { file } = await creaReport(db, opzioni, riduci);
    const dati = JSON.parse((await apri(file))['dati.json']!);

    expect(dati.formato).toBe('bonsai-report');
    expect(dati.schemaVersione).toBe(1);
    expect(dati.misure).toHaveLength(1);
    expect(dati.foto[0]).not.toHaveProperty('blob');
    expect(dati.foto[0].file).toContain('piante/pianta-di-esempio/foto/');
    const esito = await leggiBackup(file);
    expect(!esito.ok && esito.errori[0]).toContain('report per Claude');
  });

  it('salta e segnala una foto illeggibile', async () => {
    const guasto = async (blob: Blob) => {
      if (new Uint8Array(await blob.arrayBuffer())[2] === 2) throw new Error('rotta');
      return blob;
    };

    const { foto, saltate, file } = await creaReport(db, opzioni, guasto);

    expect(foto).toBe(1);
    expect(saltate).toEqual([{ piantaNome: 'Pianta di esempio', data: '2027-02-11' }]);
    expect((await apri(file))['piante/pianta-di-esempio/report.md']).not.toContain(
      '_fronte_2.jpg',
    );
  });

  it('stima le foto ridotte a 1600 px', async () => {
    // 5 byte l'una, ridotte di (1600/2560)² ciascuna.
    expect(await stimaReport(db, opzioni)).toEqual({ foto: 2, byte: 4 });
  });
});
