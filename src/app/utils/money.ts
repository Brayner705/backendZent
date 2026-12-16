/**
 * Normaliza los importes que llegan de los inputs con máscara.
 *
 * La máscara `separator.2` usa "." como separador de miles y "," como
 * separador decimal, y entrega el valor como string ("1.234,56"). Si el valor
 * ya es un number se devuelve tal cual.
 */
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const parseMaskedAmount = (value: unknown): number => {
  if (typeof value === 'number') return round2(value);

  let normalized = String(value ?? '')
    .trim()
    .replace(/\s/g, '');
  if (!normalized) return NaN;

  normalized = normalized.replace(/\./g, '').replace(',', '.');

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? round2(parsed) : NaN;
};

export const isPositiveAmount = (value: number): boolean => Number.isFinite(value) && value > 0;
