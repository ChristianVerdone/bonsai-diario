import { describe, expect, it } from 'vitest';
import { giorniTra, statoBackup } from './promemoria';

describe('giorniTra', () => {
  it('conta i giorni di calendario, anche tra anni e con il cambio dell’ora', () => {
    expect(giorniTra('2026-12-14', '2026-12-14')).toBe(0);
    expect(giorniTra('2026-12-14', '2027-01-13')).toBe(30);
    expect(giorniTra('2027-03-27', '2027-03-29')).toBe(2);
    expect(giorniTra('2027-10-30', '2027-11-01')).toBe(2);
  });
});

describe('statoBackup', () => {
  it('senza backup non c’è niente da ricordare finché non ci sono dati', () => {
    expect(statoBackup(undefined, '2027-03-01', false)).toEqual({ tipo: 'nessuno' });
  });

  it('con dati e nessun backup avvisa', () => {
    expect(statoBackup(undefined, '2027-03-01', true)).toEqual({ tipo: 'mai' });
  });

  it('fino a 30 giorni è recente, dopo è vecchio', () => {
    expect(statoBackup('2027-02-01', '2027-03-03', true)).toEqual({
      tipo: 'recente',
      giorni: 30,
    });
    expect(statoBackup('2027-02-01', '2027-03-04', true)).toEqual({
      tipo: 'vecchio',
      giorni: 31,
    });
  });

  it('un backup con la data di domani (orologio spostato) non è vecchio', () => {
    expect(statoBackup('2027-03-05', '2027-03-01', true)).toEqual({
      tipo: 'recente',
      giorni: 0,
    });
  });
});
