import { sessionApiConfig } from '../config';

export const isSsoSignInRedirect = (url: string): boolean => url.startsWith(sessionApiConfig.redirectUri);
