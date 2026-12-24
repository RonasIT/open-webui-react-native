import { TransformFnParams, TransformationType } from 'class-transformer';
import dayjs, { Dayjs } from 'dayjs';

// NOTE: BaseEntity reads Unix seconds as milliseconds and writes Dayjs dates as ISO strings.
export function transformChatTimestamp({ value, type }: TransformFnParams): Dayjs | number | null | undefined {
  if (value == null) {
    return value;
  }

  if (type === TransformationType.CLASS_TO_PLAIN) {
    return typeof value === 'number' ? value : dayjs(value).unix();
  }

  return dayjs.unix(dayjs.isDayjs(value) ? value.valueOf() : value);
}
