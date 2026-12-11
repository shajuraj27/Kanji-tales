import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Item, itemLevel, useSentences } from '../../lib/dojo';
import { fonts, useTheme } from '../../lib/theme';
import { Sheet } from '../Sheet';
import { ItemDetail } from './DojoBits';

/** Bottom sheet with a word or kanji; tapping a kanji or example word inside opens it, with a back link */
export function ItemSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  return <ItemSheetInner key={item?.key ?? ''} item={item} onClose={onClose} />;
}

function ItemSheetInner({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const p = useTheme();
  const [stack, setStack] = useState<Item[]>(item ? [item] : []);
  const cur = stack[stack.length - 1];
  useSentences(cur ? [itemLevel(cur)] : []);
  return (
    <Sheet
      visible={!!item}
      onClose={onClose}
      header={
        stack.length > 1 ? (
          <Pressable onPress={() => setStack((s) => s.slice(0, -1))} style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: p.ai, fontSize: 14 }}>‹ Back</Text>
          </Pressable>
        ) : null
      }
    >
      <View style={{ paddingTop: 6 }}>{cur ? <ItemDetail item={cur} onItem={(it) => setStack((s) => [...s, it])} /> : null}</View>
    </Sheet>
  );
}
