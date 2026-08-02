export interface CompareOptions {
  expected: string | RegExp;
  actual: string | null;
  tolerance?: number;
}

function parsePxValue(value: string): number | null {
  const match = value.match(/^(-?\d+\.?\d*)px$/)
  return match && match[1] !== undefined ? parseFloat(match[1]) : null
}

function compareExact(expected: string, actual: string | null): boolean {
  return actual !== null && actual === expected;
}

function compareRegexObject(expected: RegExp, actual: string | null): boolean {
  return actual !== null && expected.test(actual);
}

function compareRegexString(expected: string, actual: string | null): boolean {
  if (actual === null) return false;
  try {
    return new RegExp(expected).test(actual);
  } catch {
    return false;
  }
}

function compareTolerance(
  expected: string,
  actual: string | null,
  tolerance: number,
): boolean {
  if (actual === null) return false;

  const expectedPx = parsePxValue(expected);
  const actualPx = parsePxValue(actual);

  if (expectedPx !== null && actualPx !== null) {
    return Math.abs(actualPx - expectedPx) <= tolerance;
  }

  return compareExact(expected, actual);
}

const REGEX_HINT = /\\[dwsbnrtDSWBNRT]|^\^.*\$$|[\[\]\(\)\|]/;

function looksLikeRegex(value: string): boolean {
  return REGEX_HINT.test(value);
}

export function compareValues(options: CompareOptions): boolean {
  const { expected, actual, tolerance } = options;

  if (expected instanceof RegExp) {
    return compareRegexObject(expected, actual);
  }

  if (looksLikeRegex(expected)) {
    return compareRegexString(expected, actual);
  }

  if (tolerance !== undefined) {
    return compareTolerance(expected, actual, tolerance);
  }

  return compareExact(expected, actual);
}
