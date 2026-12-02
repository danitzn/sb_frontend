/**
 * Formato de moneda: guaraníes (Gs.), sin decimales y con punto como
 * separador de miles. El backend ya responde así; esto es una red de
 * seguridad por si el modelo escribe "$10000.0" en su respuesta.
 */
const gsFormatter = new Intl.NumberFormat('es-PY', { maximumFractionDigits: 0 });

export function formatGuaranies(value: number): string {
  return `Gs. ${gsFormatter.format(Math.round(value))}`;
}

/**
 * Interpreta un monto escrito de varias formas:
 * "10000.0", "10.000", "1,234,567", "10.000,50", "10,000.50".
 */
function parseAmount(raw: string): number {
  const lastDot = raw.lastIndexOf('.');
  const lastComma = raw.lastIndexOf(',');

  // Con ambos separadores, el último es el decimal.
  if (lastDot !== -1 && lastComma !== -1) {
    const decimalSep = lastDot > lastComma ? '.' : ',';
    const thousandsSep = decimalSep === '.' ? ',' : '.';
    return Number(raw.split(thousandsSep).join('').replace(decimalSep, '.'));
  }

  // Un solo tipo de separador: miles si hay varios o grupos de 3 dígitos.
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,]/g, ''));
  return Number(raw.replace(',', '.'));
}

/**
 * Deja los montos como "Gs. 10.000": reemplaza "$" por Gs., y quita los
 * decimales de montos escritos como "Gs. 10000.0" o "Gs 10.000,00".
 */
export function normalizeCurrency(text: string): string {
  return text.replace(/(?:\$|\bGs\.?)\s?(\d+(?:[.,]\d+)*)/gi, (match, amount: string) => {
    const value = parseAmount(amount);
    return Number.isFinite(value) ? formatGuaranies(value) : match;
  });
}
