import {
  AttachedChat,
  AttachedFile,
  AttachedImage,
  AttachedKnowledgeCollection,
  AttachedWebpage,
} from '@open-webui-react-native/shared/data-access/common';
import type { ChatCompletionOutputFileType } from '@open-webui-react-native/shared/data-access/websocket';

export type MessageFile =
  | AttachedFile
  | AttachedImage
  | AttachedKnowledgeCollection
  | AttachedChat
  | AttachedWebpage
  | ({ type: `${ChatCompletionOutputFileType.AUDIO | ChatCompletionOutputFileType.DATA}` } & Record<string, unknown>);
