import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { J, Screen, Segmented, T } from '../../components/ui';
import { CHAPTERS, getStory, hiraToKata, KANJI, kataToHira } from '../../lib/data';
import { mastery } from '../../lib/srs';
import { useStore } from '../../lib/store';
import { fonts, levelColor, useTheme } from '../../lib/theme';

export default function KanjiScreen() {
  const p = useTheme();
  const { progress } = useStore();
  const [level, setLevel] = useState<'all' | '5' | '4' | '3'>('all');
  const [q, setQ] = useState('');

  const query = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!query) return null;
    const hira = kataToHira(query);
    return new Set(
      Object.values(KANJI)
        .filter(
          (k) =>
            k.c === query ||
            k.m.some((m) => m.toLowerCase().includes(query)) ||
            k.on.some((r) => r === hira || hiraToKata(r) === query) ||
            k.kun.some((r) => r.replace(/[.-]/g, '').startsWith(hira) || r.split('.')[0].replace('-', '') === hira),
        )
        .map((k) => k.c),
    );
  }, [query]);

  const counts = useMemo(() => {
    const c = { learning: 0, familiar: 0, mastered: 0 };
    for (const k of Object.keys(progress.cards)) {
      const m = mastery(progress.cards[k]);
      if (m !== 'new') c[m]++;
    }
    return c;
  }, [progress.cards]);

  const chapters = CHAPTERS.filter((c) => level === 'all' || String(c.level) === level);

  return (
    <Screen>
      <View style={{ paddingTop: 18, gap: 4 }}>
        <T v="display">Kanji</T>
        <T v="caption">612 kanji from N5 to N3, in story order. Tap one to study it.</T>
      </View>

      <View style={{ flexDirection: 'row', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
        <Legend color={p.line} label={`Not yet ${612 - counts.learning - counts.familiar - counts.mastered}`} />
        <Legend color={p.gold} label={`Learning ${counts.learning}`} />
        <Legend color={p.ai} label={`Familiar ${counts.familiar}`} />
        <Legend color={p.matcha} label={`Mastered ${counts.mastered}`} />
      </View>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search: meaning, reading or kanji (e.g. water, みず, 水)"
        placeholderTextColor={p.muted}
        autoCapitalize="none"
        style={{
          marginTop: 14,
          backgroundColor: p.card,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: p.line,
          paddingHorizontal: 14,
          paddingVertical: 11,
          fontFamily: fonts.body,
          fontSize: 16,
          color: p.ink,
        }}
      />
      <View style={{ marginTop: 12 }}>
        <Segmented
          value={level}
          onChange={setLevel}
          options={[
            { value: 'all', label: 'All' },
            { value: '5', label: 'N5' },
            { value: '4', label: 'N4' },
            { value: '3', label: 'N3' },
          ]}
        />
      </View>

      {chapters.map((c) => {
        const ks = matches ? c.kanji.filter((k) => matches.has(k)) : c.kanji;
        if (!ks.length) return null;
        const st = getStory(c.id);
        return (
          <View key={c.id} style={{ marginTop: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: levelColor(p, c.level), letterSpacing: 1.2 }}>
                N{c.level} · CH {c.id}
              </Text>
              <T v="caption" numberOfLines={1} style={{ flex: 1 }}>{st?.title || ''}</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ks.map((k) => {
                const m = mastery(progress.cards[k]);
                const col = m === 'learning' ? p.gold : m === 'familiar' ? p.ai : m === 'mastered' ? p.matcha : p.line;
                return (
                  <Pressable
                    key={k}
                    onPress={() => router.push(`/kanji/${encodeURIComponent(k)}`)}
                    style={({ pressed, hovered }: any) => [
                      styles.tile,
                      { borderColor: col, backgroundColor: pressed || hovered ? p.bgAlt : p.card, borderBottomWidth: m === 'new' ? 1 : 4 },
                    ]}
                  >
                    <J brush size={30} style={{ lineHeight: 38 }}>{k}</J>
                    <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 11, color: p.muted, maxWidth: 66 }}>
                      {KANJI[k].m[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      {matches && matches.size === 0 ? <T v="italic" style={{ marginTop: 24 }}>No kanji found for “{q}”.</T> : null}
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const p = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontFamily: fonts.body, fontSize: 13, color: p.inkSoft }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: 70, height: 70, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
