export const persistStorageConfig = {
  mmkvStorageID: 'react-query-cache',
  // NOTE: Offline, the app configuration, models and settings come only from this cache.
  maxAge: 1000 * 60 * 60 * 24 * 30,
};
