import { describe, expect, it } from 'vitest';
import { finestra } from './periodi';

const date = (anno: string, periodo: string) => {
  const f = finestra(anno, periodo);
  return f && [f.inizio, f.fine];
};

describe('finestra', () => {
  it.each([
    ['Marzo', '2027-03-01', '2027-03-31'],
    ['Aprile', '2027-04-01', '2027-04-30'],
    ['Fine febbraio-marzo', '2027-02-20', '2027-03-31'],
    ['Maggio-giugno', '2027-05-01', '2027-06-30'],
    ['Maggio-agosto', '2027-05-01', '2027-08-31'],
    ['Primavera', '2027-03-01', '2027-05-31'],
    ['Tarda primavera', '2027-05-01', '2027-06-15'],
    ['Estate', '2027-06-01', '2027-08-31'],
    ['Primavera-estate', '2027-03-01', '2027-08-31'],
    ['Fine inverno', '2027-02-01', '2027-03-15'],
    ['Tutto l’anno', '2027-01-01', '2027-12-31'],
  ])('%s', (periodo, inizio, fine) => {
    expect(date('2027', periodo)).toEqual([inizio, fine]);
  });

  it('chiude l’inverno all’ultimo giorno di febbraio, anche bisestile', () => {
    expect(date('2027-2028', 'Inverno')).toEqual(['2027-12-01', '2028-02-29']);
    expect(date('2026-2027', 'Autunno-inverno')).toEqual(['2026-09-01', '2027-02-28']);
    expect(date('2027-2028', 'Ottobre-aprile')).toEqual(['2027-10-01', '2028-04-30']);
    expect(date('2027', 'Inverno')).toEqual(['2027-12-01', '2028-02-29']);
  });

  it('copre due anni interi per "Tutto l’anno"', () => {
    expect(date('2028-2029', "Tutto l'anno")).toEqual(['2028-01-01', '2029-12-31']);
  });

  it('separa la condizione dopo la prima virgola', () => {
    expect(finestra('2027', 'Marzo, quando fa caldo, di giorno')?.condizione).toBe(
      'quando fa caldo, di giorno',
    );
  });

  it.each([
    ['2029', 'Aprile o piena estate'],
    ['2030', 'Agosto-settembre o inizio primavera'],
    ['2029-2030', 'Tarda primavera'],
    ['2027-2029', 'Inverno'],
    ['2027', 'Quando capita'],
    ['presto', 'Marzo'],
  ])('lascia da rivedere "%s, %s"', (anno, periodo) => {
    expect(finestra(anno, periodo)).toBeNull();
  });
});
