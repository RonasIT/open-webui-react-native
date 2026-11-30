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
  // NOTE: When the token expires, in seconds (Open WebUI's `expires_at`); empty for a token that never expires.
  public tokenExpiresAt = new StorageItem('tokenExpiresAt', storage);
  // NOTE: The Cloudflare Access pass with its server, as JSON; `authState$.accessPass` owns it.
  public accessPass = new StorageItem('accessPass', storage);
  public apiUrl = new StorageItem('apiUrl', storage);
  public locale = new StorageItem('locale', storage);
  public markdownRenderer = new StorageItem('markdownRenderer', storage);
  public hapticFeedback = new StorageItem('hapticFeedback', storage);
  public createdChatsIds = new StorageItem('createdChatsIds', storage);
  public storeReviewFirstTriggeredAt = new StorageItem('storeReviewFirstTriggeredAt', storage);
  public storeReviewNextAttemptAt = new StorageItem('storeReviewNextAttemptAt', storage);
  public localDbWipePending = new StorageItem('localDbWipePending', storage);
}

export const appStorageService = new AppStorageService();
