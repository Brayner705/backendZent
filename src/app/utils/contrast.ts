const parseHex = (hex: string) => {
  let value = hex.trim().replace('#', '');

  if (value.length === 3) {
    value = value
      .split('')
      .map((char) => char + char)
      .join('');
  }

  if (value.length === 8) value = value.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(value)) return null;

  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
};

const channel = (component: number) => {
  const value = component / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const rgb = parseHex(hex);
  if (!rgb) return null;

  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
};

/**
 * Ratio de contraste WCAG entre dos colores hex.
 * Devuelve 0 si alguno de los colores no es válido.
 */
export const contrastRatio = (first: string, second: string): number => {
  const a = luminance(first);
  const b = luminance(second);

  if (a === null || b === null) return 0;

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

/** Mínimo AA para texto normal. */
export const MIN_CONTRAST = 4.5;
