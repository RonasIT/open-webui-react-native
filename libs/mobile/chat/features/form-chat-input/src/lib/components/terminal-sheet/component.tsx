import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { partition } from 'lodash-es';
import { ReactElement, Ref, useImperativeHandle, useRef } from 'react';
import { AppText, SearchableListBottomSheet, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { Terminal } from '@open-webui-react-native/shared/data-access/api';
import { useDebouncedQuery } from '@open-webui-react-native/shared/utils/use-debounced-query';
import { useTerminalLabels } from '../../hooks';
import { TerminalRow } from './components';
import { TerminalListItemType } from './enums';

export type TerminalSheetMethods = {
  present: () => void;
};

export interface TerminalSheetProps {
  ref?: Ref<TerminalSheetMethods>;
  terminals: Array<Terminal>;
  selectedTerminalId?: string;
  onSelectTerminal: (id?: string) => void;
  onDismiss?: () => void;
}

type ListItem =
  | { type: TerminalListItemType.HEADER; title: string }
  | { type: TerminalListItemType.TERMINAL; terminal: Terminal };

export function TerminalSheet({
  ref,
  terminals,
  selectedTerminalId,
  onSelectTerminal,
  onDismiss,
}: TerminalSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.TERMINAL_SHEET');
  const terminalLabels = useTerminalLabels();
  const sheetRef = useRef<BottomSheetModal>(null);

  const { query, setQuery } = useDebouncedQuery();

  const closeSheet = (): void => {
    sheetRef.current?.close();
  };

  useImperativeHandle(
    ref,
    () => ({
      present: (): void => {
        setQuery('');
        sheetRef.current?.present();
      },
    }),
    [],
  );

  // NOTE: As on the web, a tap on the chosen Terminal clears the choice.
  const handleTerminalPress = (id: string): void => {
    onSelectTerminal(id === selectedTerminalId ? undefined : id);
    closeSheet();
  };

  const foundTerminals = terminals.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
  // NOTE: Open WebUI gives a Tether device an id starting with `tether:`; the web lists them under "Your devices".
  const [devices, otherTerminals] = partition(foundTerminals, ({ id }) => id.startsWith('tether:'));

  const getSection = (title: string, items: Array<Terminal>): Array<ListItem> =>
    items.length
      ? [
          { type: TerminalListItemType.HEADER, title },
          ...items.map((terminal): ListItem => ({ type: TerminalListItemType.TERMINAL, terminal })),
        ]
      : [];

  const data = [
    ...getSection(terminalLabels.sharedSectionTitle, otherTerminals),
    ...getSection(translate('TEXT_YOUR_DEVICES'), devices),
  ];

  const renderItem = ({ item }: { item: ListItem }): ReactElement =>
    item.type === TerminalListItemType.HEADER ? (
      <View className='pt-16 pb-4'>
        <AppText className='text-sm-sm sm:text-sm text-text-tertiary'>{item.title}</AppText>
      </View>
    ) : (
      <TerminalRow
        item={item.terminal}
        isSelected={item.terminal.id === selectedTerminalId}
        onPress={() => handleTerminalPress(item.terminal.id)}
      />
    );

  const keyExtractor = (item: ListItem): string =>
    item.type === TerminalListItemType.HEADER ? `${item.type}-${item.title}` : `${item.type}-${item.terminal.id}`;

  return (
    <SearchableListBottomSheet
      ref={sheetRef}
      title={terminalLabels.sheetTitle}
      onGoBack={closeSheet}
      onDismiss={() => {
        setQuery('');
        onDismiss?.();
      }}
      query={query}
      onQueryChange={setQuery}
      searchPlaceholder={terminalLabels.searchPlaceholder}
      emptyDescription={translate('TEXT_NOTHING_FOUND')}
      data={data}
      extraData={selectedTerminalId}
      showsVerticalScrollIndicator={false}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
    />
  );
}
