import { describe, expect, it } from 'vitest';
import type { Foto } from '../db/tipi';
import {
  coppiaIniziale,
  dataLocale,
  ordina,
  raggruppa,
  stagione,
  ultimePerPianta,
} from './linea';

const foto = (id: string, data: string, extra: Partial<Foto> = {}): Foto => ({
  id,
  piantaId: 'p1',
  data,
  tipo: 'controllo',
  lato: 'fronte',
  blob: new Blob(),
  miniatura: new Blob(),
  larghezza: 3,
  altezza: 4,
  creatoIl: `${data}T10:00:00.000Z`,
  modificatoIl: `${data}T10:00:00.000Z`,
  ...extra,
});
const id = (elenco: Foto[] | null) => elenco?.map((f) => f.id);

describe('dataLocale', () => {
  it('usa il giorno del telefono, non quello UTC', () => {
    expect(dataLocale(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05');
    expect(dataLocale(new Date(2027, 11, 31, 23, 30))).toBe('2027-12-31');
  });
});

describe('stagione', () => {
  it.each([
    ['2027-03-01', 'Primavera 2027'],
    ['2027-08-31', 'Estate 2027'],
    ['2027-11-30', 'Autunno 2027'],
    ['2026-12-14', 'Inverno 2026–27'],
    ['2027-02-28', 'Inverno 2026–27'],
  ])('%s → %s', (data, nome) => {
    expect(stagione(data).nome).toBe(nome);
  });

  it('mette l’inverno dopo il suo autunno e prima della primavera', () => {
    const chiavi = ['2026-11-01', '2027-01-10', '2027-03-10'].map(
      (d) => stagione(d).chiave,
    );
    expect([...chiavi].sort()).toEqual(chiavi);
  });
});

describe('ordine e gruppi', () => {
  const elenco = [
    foto('vecchia', '2026-11-01'),
    foto('gennaio', '2027-01-10'),
    foto('dicembre', '2026-12-14'),
    foto('stesso-giorno', '2027-01-10', { creatoIl: '2027-01-10T12:00:00.000Z' }),
  ];

  it('mette prima le più recenti', () => {
    expect(id(ordina(elenco))).toEqual([
      'stesso-giorno',
      'gennaio',
      'dicembre',
      'vecchia',
    ]);
  });

  it('raggruppa per stagione', () => {
    expect(raggruppa(elenco).map((g) => [g.nome, g.foto.length])).toEqual([
      ['Inverno 2026–27', 3],
      ['Autunno 2026', 1],
    ]);
  });
});

describe('coppiaIniziale', () => {
  it('prende la prima e l’ultima di controllo, viste di fronte', () => {
    const elenco = [
      foto('retro', '2026-01-01', { lato: 'retro' }),
      foto('b', '2027-06-01'),
      foto('a', '2026-03-01'),
      foto('dettaglio', '2028-01-01', { tipo: 'dettaglio' }),
    ];
    expect(id(coppiaIniziale(elenco))).toEqual(['a', 'b']);
  });

  it('senza due foto di fronte usa le altre', () => {
    const elenco = [
      foto('r', '2026-01-01', { lato: 'retro' }),
      foto('s', '2027-01-01', { lato: 'sinistra' }),
    ];
    expect(id(coppiaIniziale(elenco))).toEqual(['r', 's']);
  });

  it('con una sola foto non c’è confronto', () => {
    expect(coppiaIniziale([foto('a', '2027-01-01')])).toBeNull();
  });
});

describe('ultimePerPianta', () => {
  it('tiene la foto più recente di ogni pianta', () => {
    const ultime = ultimePerPianta([
      foto('a', '2026-01-01'),
      foto('b', '2027-01-01'),
      foto('c', '2026-06-01'),
      foto('d', '2025-01-01', { piantaId: 'p2' }),
    ]);
    expect([...ultime].map(([pianta, f]) => [pianta, f.id]).sort()).toEqual([
      ['p1', 'b'],
      ['p2', 'd'],
    ]);
  });
});
