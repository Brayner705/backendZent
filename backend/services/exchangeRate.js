const CACHE_TTL_MS = 10 * 60 * 1000;

const RATE_URLS = {
  bcv: 'https://ve.dolarapi.com/v1/dolares/oficial',
  paralelo: 'https://ve.dolarapi.com/v1/dolares/paralelo',
};

let cache = null;

const fetchRate = async (url) => {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = await response.json();
  const value = Number(data?.promedio);

  if (!Number.isFinite(value) || value <= 0) throw new Error('Tasa inválida');

  return value;
};

/**
 * Tasas oficial y paralelo con caché de 10 minutos.
 * Se consulta desde el servidor para evitar el bloqueo CORS del navegador y
 * para que los pagos usen una tasa que el cliente no puede manipular.
 */
export const getExchangeRates = async () => {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.payload;
  }

  const [bcv, paralelo] = await Promise.all([
    fetchRate(RATE_URLS.bcv),
    fetchRate(RATE_URLS.paralelo),
  ]);

  const payload = { bcv, paralelo, updatedAt: new Date().toISOString() };
  cache = { payload, fetchedAt: Date.now() };

  return payload;
};

/** Solo la tasa oficial BCV, usada para convertir pagos en bolívares. */
export const getBcvRate = async () => (await getExchangeRates()).bcv;
