// NOTE: The client only reads the claims: the server checks the signature.
export const readTokenClaim = (token: string, claim: 'exp' | 'iat'): number | undefined => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const value = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')))[claim];

    return typeof value === 'number' ? value : undefined;
  } catch {
    return undefined;
  }
};
