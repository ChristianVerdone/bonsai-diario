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
    ['#/impostazioni', 'impostazioni'],
    ['#/prove', 'prove'],
    ['#/giro', 'giro'],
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

  it.each([
    ['#/piante/abc/intervento', 'pianta-intervento', 'piante'],
    ['#/piante/abc/misura', 'pianta-misura', 'piante'],
    ['#/piante/abc/attivita', 'pianta-attivita', 'piante'],
    ['#/interventi/abc', 'intervento', 'piante'],
    ['#/misure/abc', 'misura', 'piante'],
    ['#/attivita/abc', 'attivita', 'oggi'],
    ['#/attivita/abc/modifica', 'attivita-modifica', 'oggi'],
    ['#/insieme/abc', 'insieme', 'oggi'],
    ['#/attivita/abc/fatta', 'attivita-fatta', 'oggi'],
  ])('"%s" → %s', (hash, nome, sezione) => {
    const rotta = leggiRotta(hash);
    expect(rotta).toEqual({ nome, id: 'abc' });
    expect(sezioneDi(rotta)).toBe(sezione);
  });

  it('il giro può partire da una pianta', () => {
    expect(leggiRotta('#/giro/abc')).toEqual({ nome: 'giro', id: 'abc' });
    expect(sezioneDi({ nome: 'giro' })).toBe('oggi');
  });

  it('evidenzia la sezione giusta', () => {
    expect(sezioneDi(leggiRotta('#/piante/abc'))).toBe('piante');
    for (const hash of ['#/impostazioni', '#/esporta', '#/importa', '#/prove']) {
      expect(sezioneDi(leggiRotta(hash))).toBe('impostazioni');
    }
  });
});
