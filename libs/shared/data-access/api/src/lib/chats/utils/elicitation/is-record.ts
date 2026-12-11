export type RawRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is RawRecord => typeof value === 'object' && value !== null;
