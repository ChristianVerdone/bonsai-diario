import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { creaZipDiProva } from './zip-prova';

describe('creaZipDiProva', () => {
  const fotoA = new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]);
  const fotoB = new Uint8Array([0xff, 0xd8, 2, 0xff, 0xd9]);

  it('contiene le due foto e le istruzioni', () => {
    const file = unzipSync(creaZipDiProva(fotoA, fotoB));

    expect(Object.keys(file).sort()).toEqual([
      'LEGGIMI-CLAUDE.md',
      'foto/foto-a.jpg',
      'foto/foto-b.jpg',
    ]);
    expect(file['foto/foto-a.jpg']).toEqual(fotoA);
    expect(file['foto/foto-b.jpg']).toEqual(fotoB);
  });

  it('non rivela nelle istruzioni cosa c’è nelle foto', () => {
    const file = unzipSync(creaZipDiProva(fotoA, fotoB));
    const testo = strFromU8(file['LEGGIMI-CLAUDE.md']!).toLowerCase();

    for (const parola of ['triangolo', 'cerchio', 'rosso', 'blu', '7']) {
      expect(testo).not.toContain(parola);
    }
  });
});
