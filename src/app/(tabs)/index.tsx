import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, J, Pill, ProgressBar, Rule, Screen, Seal, T } from '../../components/ui';
import { ARCS, CHAPTERS, getStory, LEVELS } from '../../lib/data';
import { useStore } from '../../lib/store';
import { fonts, levelColor, useTheme } from '../../lib/theme';

export default function StoriesScreen() {
  const p = useTheme();
  const { progress, isUnlocked, dueKanji, settings } = useStore();
  const due = dueKanji().length;
  const next = CHAPTERS.find((c) => !progress.chapters[c.id]?.done && getStory(c.id)) || CHAPTERS[0];
  const nextStory = getStory(next.id);
  const learned = Object.keys(progress.cards).length;
  const doneCount = Object.values(progress.chapters).filter((c) => c.done).length;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 18, paddingBottom: 6 }}>
        <Seal text="星" size={48} />
        <View style={{ flex: 1 }}>
          <T v="display">Kanji Tales</T>
          <J size={14} color={p.muted}>星町の物語 · Tales of Hoshimachi</J>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Stat label="Day streak" value={String(progress.streak.count)} glyph="火" color={p.shu} />
        <Stat label="Kanji" value={`${learned}/612`} glyph="字" color={p.ai} />
        <Stat label="Chapters" value={`${doneCount}/58`} glyph="巻" color={p.matcha} />
      </View>

      {nextStory ? (
        <Card style={{ marginTop: 18, padding: 0, overflow: 'hidden' }} onPress={() => router.push(`/story/${next.id}`)}>
          <View style={{ backgroundColor: levelColor(p, next.level), paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: p.onAccent, letterSpacing: 1.5, fontSize: 12 }}>
              {progress.chapters[next.id] ? 'READ AGAIN' : progress.readTo[next.id] ? 'CONTINUE READING' : 'NEXT CHAPTER'}
            </Text>
            <Text style={{ fontFamily: fonts.bodyBold, color: p.onAccent, letterSpacing: 1.5, fontSize: 12 }}>
              N{next.level} · CHAPTER {next.id}
            </Text>
          </View>
          <View style={{ padding: 18, gap: 8 }}>
            <T v="title">{nextStory.title}</T>
            <J size={17} color={p.muted}>{nextStory.titleJa.map((t) => (typeof t === 'string' ? t : t.s)).join('')}</J>
            <T v="small">{nextStory.summary}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {next.kanji.map((k) => (
                <View key={k} style={[styles.kchip, { borderColor: p.line, backgroundColor: p.bg }]}>
                  <J brush size={20} style={{ lineHeight: 26 }}>{k}</J>
                </View>
              ))}
            </View>
            <Button label={progress.readTo[next.id] ? 'Continue' : 'Start reading'} icon="読" onPress={() => router.push(`/story/${next.id}`)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
          </View>
        </Card>
      ) : null}

      <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }} onPress={() => router.push('/quiz?mode=review')}>
        <Seal text="復" size={40} color={due ? p.shu : p.muted} />
        <View style={{ flex: 1 }}>
          <T v="h2">{due ? `${due} kanji to review` : 'Reviews all done'}</T>
          <T v="caption">
            {due ? 'Short daily reviews keep the spirits bright.' : learned ? 'Come back later, or keep reading.' : 'Finish a chapter to add its kanji to your reviews.'}
          </T>
          <View style={{ marginTop: 8 }}>
            <ProgressBar value={progress.today.date ? progress.today.reviews / settings.dailyGoal : 0} color={p.gold} />
          </View>
        </View>
        <Text style={{ color: p.muted, fontSize: 22 }}>›</Text>
      </Card>

      {LEVELS.map((lvl) => {
        const chs = CHAPTERS.filter((c) => c.level === lvl);
        const done = chs.filter((c) => progress.chapters[c.id]?.done).length;
        return (
          <View key={lvl}>
            <Rule style={{ marginTop: 28 }} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 4 }}>
              <View style={{ backgroundColor: levelColor(p, lvl), borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 }}>
                <Text style={{ fontFamily: fonts.bodyBold, color: p.onAccent, fontSize: 14 }}>N{lvl}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T v="title">{ARCS[lvl].title}</T>
              </View>
              <J size={15} color={p.muted}>{ARCS[lvl].ja}</J>
            </View>
            <T v="italic" style={{ marginBottom: 8 }}>{ARCS[lvl].blurb}</T>
            <View style={{ marginBottom: 12 }}>
              <ProgressBar value={done / chs.length} color={levelColor(p, lvl)} height={4} />
              <T v="caption" style={{ marginTop: 4 }}>{done} of {chs.length} chapters · {chs.reduce((a, c) => a + c.kanji.length, 0)} kanji</T>
            </View>
            <View style={{ gap: 8 }}>
              {chs.map((c) => {
                const st = getStory(c.id);
                const unlocked = isUnlocked(c.id);
                const isDone = progress.chapters[c.id]?.done;
                const available = !!st && unlocked;
                return (
                  <Pressable
                    key={c.id}
                    disabled={!available}
                    onPress={() => router.push(`/story/${c.id}`)}
                    style={({ pressed }) => [
                      styles.row,
                      { backgroundColor: p.card, borderColor: p.line, opacity: available ? (pressed ? 0.8 : 1) : 0.55 },
                    ]}
                  >
                    {isDone ? (
                      <Seal text="済" size={36} color={levelColor(p, lvl)} />
                    ) : (
                      <View style={[styles.num, { borderColor: unlocked ? levelColor(p, lvl) : p.line }]}>
                        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: unlocked ? levelColor(p, lvl) : p.muted }}>{c.id}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="h2" style={{ fontSize: 16 }} numberOfLines={1}>
                        {st ? st.title : 'Being written…'}
                      </T>
                      <J size={16} color={p.muted} numberOfLines={1} style={{ letterSpacing: 2 }}>
                        {c.kanji.join('')}
                      </J>
                    </View>
                    {!unlocked ? <Text style={{ fontSize: 15, color: p.muted }}>🔒</Text> : isDone ? <Pill text={`${progress.chapters[c.id].best}/3`} /> : <Text style={{ color: p.muted, fontSize: 20 }}>›</Text>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      <T v="caption" center style={{ marginTop: 30 }}>
        Next arc, N2 "The City Beyond," coming later.
      </T>
    </Screen>
  );
}

function Stat({ label, value, glyph, color }: { label: string; value: string; glyph: string; color: string }) {
  const p = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: p.card, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <J brush size={24} color={color} style={{ lineHeight: 30 }}>{glyph}</J>
      <View>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, color: p.ink }}>{value}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: p.muted }}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kchip: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  num: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
