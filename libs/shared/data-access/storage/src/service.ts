import { Platform } from 'react-native';
import { MMKV } from 'react-native-mmkv';
import { StorageItem } from './models';

export const storage = new MMKV({
  id: 'mobile',
  // If we need more security, we can use EAS secret variables here
  encryptionKey: Platform.OS === 'web' ? undefined : 'mobile',
});

class AppStorageService {
  public token = new StorageItem('token', storage);
  // NOTE: Open WebUI 0.14.2+ renews a native session only with this token; `sessionService` owns it.
  public refreshToken = new StorageItem('refreshToken', storage);
  // NOTE: The id of a renewal whose answer was lost: the same token is sent again only with the same id, or the server
  // takes it for a stolen token and ends the session.
  public refreshRequestId = new StorageItem('refreshRequestId', storage);
  // NOTE: When the token expires, in seconds of this device's clock, which may differ from the server's.
  public tokenExpiresAt = new StorageItem('tokenExpiresAt', storage);
  // NOTE: The Cloudflare Access pass with its server, as JSON; `authState$.accessPass` owns it.
  public accessPass = new StorageItem('accessPass', storage);
  // NOTE: The custom request headers with their server, as JSON; `authState$.customHeaders` owns it.
  public customHeaders = new StorageItem('customHeaders', storage);
  public apiUrl = new StorageItem('apiUrl', storage);
  // NOTE: The sign-in mode last used on each server, as JSON keyed by the API URL; kept across sign-outs.
  public signInModes = new StorageItem('signInModes', storage);
  public locale = new StorageItem('locale', storage);
  public markdownRenderer = new StorageItem('markdownRenderer', storage);
  public hapticFeedback = new StorageItem('hapticFeedback', storage);
  public createdChatsIds = new StorageItem('createdChatsIds', storage);
  // NOTE: New chats counted for the one-time support sheet; the counter starts when the key is first written.
  public newChatsCount = new StorageItem('newChatsCount', storage);
  // NOTE: Last chat the counter already counted, so a relaunch restoring its new-chat screen
  // (the first reply is already finished there) does not count the same chat again.
  public supportSheetLastCountedChatId = new StorageItem('supportSheetLastCountedChatId', storage);
  public supportSheetShownAt = new StorageItem('supportSheetShownAt', storage);
  public hasTipped = new StorageItem('hasTipped', storage);
  public storeReviewFirstTriggeredAt = new StorageItem('storeReviewFirstTriggeredAt', storage);
  public storeReviewNextAttemptAt = new StorageItem('storeReviewNextAttemptAt', storage);
  public localDbWipePending = new StorageItem('localDbWipePending', storage);
}

export const appStorageService = new AppStorageService();
