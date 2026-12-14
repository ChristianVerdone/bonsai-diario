import { describe, expect, it } from 'vitest';
import type { Misura } from '../db/tipi';
import { conVariazioni, leggiNumero } from './misure';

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
