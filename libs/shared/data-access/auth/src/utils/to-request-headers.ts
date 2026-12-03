import type { CustomHeader } from '../state';

export const toRequestHeaders = (headers: Array<CustomHeader>): Record<string, string> =>
  Object.fromEntries(headers.map(({ name, value }) => [name, value]));
