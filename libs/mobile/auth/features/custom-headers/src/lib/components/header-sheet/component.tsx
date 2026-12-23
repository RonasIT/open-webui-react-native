import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, Ref, useImperativeHandle, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ltrLayoutTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppBottomSheet,
  AppBottomSheetKeyboardAwareScrollView,
  FormFloatedLabelInput,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { CustomHeader } from '@open-webui-react-native/shared/data-access/auth';
import { CustomHeaderFormSchema } from '../../forms';

export type HeaderSheetMethods = {
  add: (name?: string) => void;
  edit: (header: CustomHeader) => void;
};

interface HeaderSheetProps {
  headers: Array<CustomHeader>;
  // NOTE: `editedName` is the name the header had before the edit; it is undefined for a new header.
  onSave: (header: CustomHeader, editedName?: string) => void;
  ref?: Ref<HeaderSheetMethods>;
}

export function HeaderSheet({ headers, onSave, ref }: HeaderSheetProps): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS.HEADER_SHEET');
  const { bottom } = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  const nameInputRef = useRef<TextInputInstance>(null);

  const [editedName, setEditedName] = useState<string>();

  const takenNames = headers.map(({ name }) => name).filter((name) => name !== editedName);

  const { control, handleSubmit, reset } = useForm({
    defaultValues: new CustomHeaderFormSchema().formValues,
    resolver: yupResolver(CustomHeaderFormSchema.validationSchema({ takenNames })),
  });

  useImperativeHandle(ref, () => ({
    add: (name) => {
      reset(new CustomHeaderFormSchema({ name }).formValues);
      sheetRef.current?.present();
    },
    edit: (header) => {
      setEditedName(header.name);
      reset(new CustomHeaderFormSchema(header).formValues);
      sheetRef.current?.present();
    },
  }));

  // NOTE: Autofocus on mount scrolls the sheet to an incorrect position, so the input takes focus once it is open.
  const handleOpen = (): void => nameInputRef.current?.focus();

  const handleDismiss = (): void => {
    setEditedName(undefined);
    reset(new CustomHeaderFormSchema().formValues);
  };

  const handleConfirmPress = handleSubmit((values) => {
    onSave(values, editedName);
    sheetRef.current?.close();
  });

  return (
    <AppBottomSheet
      isModal
      ref={sheetRef}
      isScrollable
      snapPoints={['100%']}
      onOpen={handleOpen}
      onDismiss={handleDismiss}
      content={
        <View className='flex-1 bg-background-primary'>
          <SheetHeader
            title={translate(editedName === undefined ? 'TEXT_ADD_TITLE' : 'TEXT_EDIT_TITLE')}
            onGoBack={() => sheetRef.current?.close()}
            onConfirmPress={handleConfirmPress}
          />
          <AppBottomSheetKeyboardAwareScrollView>
            <View className='pt-8 gap-16' style={{ paddingBottom: bottom + 24 }}>
              <FormFloatedLabelInput
                name='name'
                control={control}
                inputRef={nameInputRef}
                label={translate('LABEL_NAME')}
                placeholder={translate('PLACEHOLDER_NAME')}
                style={ltrLayoutTextStyle}
                autoCapitalize='none'
                autoCorrect={false}
              />
              <FormFloatedLabelInput
                name='value'
                control={control}
                isPassword
                label={translate('LABEL_VALUE')}
                placeholder={translate('PLACEHOLDER_VALUE')}
                style={ltrLayoutTextStyle}
                autoCapitalize='none'
                autoCorrect={false}
                autoComplete='off'
                textContentType='none'
              />
            </View>
          </AppBottomSheetKeyboardAwareScrollView>
        </View>
      }
    />
  );
}
