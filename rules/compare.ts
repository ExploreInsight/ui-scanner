export interface CompareOptions {
  expected: string | RegExp;
  actual: string | null;
  tolerance?: number;
}

function parsePxValue(value: string): number | null {
  const match = value.match(/^(-?\d+\.?\d*)px$/);
  return match ? parseFloat(match[1]) : null;
}

function compareExact(expected: string, actual: string | null): boolean {
  return actual !== null && actual === expected;
}

function compareRegex(expected: RegExp, actual: string | null): boolean {
  return actual !== null && expected.test(actual);
}

function compareTolerance(expected: string, actual: string | null, tolerance: number): boolean {
  if (actual === null) return false;

  const expectedPx = parsePxValue(expected);
  const actualPx = parsePxValue(actual);

  if (expectedPx !== null && actualPx !== null) {
    return Math.abs(actualPx - expectedPx) <= tolerance;
  }

  return compareExact(expected, actual);
}

export function compareValues(options: CompareOptions): boolean {
  const { expected, actual, tolerance } = options;

  if (tolerance !== undefined && typeof expected === "string") {
    return compareTolerance(expected, actual, tolerance);
  }

  if (expected instanceof RegExp) {
    return compareRegex(expected, actual);
  }

  return compareExact(expected as string, actual);
}
