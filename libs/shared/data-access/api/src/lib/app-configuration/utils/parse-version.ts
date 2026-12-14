export const parseVersion = (version?: string): Array<number> | null => {
  const match = version?.match(/^v?(\d+)\.(\d+)\.(\d+)/);

  return match ? match.slice(1).map(Number) : null;
};

export const isParsedVersionAtLeast = (version: Array<number>, target: Array<number>): boolean => {
  const index = version.findIndex((part, partIndex) => part !== target[partIndex]);

  return index === -1 || version[index] > target[index];
};
