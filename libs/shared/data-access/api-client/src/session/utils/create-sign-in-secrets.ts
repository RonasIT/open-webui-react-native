import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync, getRandomBytes } from 'expo-crypto';

export interface SignInSecrets {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
}

const toBase64Url = (base64: string): string => base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const createRandomString = (): string => toBase64Url(btoa(String.fromCharCode(...getRandomBytes(32))));

// NOTE: PKCE: the server gets only the SHA-256 of the verifier now and the verifier itself at the exchange, so a
// code read from the URL is useless to anyone else.
export const createSignInSecrets = async (): Promise<SignInSecrets> => {
  const codeVerifier = createRandomString();
  const codeChallenge = await digestStringAsync(CryptoDigestAlgorithm.SHA256, codeVerifier, {
    encoding: CryptoEncoding.BASE64,
  });

  return { state: createRandomString(), codeVerifier, codeChallenge: toBase64Url(codeChallenge) };
};
