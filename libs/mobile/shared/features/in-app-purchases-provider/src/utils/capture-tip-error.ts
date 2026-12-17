import * as Sentry from '@sentry/react-native';

// NOTE: The cause is a fresh error with only the original message and code, so no property of the
// store error — above all a purchase token — ever reaches Sentry.
export function captureTipError(message: string, error: unknown, purchaseToken?: string | null): void {
  if (error === undefined) {
    Sentry.captureException(new Error(message));

    return;
  }

  const originalMessage = error instanceof Error ? error.message : String(error);
  const sanitizedMessage = purchaseToken ? originalMessage.split(purchaseToken).join('[redacted]') : originalMessage;
  const code = error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined;
  const cause = new Error(code ? `[${String(code)}] ${sanitizedMessage}` : sanitizedMessage);

  Sentry.captureException(Object.assign(new Error(message), { cause }));
}
