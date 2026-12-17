/**
 * Checks if a number has at most 2 decimal places.
 * Uses toFixed(10) to handle floating-point representation issues.
 * @param {number} value - The number to check
 * @returns {boolean} True if value has at most 2 decimal places
 */
export const hasMaxTwoDecimals = (value) => {
  const str = value.toFixed(10).replace(/\.?0+$/, '');
  const decimalIndex = str.indexOf('.');
  if (decimalIndex === -1) return true;
  return str.length - decimalIndex - 1 <= 2;
};