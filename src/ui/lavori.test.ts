import { describe, expect, it } from 'vitest';
import { aspettoLavoro } from './lavori';

describe('aspettoLavoro', () => {
  it.each([
    ['Ombra nelle ore calde', 'Ombra'],
    ['Riparo dalla pioggia', 'Riparo'],
    ['Protezione dal gelo', 'Riparo'],
    ['In casa vicino alla finestra', 'In casa'],
    ['Consolidamento della forma', 'Altro'],
  ])('riconosce la protezione da "%s"', (titolo, nome) => {
    expect(aspettoLavoro({ tipo: 'altro', titolo }).nome).toBe(nome);
  });

  it('un tipo preciso vince sulle parole del titolo', () => {
    expect(aspettoLavoro({ tipo: 'rinvaso', titolo: 'Rinvaso, poi ombra' })).toEqual({
      icona: 'rinvaso',
      nome: 'Rinvaso',
    });
  });
});
