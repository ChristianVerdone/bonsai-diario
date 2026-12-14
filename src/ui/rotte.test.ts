import { describe, expect, it } from 'vitest';
import { leggiRotta, sezioneDi } from './rotte';

describe('leggiRotta', () => {
  it.each([
    ['', 'oggi'],
    ['#/', 'oggi'],
    ['#/piante', 'piante'],
    ['#/piante/nuova', 'pianta-nuova'],
    ['#/esporta', 'esporta'],
    ['#/importa', 'importa'],
    ['#/prove', 'prove'],
    ['#/inesistente', 'oggi'],
  ])('"%s" → %s', (hash, nome) => {
    expect(leggiRotta(hash)).toEqual({ nome });
  });

  it('estrae l’id della pianta', () => {
    expect(leggiRotta('#/piante/abc-1')).toEqual({ nome: 'pianta', id: 'abc-1' });
    expect(leggiRotta('#/piante/abc-1/modifica')).toEqual({
      nome: 'pianta-modifica',
      id: 'abc-1',
    });
  });

  it.each(['foto', 'fotocamera', 'confronto'])('riconosce la schermata %s', (parte) => {
    const rotta = leggiRotta(`#/piante/abc-1/${parte}`);
    expect(rotta).toEqual({ nome: `pianta-${parte}`, id: 'abc-1' });
    expect(sezioneDi(rotta)).toBe('piante');
  });

  it('evidenzia la sezione giusta', () => {
    expect(sezioneDi(leggiRotta('#/piante/abc'))).toBe('piante');
    expect(sezioneDi(leggiRotta('#/importa'))).toBe('esporta');
    expect(sezioneDi(leggiRotta('#/prove'))).toBe('oggi');
  });
});
