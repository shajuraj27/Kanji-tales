import { ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { WORDS } from '../../lib/data';
import { Item } from '../../lib/dojo';
import { useTheme } from '../../lib/theme';
import { Card, J, Seal, T } from '../ui';
import { BigKanji, Stars } from './DojoBits';
import { BattleResult } from './Battle';
import { ItemSheet } from './ItemSheet';

/** End-of-round summary: seal, score, XP, combo and the items to look at again */
export function ResultView({
  r,
  title,
  message,
  stars,
  seal,
  sealColor,
  children,
}: {
  r: BattleResult;
  title: string;
  message: string;
  stars?: number;
  seal: string;
  sealColor?: string;
  children?: ReactNode;
}) {
  const p = useTheme();
  const [sheet, setSheet] = useState<Item | null>(null);
  return (
    <View style={{ alignItems: 'center', gap: 12, marginTop: 18 }}>
      <Seal text={seal} size={84} color={sealColor} />
      <T v="display" center>{title}</T>
      {stars !== undefined ? <Stars n={stars} size={30} /> : null}
      <T v="body" center>{message}</T>
      <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
        <Stat label="Correct" value={`${r.correct}/${r.answered}`} />
        <Stat label="XP" value={`+${r.xp}`} />
        <Stat label="Best combo" value={`×${r.maxCombo}`} />
      </View>
      {r.missed.length ? (
        <Card style={{ alignSelf: 'stretch', gap: 10 }}>
          <T v="label">Look at these again · tap to study</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {r.missed.map((it) => (
              <Pressable key={it.key} onPress={() => setSheet(it)} style={{ borderWidth: 1, borderColor: p.line, backgroundColor: p.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                {it.kind === 'k' ? <BigKanji c={it.c} size={26} /> : <J bold size={20}>{WORDS[it.id].w}</J>}
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 4 }}>{children}</View>
      <ItemSheet item={sheet} onClose={() => setSheet(null)} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const p = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: p.card, borderRadius: 12, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: p.line }}>
      <T v="h2">{value}</T>
      <T v="caption">{label}</T>
    </View>
  );
}
