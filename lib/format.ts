/**
 * Formato de moneda: guaraníes (Gs.), sin decimales y con punto como
 * separador de miles. El backend ya responde así; esto es una red de
 * seguridad por si el modelo escribe "$10000.0" en su respuesta.
 */
const gsFormatter = new Intl.NumberFormat('es-PY', { maximumFractionDigits: 0 });

export function formatGuaranies(value: number): string {
  return `Gs. ${gsFormatter.format(Math.round(value))}`;
}

/** "10.000" o "1,234,567" -> separadores de miles; "10000.0" -> decimal. */
function parseAmount(raw: string): number {
  const hasThousands = /^\d{1,3}([.,]\d{3})+$/.test(raw);
  return hasThousands ? Number(raw.replace(/[.,]/g, '')) : Number(raw.replace(',', '.'));
}

/** Reemplaza montos escritos con "$" por guaraníes: "$10000.0" -> "Gs. 10.000". */
export function normalizeCurrency(text: string): string {
  return text.replace(/\$\s?(\d+(?:[.,]\d+)*)/g, (_match, amount: string) => {
    const value = parseAmount(amount);
    return Number.isFinite(value) ? formatGuaranies(value) : _match;
  });
}
