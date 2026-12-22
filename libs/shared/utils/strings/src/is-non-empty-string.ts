export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim());
