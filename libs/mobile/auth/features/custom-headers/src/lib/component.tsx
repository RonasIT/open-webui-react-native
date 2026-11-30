import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, useRef } from 'react';
import {
  AppFlashList,
  AppHeader,
  AppScreen,
  AppText,
  IconButton,
  ListEmptyComponent,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { useBottomInset } from '@open-webui-react-native/mobile/shared/utils/use-bottom-inset';
import {
  authState$,
  CustomHeader,
  getServerCustomHeaders,
} from '@open-webui-react-native/shared/data-access/auth';
import { CloudflareAccessHint, CustomHeaderRow, CustomHeaderSheet, CustomHeaderSheetMethods } from './components';

interface CustomHeadersProps {
  serverUrl: string;
  onGoBack: () => void;
}

export function CustomHeaders({ serverUrl, onGoBack }: CustomHeadersProps): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS');
  const bottomInset = useBottomInset();

  const sheetRef = useRef<CustomHeaderSheetMethods>(null);

  const headers = useSelector(() => getServerCustomHeaders(serverUrl));

  const handleSave = (header: CustomHeader, editedName?: string): void =>
    authState$.saveCustomHeaders(
      serverUrl,
      editedName === undefined
        ? [...headers, header]
        : headers.map((item) => (item.name === editedName ? header : item)),
    );

  const handleDeletePress = ({ name }: CustomHeader): void =>
    authState$.saveCustomHeaders(
      serverUrl,
      headers.filter((item) => item.name !== name),
    );

  const renderItem = ({ item }: { item: CustomHeader }): ReactElement => (
    <CustomHeaderRow
      header={item}
      onEditPress={(header) => sheetRef.current?.edit(header)}
      onDeletePress={handleDeletePress}
    />
  );

  return (
    <AppScreen
      scrollDisabled
      noOutsideSpacing
      header={
        <AppHeader
          title={translate('TEXT_TITLE')}
          onGoBack={onGoBack}
          accessoryRight={<IconButton iconName='plusInCircle' onPress={() => sheetRef.current?.add()} />}
        />
      }>
      <AppFlashList
        data={headers}
        renderItem={renderItem}
        keyExtractor={(item) => item.name}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
        contentContainerClassName='px-content-offset'
        contentContainerStyle={{ paddingBottom: bottomInset }}
        ListHeaderComponent={
          <View className='gap-20 pt-16'>
            <AppText className='text-md-sm sm:text-md'>{translate('TEXT_DESCRIPTION')}</AppText>
            <CloudflareAccessHint headers={headers} onNamePress={(name) => sheetRef.current?.add(name)} />
            {headers.length > 0 && (
              <AppText className='text-sm-sm sm:text-sm text-text-secondary pt-20'>
                {translate('TEXT_HEADERS_IN_USE')}
              </AppText>
            )}
          </View>
        }
        ListEmptyComponent={
          <ListEmptyComponent containerClassName='mt-40' description={translate('TEXT_NO_HEADERS')} />
        }
      />
      <CustomHeaderSheet
        ref={sheetRef}
        headers={headers}
        onSave={handleSave} />
    </AppScreen>
  );
}
