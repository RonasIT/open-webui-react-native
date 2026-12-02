import { computed } from '@legendapp/state';
import { authState$ } from './state';

// NOTE: One leaf for React and the socket: any change to bound server, header names, or values.
export const customHeadersSignature$ = computed(() => JSON.stringify(authState$.customHeaders.get()));