import { describe, expect, it } from 'vitest';
import { aspettoLavoro, notaInsieme, senzaTitolo, stessoLavoro } from './lavori';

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

describe('stessoLavoro', () => {
  const lavoro = (tipo: 'trattamento' | 'altro' | 'osservazione', titolo: string) => ({
    tipo,
    titolo,
  });

  it('tiene lo stesso lavoro e lascia fuori gli altri', () => {
    const elenco = [
      lavoro('altro', 'Riparo dalla pioggia'),
      lavoro('altro', 'Ombra nelle ore calde'),
      lavoro('trattamento', 'Rame'),
      lavoro('altro', 'Protezione dal gelo'),
    ];
    expect(stessoLavoro(elenco, elenco[0]!)).toEqual([elenco[0], elenco[3]]);
  });

  it('lascia al giro le attività di foto', () => {
    const elenco = [
      lavoro('osservazione', 'Misurare la zolla'),
      lavoro('osservazione', 'Prime foto'),
    ];
    expect(stessoLavoro(elenco, elenco[0]!)).toEqual([elenco[0]]);
  });
});

describe('notaInsieme', () => {
  it('unisce istruzioni e nota, senza righe vuote se ne manca una', () => {
    expect(notaInsieme('Vaso rosso', ' Terriccio nuovo ')).toBe(
      'Vaso rosso\n\nTerriccio nuovo',
    );
    expect(notaInsieme(undefined, 'Nota')).toBe('Nota');
    expect(notaInsieme('Vaso rosso', ' ')).toBe('Vaso rosso');
    expect(notaInsieme(undefined, '')).toBeUndefined();
  });
});

describe('senzaTitolo', () => {
  it.each([
    ['Rinvaso di prova. Bagnare bene.', 'Bagnare bene.'],
    ['Rinvaso di prova\nTerriccio: 2 l', 'Terriccio: 2 l'],
    ['Rinvaso di prova', ''],
    ['Rinvaso di prova con radici corte', 'Rinvaso di prova con radici corte'],
    ['Bagnare bene', 'Bagnare bene'],
    [undefined, ''],
  ])('"%s" → "%s"', (dettagli, atteso) => {
    expect(senzaTitolo(dettagli, 'Rinvaso di prova')).toBe(atteso);
  });
});
