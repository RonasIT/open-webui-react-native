import { Observable, observable } from '@legendapp/state';

interface MfaState {
  challengeToken?: string;
  recoveryCodes?: Array<string>;
  sessionToken?: string;
  sessionExpiresAt?: number | null;
}

export const mfaState$: Observable<MfaState> = observable<MfaState>({});
