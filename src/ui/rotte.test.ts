import { describe, expect, it } from 'vitest';
import { leggiRotta } from './rotte';

describe('leggiRotta', () => {
  it('usa la schermata Oggi quando non c’è hash', () => {
    expect(leggiRotta('')).toBe('oggi');
    expect(leggiRotta('#/')).toBe('oggi');
  });

  it('riconosce le schermate note', () => {
    expect(leggiRotta('#/piante')).toBe('piante');
    expect(leggiRotta('#/esporta')).toBe('esporta');
    expect(leggiRotta('#/prove')).toBe('prove');
  });

  it('torna a Oggi per un indirizzo sconosciuto', () => {
    expect(leggiRotta('#/inesistente')).toBe('oggi');
  });
});
