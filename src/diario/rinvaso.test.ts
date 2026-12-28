import { describe, expect, it } from 'vitest';
import { leggiRinvaso } from './rinvaso';

describe('leggiRinvaso', () => {
  it('raccoglie le righe per tema e tiene il resto', () => {
    const testo = [
      'Rinvaso di prova. Nessuna potatura pesante.',
      'Vaso nuovo: Ovale di prova',
      'Misure interne: 20 × 15 × 6 cm',
      'Volume vaso nuovo: 2 l',
      'Riduzione del volume di radici: 25%',
      'Terriccio: circa 1,5 l',
      'Funghi micorrizici: 1-2 g, sulle radici',
    ].join('\n');
    expect(leggiRinvaso(testo)).toEqual({
      voci: [
        {
          tema: 'vaso',
          valore: 'Ovale di prova',
          altro: ['Misure interne: 20 × 15 × 6 cm', 'Volume vaso nuovo: 2 l'],
        },
        { tema: 'radici', valore: '25%', altro: [] },
        { tema: 'terriccio', valore: 'circa 1,5 l', altro: [] },
        { tema: 'funghi', valore: '1-2 g, sulle radici', altro: [] },
      ],
      resto: 'Rinvaso di prova. Nessuna potatura pesante.',
    });
  });

  it('divide solo sui primi due punti', () => {
    const { voci } = leggiRinvaso('Taglio delle radici: Nessuno: il vaso è più grande');
    expect(voci[0]?.valore).toBe('Nessuno: il vaso è più grande');
  });

  it('lascia intero un testo libero o una voce senza valore', () => {
    const testo = 'Attenzione alle radici: sono poche\nTerriccio:\n\nBagnare bene';
    expect(leggiRinvaso(testo)).toEqual({ voci: [], resto: testo });
    expect(leggiRinvaso(undefined)).toEqual({ voci: [], resto: '' });
  });
});
