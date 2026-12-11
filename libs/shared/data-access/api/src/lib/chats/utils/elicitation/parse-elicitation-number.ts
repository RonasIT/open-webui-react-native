const INTEGER_PATTERN = /^-?\d+$/;
const DECIMAL_PATTERN = /^-?(\d+[.,]?\d*|[.,]\d+)$/;
const THOUSANDS_GROUP_PATTERN = /,\d{3}$/;

// NOTE: `Number()` alone accepts '1e3' and '0x10', so the text is checked first. A decimal pad types
// the decimal separator of the phone's language, a comma in some of them. `undefined` is an empty or
// an invalid text. A comma followed by exactly three digits ('1,000') reads as a thousands separator in
// many languages, but as a decimal point here it would silently send 1, so it is refused.
export function parseElicitationNumber(text: string, isInteger: boolean): number | undefined {
  const trimmedText = text.trim();

  if (!(isInteger ? INTEGER_PATTERN : DECIMAL_PATTERN).test(trimmedText) || THOUSANDS_GROUP_PATTERN.test(trimmedText)) {
    return undefined;
  }

  const number = Number(trimmedText.replace(',', '.'));

  return Number.isFinite(number) ? number : undefined;
}
