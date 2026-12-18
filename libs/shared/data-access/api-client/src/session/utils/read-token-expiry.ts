// NOTE: Seconds since the epoch, from the token's own `exp`. Only the client reads it: the server checks the signature.
export const readTokenExpiry = (token: string): number | undefined => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')));

    return typeof exp === 'number' ? exp : undefined;
  } catch {
    return undefined;
  }
};
