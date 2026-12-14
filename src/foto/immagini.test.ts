import { describe, expect, it } from 'vitest';
import { dimensioni } from './immagini';

describe('dimensioni', () => {
  it('riduce il lato lungo mantenendo le proporzioni', () => {
    expect(dimensioni(3024, 4032, 2560)).toEqual({ larghezza: 1920, altezza: 2560 });
    expect(dimensioni(4032, 3024, 320)).toEqual({ larghezza: 320, altezza: 240 });
  });

  it('non ingrandisce', () => {
    expect(dimensioni(480, 640, 2560)).toEqual({ larghezza: 480, altezza: 640 });
  });

  it('non scende mai a zero', () => {
    expect(dimensioni(4000, 1, 320)).toEqual({ larghezza: 320, altezza: 1 });
  });
});
