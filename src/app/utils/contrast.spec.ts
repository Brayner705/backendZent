import { contrastRatio, MIN_CONTRAST } from './contrast';

describe('contrast utils', () => {
  it('calculates the WCAG ratio for black and white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
  });

  it('accepts the default theme', () => {
    expect(contrastRatio('#0a1626', '#86c7ed')).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it('rejects invalid colors', () => {
    expect(contrastRatio('no-es-un-color', '#ffffff')).toBe(0);
  });
});
