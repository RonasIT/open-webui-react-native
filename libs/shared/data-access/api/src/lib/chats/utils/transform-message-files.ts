import { instanceToPlain, plainToInstance, TransformFnParams, TransformationType } from 'class-transformer';
import {
  AttachedChat,
  AttachedFile,
  AttachedImage,
  AttachedKnowledgeCollection,
  AttachedWebpage,
  FileType,
} from '@open-webui-react-native/shared/data-access/common';
import { MessageFile } from '../types';

const messageFileTransformOptions = { excludeExtraneousValues: true, enableImplicitConversion: true };

const toMessageFile = (file: Record<string, unknown>): MessageFile | Record<string, unknown> => {
  switch (file.type) {
    case FileType.FILE:
      return plainToInstance(AttachedFile, file, messageFileTransformOptions);
    case FileType.IMAGE:
      return plainToInstance(AttachedImage, file, messageFileTransformOptions);
    case FileType.COLLECTION:
      return plainToInstance(AttachedKnowledgeCollection, file, messageFileTransformOptions);
    case FileType.CHAT:
      return plainToInstance(AttachedChat, file, messageFileTransformOptions);
    case FileType.TEXT:
      return plainToInstance(AttachedWebpage, file, messageFileTransformOptions);
    default:
      return file;
  }
};

// NOTE: Files the app does not model (`audio`, `data`, …) must stay plain objects: converting every
// file to AttachedImage rewrote its `type` to `image`, including in the cache.
export const transformMessageFiles = ({
  value,
  type,
}: TransformFnParams): Array<MessageFile | Record<string, unknown>> => {
  if (!Array.isArray(value)) {
    return value;
  }

  if (type === TransformationType.PLAIN_TO_CLASS) {
    return value.map((file: Record<string, unknown>) => (file?.constructor === Object ? toMessageFile(file) : file));
  }

  return value.map((file: MessageFile | Record<string, unknown>) =>
    file?.constructor && file.constructor !== Object ? instanceToPlain(file) : file,
  );
};
