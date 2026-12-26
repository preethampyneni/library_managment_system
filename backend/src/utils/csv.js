const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvValue(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  const safe = FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  if (safe.includes('"') || safe.includes(',') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsvRow(values) {
  return `${values.map(sanitizeCsvValue).join(',')}\n`;
}
