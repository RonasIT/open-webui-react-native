import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import dayjs, { Dayjs } from 'dayjs';
import 'dayjs/locale/ar';
import indonesianLocale from 'dayjs/locale/id';
import koreanLocale from 'dayjs/locale/ko';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import { values } from 'lodash';
import { LanguageCode } from '@open-webui-react-native/shared/utils/config';
import { DateTimeFormat } from './enums';

dayjs.extend(isSameOrAfter);

const dateFormats: Partial<Record<string, ILocale['formats']>> = {
  [LanguageCode.INDONESIAN]: indonesianLocale.formats,
  [LanguageCode.KOREAN]: koreanLocale.formats,
};

const arabicLocale = dayjs.Ls[LanguageCode.ARABIC];

// NOTE: dayjs/locale/ar treats 12 as AM; noon must be PM.
if (arabicLocale) {
  const localeWithFixedMeridiem = {
    ...arabicLocale,
    meridiem: (hour: number): string => (hour >= 12 ? 'م' : 'ص'),
  };

  dayjs.locale(LanguageCode.ARABIC, localeWithFixedMeridiem, true);
}

export function formatDateTime(
  rawDateTime: Dayjs | number | string,
  format: 'relative' | 'relative-time' | 'chat-relative-time' | DateTimeFormat,
): string {
  let dateTime: Dayjs;

  if (dayjs.isDayjs(rawDateTime)) {
    dateTime = rawDateTime;
  } else if (typeof rawDateTime === 'number') {
    // If the number is greater than 1e10, then it is milliseconds, otherwise it is seconds
    dateTime = rawDateTime > 1e10 ? dayjs(rawDateTime) : dayjs.unix(rawDateTime);
  } else {
    dateTime = dayjs(rawDateTime);
  }

  const formats = dateFormats[i18n.locale];
  const dayjsLocale = formats || i18n.locale === LanguageCode.ARABIC ? i18n.locale : LanguageCode.ENGLISH;
  const timeFormat = formats?.LT ?? 'h:mm A';

  if ((values(DateTimeFormat) as Array<string>).includes(format)) {
    return dateTime.locale(dayjsLocale).format(format);
  } else {
    const now = dayjs();

    switch (format) {
      case 'relative': {
        const startOfToday = now.startOf('day');
        const startOfYesterday = startOfToday.subtract(1, 'day');
        const startOf7DaysAgo = startOfToday.subtract(7, 'day');
        const startOf30DaysAgo = startOfToday.subtract(30, 'day');

        switch (true) {
          case dateTime.isSameOrAfter(startOfToday):
            return i18n.t('SHARED.DATES.TEXT_TODAY');

          case dateTime.isSameOrAfter(startOfYesterday):
            return i18n.t('SHARED.DATES.TEXT_YESTERDAY');

          case dateTime.isSameOrAfter(startOf7DaysAgo):
            return i18n.t('SHARED.DATES.TEXT_LAST_DAYS', { days: 7, count: 7 });

          case dateTime.isSameOrAfter(startOf30DaysAgo):
            return i18n.t('SHARED.DATES.TEXT_LAST_DAYS', { days: 30, count: 30 });

          default:
            return dateTime.locale(dayjsLocale).format('MMMM');
        }
      }

      case 'relative-time': {
        const startOfToday = now.startOf('day');
        const startOfYesterday = startOfToday.subtract(1, 'day');
        const timeString = dateTime.locale(dayjsLocale).format(timeFormat);

        switch (true) {
          case dateTime.isSameOrAfter(startOfToday):
            return `${i18n.t('SHARED.DATES.TEXT_TODAY_TIME', { time: timeString })}`;

          case dateTime.isSameOrAfter(startOfYesterday):
            return `${i18n.t('SHARED.DATES.TEXT_YESTERDAY_TIME', { time: timeString })}`;

          default:
            return dateTime.locale(dayjsLocale).format(formats?.LL ?? DateTimeFormat.DATE_RELATIVE);
        }
      }

      case 'chat-relative-time': {
        const startOfToday = now.startOf('day');
        const startOfYesterday = startOfToday.subtract(1, 'day');
        const timeString = dateTime.locale(dayjsLocale).format(timeFormat);

        switch (true) {
          case dateTime.isSameOrAfter(startOfToday):
            return `${i18n.t('SHARED.DATES.TEXT_TODAY_TIME', { time: timeString })}`;

          case dateTime.isSameOrAfter(startOfYesterday):
            return `${i18n.t('SHARED.DATES.TEXT_YESTERDAY_TIME', { time: timeString })}`;

          default: {
            const dateFormat = formats?.L ?? DateTimeFormat.DATE_SLASH;

            return `${dateTime.locale(dayjsLocale).format(dateFormat)} ${i18n.t('SHARED.DATES.TEXT_AT_TIME', { time: timeString })}`;
          }
        }
      }
    }
  }

  return dateTime.locale(dayjsLocale).format(DateTimeFormat.DATE_SLASH);
}
