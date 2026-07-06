
/**
 * Rebases all values to 100 at the first available value.
 * Returns null where original value is null.
 */
export function rebaseToHundred(values: (number | null)[]): (number | null)[] {
  let baseValue: number | null = null;
  for (const v of values) {
    if (v !== null) { baseValue = v; break; }
  }
  if (baseValue === null || baseValue === 0) return values.map(() => null);

  return values.map(v => v === null ? null : (v / baseValue!) * 100);
}

/**
 * Normalizes values to 0–100 scale (min-max normalization).
 */
export function minMaxNormalize(values: (number | null)[]): (number | null)[] {
  const validVals = values.filter((v): v is number => v !== null);
  if (validVals.length === 0) return values;

  const min = Math.min(...validVals);
  const max = Math.max(...validVals);
  const range = max - min;
  if (range === 0) return values.map(v => v === null ? null : 50);

  return values.map(v => v === null ? null : ((v - min) / range) * 100);
}

/**
 * Aligns two period arrays and returns a combined sorted list.
 */
export function alignPeriods(periodsA: string[], periodsB: string[]): string[] {
  const combined = new Set([...periodsA, ...periodsB]);
  return Array.from(combined).sort();
}
