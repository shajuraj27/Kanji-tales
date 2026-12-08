import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, J, Screen, Seal, T } from '../../components/ui';
import { CHAPTERS, KANJI } from '../../lib/data';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function PracticeScreen() {
  const p = useTheme();
  const { progress, dueKanji } = useStore();
  const due = dueKanji().length;
  const studied = Object.keys(progress.cards);
  // writing suggestions: studied kanji written the fewest times, else chapter 1
  const writeSet = (studied.length ? studied : CHAPTERS[0].kanji)
    .slice()
    .sort((a, b) => (progress.written[a] || 0) - (progress.written[b] || 0))
    .slice(0, 8);

  const modes = [
    { glyph: '復', title: 'Daily review', desc: due ? `${due} kanji are due. Mixed questions, spaced repetition.` : 'No cards due right now.', go: '/quiz?mode=review', color: p.shu },
    { glyph: '筆', title: 'Writing practice', desc: 'Trace, write with hints, then write from memory. Stroke order is checked.', go: `/write/${encodeURIComponent(writeSet[0])}?set=${encodeURIComponent(writeSet.join(''))}`, color: p.ink },
    { glyph: '音', title: 'On / Kun sorter', desc: "Is it on'yomi or kun'yomi? Train your instinct for readings.", go: '/quiz?mode=sorter', color: p.ai },
    { glyph: '読', title: 'Reading sprint', desc: 'Read real words aloud in your head, then pick the reading.', go: '/quiz?mode=reading', color: p.matcha },
    { glyph: '組', title: 'Kanji builder', desc: 'Put the parts together. 亻 + 木 = ?', go: '/quiz?mode=builder', color: p.gold },
  ];

  return (
    <Screen>
      <View style={{ paddingTop: 18, gap: 4, marginBottom: 14 }}>
        <T v="display">Practice</T>
        <T v="caption">{studied.length ? `Drawing from the ${studied.length} kanji you have met in the stories.` : 'Read the first chapter to fill your practice deck. Until then, practice uses chapter 1–2 kanji.'}</T>
      </View>
      <View style={{ gap: 12 }}>
        {modes.map((m) => (
          <Card key={m.title} onPress={() => router.push(m.go as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Seal text={m.glyph} size={46} color={m.color} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="h2">{m.title}</T>
              <T v="caption">{m.desc}</T>
            </View>
          </Card>
        ))}
      </View>

      <T v="label" style={{ marginTop: 26, marginBottom: 10 }}>Quiz by level</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[5, 4, 3].map((l) => {
          const n = studied.filter((k) => KANJI[k]?.l === l).length;
          return (
            <Pressable
              key={l}
              disabled={n < 4}
              onPress={() => router.push(`/quiz?mode=level&level=${l}`)}
              style={({ pressed }) => [styles.level, { backgroundColor: p.card, borderColor: p.line, opacity: n < 4 ? 0.5 : pressed ? 0.8 : 1 }]}
            >
              <J brush size={28} color={l === 5 ? p.matcha : l === 4 ? p.ai : p.shu} style={{ lineHeight: 36 }}>{l === 5 ? '初' : l === 4 ? '中' : '上'}</J>
              <T v="h2">N{l}</T>
              <T v="caption">{n} studied</T>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  level: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, gap: 2 },
});
