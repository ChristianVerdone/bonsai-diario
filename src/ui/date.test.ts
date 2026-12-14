import { describe, expect, it } from 'vitest';
import { formattaData, formattaFinestra } from './date';

describe('date', () => {
  it('scrive la data in italiano senza slittare di giorno', () => {
    expect(formattaData('2027-03-01')).toBe('1 mar 2027');
  });

  it('ripete l’anno solo quando la finestra lo attraversa', () => {
    expect(formattaFinestra('2027-02-20', '2027-03-31')).toBe('20 feb – 31 mar 2027');
    expect(formattaFinestra('2027-12-01', '2028-02-29')).toBe('1 dic 2027 – 29 feb 2028');
  });
});
