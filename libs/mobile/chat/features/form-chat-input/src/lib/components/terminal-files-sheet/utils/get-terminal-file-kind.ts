import { TerminalFile } from '@open-webui-react-native/shared/data-access/api';
import { terminalFilesSheetConfig } from '../config';
import { TerminalFileKind } from '../enums';

const { imageExtensions, textExtensions, textFileNames, maxTextFileSize } = terminalFilesSheetConfig;

// NOTE: A larger text file goes to the share sheet, since the viewer loads the whole file; a file the Terminal sends
// no size for opens as text.
export const getTerminalFileKind = ({ name, size }: TerminalFile): TerminalFileKind => {
  const fileName = name.toLowerCase();
  const extension = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.') + 1) : '';

  if (imageExtensions.includes(extension)) {
    return TerminalFileKind.IMAGE;
  }

  const isText = textExtensions.includes(extension) || textFileNames.includes(fileName);

  return isText && (size ?? 0) <= maxTextFileSize ? TerminalFileKind.TEXT : TerminalFileKind.OTHER;
};
