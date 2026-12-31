import { observable, Observable } from '@legendapp/state';

// NOTE: Shared photos wait here until the new-chat composer mounts and attaches them: the photo
// can arrive while the person is signed out or on another screen, and the shared files the
// system keeps are deleted once the payloads are cleared, so the URIs have to be held themselves.
export const pendingSharedImagesState$: Observable<Array<string>> = observable<Array<string>>([]);

// NOTE: Counts the shares being attached right now. The shared files are deleted only when it drops
// to zero: clearing removes every share's files, also those another pass has not read yet.
export const attachingSharesCountState$: Observable<number> = observable(0);
