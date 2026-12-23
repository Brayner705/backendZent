import { formatMaskedAmount, isPositiveAmount, parseMaskedAmount, round2 } from './money';

describe('money utils', () => {
  it('parses es-VE masked amounts', () => {
    expect(parseMaskedAmount('1.234,56')).toBe(1234.56);
    expect(parseMaskedAmount('10.000')).toBe(10000);
    expect(parseMaskedAmount('0,5')).toBe(0.5);
  });

  it('accepts numbers and rejects invalid values', () => {
    expect(parseMaskedAmount(12.345)).toBe(12.35);
    expect(Number.isNaN(parseMaskedAmount('abc'))).toBeTrue();
    expect(Number.isNaN(parseMaskedAmount(''))).toBeTrue();
    expect(Number.isNaN(parseMaskedAmount(null))).toBeTrue();
  });

  it('rounds to two decimals and validates positive amounts', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(isPositiveAmount(0.01)).toBeTrue();
    expect(isPositiveAmount(0)).toBeFalse();
    expect(isPositiveAmount(-1)).toBeFalse();
    expect(isPositiveAmount(Number.NaN)).toBeFalse();
  });

  it('formats numbers for masked inputs and round-trips them', () => {
    expect(formatMaskedAmount(1234.5)).toBe('1.234,5');
    expect(formatMaskedAmount(800)).toBe('800');
    expect(formatMaskedAmount(0.5)).toBe('0,5');
    expect(parseMaskedAmount(formatMaskedAmount(1234.56))).toBe(1234.56);
  });
});
