export const queryClientConfig = {
  // NOTE: Must be same of higher then persistStorageConfig.maxAge
  gcTime: 1000 * 60 * 60 * 24 * 30, // 30 days
  refetchOnMountTimeout: 5 * 60 * 1000, // 5m
};
