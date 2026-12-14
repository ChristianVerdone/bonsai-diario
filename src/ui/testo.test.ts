import { describe, expect, it } from 'vitest';
import { contiene, slugifica, slugLibero } from './testo';

describe('slugifica', () => {
  it('toglie accenti, spazi e simboli', () => {
    expect(slugifica('Pianta  di Città!')).toBe('pianta-di-citta');
    expect(slugifica('  ')).toBe('pianta');
  });

  it('evita i nomi brevi già usati', () => {
    expect(slugLibero('Prova', new Set(['prova', 'prova-2']))).toBe('prova-3');
  });
});

describe('contiene', () => {
  it('ignora maiuscole e accenti', () => {
    expect(contiene('Tiglio di Città', 'citta')).toBe(true);
    expect(contiene('Tiglio', 'pino')).toBe(false);
  });
});
