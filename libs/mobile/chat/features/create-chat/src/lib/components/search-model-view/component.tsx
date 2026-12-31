import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, useMemo } from 'react';
import { ltrTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppPressable,
  AppRefreshControl,
  AppText,
  FullScreenSearchModal,
  FullScreenSearchModalProps,
  Icon,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { AIModel, getSelectableModels, modelsApi } from '@open-webui-react-native/shared/data-access/api';

type SearchModelViewProps = Omit<FullScreenSearchModalProps<AIModel>, 'searchPlaceholder' | 'data' | 'renderTrigger'>;

export function SearchModelView({ selectedItemId, ...props }: SearchModelViewProps): ReactElement {
  const translate = useTranslation('CHAT.CREATE_CHAT.SEARCH_MODEL_VIEW');

  const { data: models, isRefetching, refetch } = modelsApi.useGetModels();

  const selectableModels = useMemo(() => getSelectableModels(models), [models]);

  //NOTE Resolved from the full list, so a chat started on a hidden model still shows its name
  const selectedModelName = models?.find((model) => model.id === selectedItemId)?.name;

  const renderTrigger = ({ onPress }: { onPress: () => void }): ReactElement => (
    <AppPressable className='flex-row items-center px-content-offset' onPress={onPress}>
      <AppText
        numberOfLines={1}
        style={selectedModelName ? ltrTextStyle : undefined}
        className='text-h1-sm sm:text-h1 font-medium me-8 max-w-[90%]'>
        {selectedModelName || translate('TEXT_SELECT_A_MODEL')}
      </AppText>
      <Icon name='chevronDown' />
    </AppPressable>
  );

  return (
    <View className='pb-[51px] items-center'>
      <FullScreenSearchModal
        data={selectableModels}
        itemTextStyle={ltrTextStyle}
        selectedItemId={selectedItemId}
        renderTrigger={renderTrigger}
        searchPlaceholder={translate('TEXT_SEARCH_MODEL')}
        refreshControl={
          <AppRefreshControl
            onRefresh={() => {
              refetch();
            }}
            refreshing={isRefetching}
          />
        }
        {...props}
      />
    </View>
  );
}
