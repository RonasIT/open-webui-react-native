import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import { alertService } from '@open-webui-react-native/shared/data-access/alert-service';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { storeReviewService } from '@open-webui-react-native/shared/utils/store-review-service';
import { storeReviewConfig } from '../config';
import { getNextOffsetWeeks } from './get-next-offset-weeks';

const { weekInMs, initialIntervalsWeeks, feedbackAlertStartOffsetWeeks } = storeReviewConfig;

const showFeedbackAlert = (onSupportUs: () => void): void => {
  alertService.show({
    title: i18n.t('CHAT.FEEDBACK_ALERT.TEXT_TITLE'),
    message: i18n.t('CHAT.FEEDBACK_ALERT.TEXT_MESSAGE'),
    buttons: [
      {
        text: i18n.t('CHAT.FEEDBACK_ALERT.BUTTON_RATE_APP'),
        onPress: (): void => {
          void storeReviewService.openStoreReview();
        },
      },
      { text: i18n.t('CHAT.FEEDBACK_ALERT.BUTTON_SUPPORT_US'), onPress: onSupportUs },
      { text: i18n.t('CHAT.FEEDBACK_ALERT.BUTTON_MAYBE_LATER'), style: 'cancel' },
    ],
  });
};

export const requestFeedback = async (chatId: string, onSupportUs: () => void): Promise<void> => {
  const date = Date.now();
  const firstTriggeredAt = Number(appStorageService.storeReviewFirstTriggeredAt.get());

  // First time triggering the store review request
  if (!firstTriggeredAt) {
    const createdChatsIdsString = appStorageService.createdChatsIds.get();
    const createdChatsIds = createdChatsIdsString ? createdChatsIdsString.split(',') : [];

    if (createdChatsIds.length < 2) {
      if (!createdChatsIds.includes(chatId)) {
        // If amount of created chats is less than 2, we just add the current chatId to the list of created chats
        appStorageService.createdChatsIds.set(`${createdChatsIds.length ? createdChatsIds + ',' : ''}` + chatId);
      }

      return;
    }

    await storeReviewService.requestStoreReview();

    appStorageService.storeReviewFirstTriggeredAt.set(String(date));
    appStorageService.storeReviewNextAttemptAt.set(String(date + initialIntervalsWeeks[0] * weekInMs));

    return;
  }

  const nextAttemptAt = Number(appStorageService.storeReviewNextAttemptAt.get()) || firstTriggeredAt;

  if (date < nextAttemptAt) {
    return;
  }

  const currentOffsetWeeks = Math.round((nextAttemptAt - firstTriggeredAt) / weekInMs);

  if (currentOffsetWeeks >= feedbackAlertStartOffsetWeeks) {
    showFeedbackAlert(onSupportUs);
  } else {
    await storeReviewService.requestStoreReview();
  }

  const nextOffsetWeeks = getNextOffsetWeeks(currentOffsetWeeks);

  appStorageService.storeReviewNextAttemptAt.set(String(firstTriggeredAt + nextOffsetWeeks * weekInMs));
};
