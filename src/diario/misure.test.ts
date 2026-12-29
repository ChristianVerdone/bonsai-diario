import { describe, expect, it } from 'vitest';
import type { Misura } from '../db/tipi';
import {
  circonferenzaCm,
  conVariazioni,
  diametroMm,
  leggiNumero,
  scriviNumero,
} from './misure';

const misura = (data: string, extra: Partial<Misura> = {}): Misura => ({
  id: data,
  piantaId: 'p',
  data,
  creatoIl: data,
  modificatoIl: data,
  ...extra,
});

describe('leggiNumero', () => {
  it('accetta virgola e punto', () => {
    expect(leggiNumero('12,5')).toBe(12.5);
    expect(leggiNumero(' 30.2 ')).toBe(30.2);
  });

  it('vuoto vuol dire non misurato', () => {
    expect(leggiNumero('  ')).toBeUndefined();
  });

  it('rifiuta testo, zero e negativi', () => {
    for (const testo of ['circa 10', '-3', '0', '1,2,3', 'Infinity']) {
      expect(leggiNumero(testo)).toBeNaN();
    }
  });
});

describe('circonferenza e diametro', () => {
  it('ricava il diametro in mm dalla circonferenza in cm', () => {
    expect(diametroMm(10)).toBe(31.8);
    expect(diametroMm(19.5)).toBe(62.1);
  });

  it('riaprendo la misura si ritrova la circonferenza scritta', () => {
    for (let mm = 5; mm <= 1500; mm++) {
      expect(circonferenzaCm(diametroMm(mm / 10))).toBe(mm / 10);
    }
  });

  it('scrive con la virgola, o niente', () => {
    expect(scriviNumero(62.1)).toBe('62,1');
    expect(scriviNumero(undefined)).toBe('');
    expect(scriviNumero(NaN)).toBe('');
  });
});

describe('conVariazioni', () => {
  it('confronta con l’ultima misura precedente che ha lo stesso campo', () => {
    const elenco = conVariazioni([
      misura('2027-06-01', { altezzaCm: 33.1, diametroTroncoMm: 41 }),
      misura('2027-01-01', { altezzaCm: 30, diametroTroncoMm: 40 }),
      misura('2027-03-01', { altezzaCm: 32.9 }),
    ]);
    expect(elenco.map((v) => v.misura.data)).toEqual([
      '2027-06-01',
      '2027-03-01',
      '2027-01-01',
    ]);
    expect(elenco[0]!.variazioni).toEqual({ altezzaCm: 0.2, diametroTroncoMm: 1 });
    expect(elenco[1]!.variazioni).toEqual({ altezzaCm: 2.9 });
    expect(elenco[2]!.variazioni).toEqual({});
  });
});
