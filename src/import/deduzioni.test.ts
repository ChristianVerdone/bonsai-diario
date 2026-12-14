import { describe, expect, it } from 'vitest';
import { deduciGruppo, deduciPriorita, deduciTipo } from './deduzioni';

describe('deduciTipo', () => {
  it.each([
    ['Rinvaso nel vaso nuovo. Nessuna potatura pesante.', 'rinvaso'],
    ['Solo pinzatura dei germogli; nessuna filatura pesante.', 'cimatura'],
    ['Germogli lasciati crescere e accorciati a 2 foglie.', 'potatura'],
    ['Prima filatura dei rami, partendo dalle foto.', 'filatura'],
    ['Acquisto del vaso per il rinvaso', 'acquisto'],
    ['Passaggio a un vero vaso da cascata', 'rinvaso'],
    ['Riparo dalla pioggia', 'altro'],
  ])('%s', (testo, tipo) => {
    expect(deduciTipo(testo)).toBe(tipo);
  });
});

describe('deduciPriorita', () => {
  it('mette la salute prima di tutto e i rinvasi subito dopo', () => {
    expect(deduciPriorita('altro', 'Un po’ d’ombra nelle ore calde')).toBe(1);
    expect(deduciPriorita('altro', 'In casa vicino alla finestra')).toBe(1);
    expect(deduciPriorita('rinvaso', 'Rinvaso')).toBe(2);
    expect(deduciPriorita('filatura', 'Filatura. Proteggere il vaso.')).toBe(3);
  });
});

describe('deduciGruppo', () => {
  it('riconosce le specie note e non inventa le altre', () => {
    expect(deduciGruppo('Olmo (specie da annotare)')).toBe('latifoglia');
    expect(deduciGruppo('Ginepro')).toBe('conifera');
    expect(deduciGruppo('Olivastro')).toBe('mediterranea');
    expect(deduciGruppo('Ficus retusa')).toBe('tropicale');
    expect(deduciGruppo('Pianta misteriosa')).toBeNull();
  });
});
