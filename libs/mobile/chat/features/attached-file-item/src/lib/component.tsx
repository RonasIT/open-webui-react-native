import { Fragment, ReactElement, useRef } from 'react';
import { ltrTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AppModalHandle, AppPressableProps, AttachedItem } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { FileData } from '@open-webui-react-native/shared/data-access/common';
import { FileInfoModal } from './components';

interface AttachedFileItemProps {
  file: FileData;
  subtitle: string;
  onDeleteFilePress?: (id: string) => void;
  isLoading?: boolean;
  hasError?: boolean;
  className?: AppPressableProps['className'];
}

export function AttachedFileItem({
  file,
  subtitle,
  onDeleteFilePress,
  isLoading,
  hasError,
  className,
}: AttachedFileItemProps): ReactElement {
  const modalRef = useRef<AppModalHandle>(null);

  const handleFilePress = (): void => {
    modalRef.current?.open();
  };

  return (
    <Fragment>
      <AttachedItem
        title={file.filename}
        titleStyle={ltrTextStyle}
        subTitle={subtitle}
        iconName='file'
        className={className}
        isLoading={isLoading}
        hasError={hasError}
        onPress={handleFilePress}
        onDeletePress={onDeleteFilePress ? () => onDeleteFilePress(file.id) : undefined}
      />
      <FileInfoModal file={file} modalRef={modalRef} />
    </Fragment>
  );
}
