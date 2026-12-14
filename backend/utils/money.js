/**
 * Utilidades para trabajar con importes.
 *
 * El frontend usa la máscara `separator.2` con "." como separador de miles y
 * "," como separador decimal, y ngx-mask entrega el valor como string
 * ("1.234,56"). Estas funciones normalizan cualquier entrada a un number
 * redondeado a 2 decimales y rechazan valores no numéricos.
 */

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Convierte un importe recibido por la API a number.
 * Acepta numbers y strings en formato es-VE ("1.234,56") o JSON ("1234.56").
 * Devuelve NaN si el valor no es un importe válido.
 */
export const parseAmount = (value) => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? round2(value) : NaN;
  }

  if (typeof value !== 'string') return NaN;

  let normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return NaN;

  if (normalized.includes(',')) {
    // Formato es-VE: los puntos son de miles y la coma es decimal.
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes('.')) {
    // Sin coma, un punto seguido de grupos de 3 dígitos se interpreta como
    // separador de miles ("1.234" -> 1234). Si no, es decimal ("1234.56").
    const parts = normalized.split('.');
    const looksLikeThousands =
      parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3);

    if (looksLikeThousands) normalized = normalized.replace(/\./g, '');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? round2(parsed) : NaN;
};

export const isPositiveAmount = (value) => Number.isFinite(value) && value > 0;

/** Porcentaje entero entre 0 y 100, seguro ante división por cero. */
export const percentage = (part, total) => {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
};

/** Suma importes evitando arrastrar decimales binarios. */
export const addAmount = (a, b) => round2(Number(a) + Number(b));

/** Resta importes evitando arrastrar decimales binarios. */
export const subtractAmount = (a, b) => round2(Number(a) - Number(b));
