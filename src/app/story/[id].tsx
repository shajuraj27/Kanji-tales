import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LookupEntry, LookupSheet } from '../../components/LookupSheet';
import { plainText, readingText, StoryText } from '../../components/StoryText';
import { Button, J, MAX_W, Pill, Rule, Seal, T, TopBar } from '../../components/ui';
import { getStory, KANJI, shuffle, Token } from '../../lib/data';
import { speakJa, stopSpeech } from '../../lib/speech';
import { mastery } from '../../lib/srs';
import { FuriganaMode, useStore } from '../../lib/store';
import { fonts, levelColor, useTheme } from '../../lib/theme';

export default function StoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // a fresh screen per chapter, so "Next chapter" doesn't carry over reading state
  return <StoryScreen key={id} storyId={Number(id)} />;
}

function StoryScreen({ storyId }: { storyId: number }) {
  const story = getStory(storyId);
  const p = useTheme();
  const { settings, setSettings, progress, setReadTo, completeChapter } = useStore();
  const [entry, setEntry] = useState<LookupEntry | null>(null);
  const [selected, setSelected] = useState<Token | null>(null);
  const [shown, setShown] = useState(() => Math.max(1, progress.readTo[storyId] || 1));
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [speaking, setSpeaking] = useState<string | null>(null);
  const scrollRef = useRef<any>(null);

  useEffect(() => () => stopSpeech(), []);
  useEffect(() => {
    if (story) setReadTo(storyId, shown);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  const newSet = useMemo(() => new Set(story?.kanji || []), [story]);
  const furigana = useCallback(
    (k: string) => {
      const mode = settings.furigana;
      if (mode === 'all') return true;
      if (mode === 'none') return false;
      if (newSet.has(k)) return true;
      const m = mastery(progress.cards[k]);
      return m === 'new' || m === 'learning';
    },
    [settings.furigana, newSet, progress.cards],
  );

  if (!story) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: p.bg, padding: 20 }}>
        <TopBar />
        <T v="title">This chapter is still being written.</T>
      </SafeAreaView>
    );
  }

  const size = Math.round(21 * settings.textScale);
  const finished = shown > story.paras.length;
  const total = story.paras.length;

  const onToken = (t: Token, sentence: { ja: string; en: string }) => {
    setSelected(t);
    setEntry({ type: 'token', token: t, sentence });
  };
  const cycleFurigana = () => {
    const order: FuriganaMode[] = ['all', 'new', 'none'];
    setSettings({ furigana: order[(order.indexOf(settings.furigana) + 1) % 3] });
  };
  const cycleEnglish = () => {
    const order = ['tap', 'below', 'hidden'] as const;
    setSettings({ english: order[(order.indexOf(settings.english) + 1) % 3] });
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: p.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16 }}>
        <TopBar
          title={`Chapter ${story.id}`}
          right={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <ToolBtn label={settings.furigana === 'all' ? 'ふり' : settings.furigana === 'new' ? 'ふ·新' : 'ふ×'} hint="Furigana" onPress={cycleFurigana} active={settings.furigana !== 'none'} />
              <ToolBtn label={settings.english === 'below' ? 'EN' : settings.english === 'tap' ? 'EN?' : 'EN×'} hint="English" onPress={cycleEnglish} active={settings.english !== 'hidden'} />
              <ToolBtn label="A−" onPress={() => setSettings({ textScale: Math.max(0.8, +(settings.textScale - 0.1).toFixed(2)) })} />
              <ToolBtn label="A+" onPress={() => setSettings({ textScale: Math.min(1.5, +(settings.textScale + 0.1).toFixed(2)) })} />
            </View>
          }
        />
        <View style={{ height: 3, backgroundColor: p.bgAlt, borderRadius: 2, overflow: 'hidden' }}>
          <View style={{ height: 3, width: `${(Math.min(shown, total) / total) * 100}%`, backgroundColor: levelColor(p, story.level) }} />
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
        <View style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 22 }}>
          {/* chapter title page */}
          <View style={{ alignItems: 'center', paddingTop: 26, paddingBottom: 6, gap: 10 }}>
            <Pill text={`N${story.level} · CHAPTER ${story.id}`} color={p.onAccent} bg={levelColor(p, story.level)} />
            <T v="display" center>{story.title}</T>
            <StoryText parts={story.titleJa} size={20} furigana={furigana} highlight={newSet} onToken={(t) => onToken(t, { ja: plainText(story.titleJa), en: story.title })} selected={selected} />
            <T v="italic" center style={{ maxWidth: 520 }}>{story.summary}</T>
          </View>

          <View style={{ marginTop: 18, backgroundColor: p.card, borderRadius: 16, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line }}>
            <T v="label" style={{ marginBottom: 10 }}>Spirits to restore in this chapter</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {story.kanji.map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setEntry({ type: 'kanji', k })}
                  style={({ pressed }) => [styles.spirit, { borderColor: finished ? levelColor(p, story.level) : p.line, backgroundColor: pressed ? p.bgAlt : p.bg }]}
                >
                  <J brush size={28} color={finished ? levelColor(p, story.level) : p.ink} style={{ lineHeight: 36 }}>{k}</J>
                  <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 11, color: p.muted, maxWidth: 62 }}>{KANJI[k]?.m[0]}</Text>
                </Pressable>
              ))}
            </View>
            <T v="caption" style={{ marginTop: 10 }}>Tap any word in the story to see its meaning, readings, stroke order and related words. New kanji are shown in red.</T>
          </View>

          <Rule />

          {/* story */}
          {story.paras.slice(0, shown).map((para, pi) => (
            <View key={pi} style={{ marginBottom: 22, gap: 14 }}>
              {para.map((sent, si) => {
                const key = `${pi}-${si}`;
                const ja = plainText(sent.j);
                const showEn = settings.english === 'below' || (settings.english === 'tap' && revealed[key]);
                return (
                  <View key={si} style={{ flexDirection: 'row', gap: 6 }}>
                    <View style={{ flex: 1 }}>
                      <StoryText parts={sent.j} size={size} furigana={furigana} highlight={newSet} selected={selected} onToken={(t) => onToken(t, { ja, en: sent.e })} />
                      {settings.english !== 'hidden' ? (
                        <Pressable onPress={() => setRevealed((r) => ({ ...r, [key]: !r[key] }))} hitSlop={4}>
                          {showEn ? (
                            <T v="italic" style={{ fontSize: 15 * settings.textScale, lineHeight: 21 * settings.textScale, marginTop: 2 }}>{sent.e}</T>
                          ) : (
                            <Text style={{ fontFamily: fonts.bodyItalic, fontSize: 12, color: p.muted, opacity: 0.7, marginTop: 2 }}>tap for English ›</Text>
                          )}
                        </Pressable>
                      ) : null}
                    </View>
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        setSpeaking(key);
                        speakJa(readingText(sent.j), settings.speechRate, () => setSpeaking((s) => (s === key ? null : s)));
                      }}
                      style={{ paddingTop: size * 0.75, width: 26, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 14, color: speaking === key ? p.shu : p.muted, opacity: speaking === key ? 1 : 0.6 }}>{speaking === key ? '◼' : '▶'}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}

          {!finished ? (
            <View style={{ alignItems: 'center', marginTop: 4 }}>
              <Button
                label={shown === total ? 'Finish the chapter' : 'Continue'}
                kind={shown === total ? 'primary' : 'secondary'}
                icon={shown === total ? '終' : '▾'}
                onPress={() => {
                  setShown((s) => s + 1);
                  setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
                }}
              />
              <T v="caption" style={{ marginTop: 8 }}>{shown} / {total}</T>
            </View>
          ) : (
            <ChapterQuiz
              key={story.id}
              storyId={story.id}
              quiz={story.quiz}
              done={!!progress.chapters[story.id]?.done}
              onFinish={(score) => completeChapter(story.id, score)}
            />
          )}
        </View>
      </ScrollView>

      <LookupSheet
        entry={entry}
        onClose={() => {
          setEntry(null);
          setSelected(null);
        }}
      />
    </SafeAreaView>
  );
}

function ChapterQuiz({ storyId, quiz, done, onFinish }: { storyId: number; quiz: { q: string; o: string[]; a: number }[]; done: boolean; onFinish: (score: number) => void }) {
  const p = useTheme();
  const story = getStory(storyId)!;
  const items = useMemo(() => quiz.map((q) => ({ ...q, order: shuffle(q.o.map((_, i) => i)) })), [quiz]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = items.filter((q, i) => answers[i] === q.a).length;
  const allAnswered = Object.keys(answers).length === items.length;
  const nextId = storyId + 1;

  return (
    <View style={{ gap: 16 }}>
      <Rule />
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Seal text="問" size={46} />
        <T v="title" center>Did you follow the story?</T>
        <T v="caption" center>Answer to restore this chapter's spirits.</T>
      </View>
      {items.map((q, qi) => (
        <View key={qi} style={{ gap: 8 }}>
          <T v="h2" style={{ fontSize: 17 }}>{qi + 1}. {q.q}</T>
          {q.order.map((oi) => {
            const chosen = answers[qi] === oi;
            const right = submitted && oi === q.a;
            const wrong = submitted && chosen && oi !== q.a;
            return (
              <Pressable
                key={oi}
                disabled={submitted}
                onPress={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: right ? p.matcha : wrong ? p.danger : chosen ? p.shu : p.line,
                  backgroundColor: right ? p.matchaSoft : wrong ? p.shuSoft : p.card,
                }}
              >
                <T v="body" style={{ color: p.ink }}>{q.o[oi]}</T>
              </Pressable>
            );
          })}
        </View>
      ))}
      {!submitted ? (
        <Button
          label="Check answers"
          disabled={!allAnswered}
          onPress={() => {
            setSubmitted(true);
            onFinish(score);
          }}
          style={{ alignSelf: 'center' }}
        />
      ) : (
        <View style={{ alignItems: 'center', gap: 12, backgroundColor: p.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: p.gold }}>
          <J brush size={44} color={p.gold} style={{ lineHeight: 56 }}>{story.kanji.join('')}</J>
          <T v="title" center>{score === items.length ? 'All spirits restored!' : 'Spirits restored!'}</T>
          <T v="body" center>
            {score}/{items.length} correct. The {story.kanji.length} new kanji were added to your daily reviews.
            {done ? '' : ' +100 XP'}
          </T>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Button kind="secondary" icon="筆" label="Write these kanji" onPress={() => router.push(`/write/${encodeURIComponent(story.kanji[0])}?set=${encodeURIComponent(story.kanji.join(''))}`)} />
            <Button kind="secondary" icon="練" label="Kanji quiz" onPress={() => router.push(`/quiz?mode=chapter&ch=${storyId}`)} />
            {getStory(nextId) ? <Button icon="次" label="Next chapter" onPress={() => router.replace(`/story/${nextId}`)} /> : null}
          </View>
        </View>
      )}
    </View>
  );
}

function ToolBtn({ label, onPress, active, hint }: { label: string; onPress: () => void; active?: boolean; hint?: string }) {
  const p = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={hint}
      style={({ pressed }) => ({
        height: 34,
        minWidth: 38,
        paddingHorizontal: 8,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? p.shuSoft : p.card,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontFamily: fonts.minchoBold, fontSize: 13, color: active ? p.shu : p.inkSoft }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  spirit: { alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, minWidth: 62 },
});
