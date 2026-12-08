import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WordRuby } from '../components/KanjiPanel';
import { LookupEntry, LookupSheet } from '../components/LookupSheet';
import { Button, Card, J, Pill, ProgressBar, Screen, Seal, T, TopBar } from '../components/ui';
import { CHAPTERS, hiraToKata, Kanji, KANJI, shortMeaning, shuffle, Word, WORDS } from '../lib/data';
import { speakJa } from '../lib/speech';
import { useStore } from '../lib/store';
import { fonts, levelColor, useTheme } from '../lib/theme';

type QType = 'meaning' | 'kanji' | 'reading' | 'sorter' | 'builder';
type Q = {
  type: QType;
  k: string;
  prompt: string;
  options: string[];
  answer: number;
  word?: Word;
  optionsAreJa: boolean;
};

const ALL = Object.values(KANJI);

function pick<T>(arr: T[], n: number, not: (x: T) => boolean = () => false): T[] {
  return shuffle(arr.filter((x) => !not(x))).slice(0, n);
}

/** Example words for a kanji in which its reading is cleanly on or kun */
function cleanWords(info: Kanji, maxLevel = 6) {
  const out: { w: Word; y: 'on' | 'kun' }[] = [];
  for (const g of info.ex) {
    if (g.y === 'special') continue;
    for (const id of g.w) {
      const w = WORDS[id];
      if (w.l >= 3 || w.l >= maxLevel) out.push({ w, y: g.y });
    }
  }
  return out;
}

function makeQuestion(k: string, type: QType): Q | null {
  const info = KANJI[k];
  if (!info) return null;
  const sameLevel = ALL.filter((x) => Math.abs(x.l - info.l) <= 1 && x.c !== k);
  if (type === 'meaning') {
    const wrong = pick(sameLevel, 3, (x) => shortMeaning(x.m[0]) === shortMeaning(info.m[0])).map((x) => x.m[0]);
    const options = shuffle([info.m[0], ...wrong]);
    return { type, k, prompt: k, options, answer: options.indexOf(info.m[0]), optionsAreJa: false };
  }
  if (type === 'kanji') {
    // prefer visually similar kanji (shared parts) as distractors
    const parts = new Set(info.parts.map((p) => p.e));
    const similar = sameLevel.filter((x) => x.parts.some((p) => parts.has(p.e)));
    const wrong = pick(similar.length >= 3 ? similar : sameLevel, 3).map((x) => x.c);
    const options = shuffle([k, ...wrong]);
    return { type, k, prompt: info.m.slice(0, 2).join(', '), options, answer: options.indexOf(k), optionsAreJa: true };
  }
  if (type === 'builder') {
    if (info.parts.length < 2) return makeQuestion(k, 'kanji');
    const parts = new Set(info.parts.map((p) => p.e));
    const similar = ALL.filter((x) => x.c !== k && x.parts.some((p) => parts.has(p.e)));
    const wrong = pick(similar.length >= 3 ? similar : sameLevel, 3).map((x) => x.c);
    const options = shuffle([k, ...wrong]);
    return { type, k, prompt: info.parts.map((p) => p.e).join(' + '), options, answer: options.indexOf(k), optionsAreJa: true };
  }
  const words = cleanWords(info).filter((x) => x.w.w.length >= 1 && x.w.w.length <= 5);
  if (!words.length) return makeQuestion(k, 'meaning');
  const choice = words[Math.floor(Math.random() * Math.min(words.length, 8))];
  if (type === 'sorter') {
    const options = ["On'yomi (音)", "Kun'yomi (訓)"];
    return { type, k, prompt: choice.w.w, word: choice.w, options, answer: choice.y === 'on' ? 0 : 1, optionsAreJa: false };
  }
  // reading
  const len = choice.w.r.length;
  const pool = WORDS.filter((w) => w.w !== choice.w.w && w.r !== choice.w.r && Math.abs(w.r.length - len) <= 1 && w.s);
  const sharing = pool.filter((w) => Array.from(w.w).some((c) => c !== k && choice.w.w.includes(c)));
  const wrong = Array.from(new Set([...pick(sharing, 2), ...pick(pool, 4)].map((w) => w.r))).filter((r) => r !== choice.w.r).slice(0, 3);
  const options = shuffle([choice.w.r, ...wrong]);
  return { type, k, prompt: choice.w.w, word: choice.w, options, answer: options.indexOf(choice.w.r), optionsAreJa: true };
}

const TYPES_FOR: Record<string, QType[]> = {
  review: ['meaning', 'kanji', 'reading', 'sorter', 'builder'],
  chapter: ['meaning', 'kanji', 'reading', 'sorter'],
  level: ['meaning', 'kanji', 'reading', 'builder'],
  sorter: ['sorter'],
  reading: ['reading'],
  builder: ['builder'],
};

export default function QuizScreen() {
  const params = useLocalSearchParams<{ mode?: string; ch?: string; level?: string }>();
  const mode = params.mode || 'review';
  const p = useTheme();
  const { progress, dueKanji, grade, settings } = useStore();

  const [seed, setSeed] = useState(0);
  const questions = useMemo(() => {
    let ks: string[] = [];
    if (mode === 'review') ks = dueKanji().slice(0, Math.max(10, settings.dailyGoal));
    else if (mode === 'chapter') ks = CHAPTERS.find((c) => c.id === Number(params.ch))?.kanji || [];
    else {
      const studied = Object.keys(progress.cards);
      const base = studied.length >= 4 ? studied : CHAPTERS.slice(0, 2).flatMap((c) => c.kanji);
      ks = params.level ? base.filter((k) => KANJI[k]?.l === Number(params.level)) : base;
      if (mode === 'builder') {
        const multi = ks.filter((k) => (KANJI[k]?.parts.length || 0) >= 2);
        ks = multi.length >= 4 ? multi : ALL.filter((x) => x.l === 5 && x.parts.length >= 2).map((x) => x.c);
      }
      ks = shuffle(ks).slice(0, 15);
    }
    const types = TYPES_FOR[mode] || TYPES_FOR.review;
    const qs: Q[] = [];
    for (const k of shuffle(ks)) {
      const n = mode === 'chapter' ? 2 : 1;
      const ts = shuffle(types).slice(0, n);
      for (const t of ts) {
        const q = makeQuestion(k, t);
        if (q) qs.push(q);
      }
    }
    return mode === 'chapter' ? shuffle(qs) : qs;
  }, [mode, params.ch, params.level, seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [entry, setEntry] = useState<LookupEntry | null>(null);

  const title = mode === 'review' ? 'Daily review' : mode === 'chapter' ? `Chapter ${params.ch} quiz` : mode === 'sorter' ? 'On / Kun sorter' : mode === 'builder' ? 'Kanji builder' : mode === 'reading' ? 'Reading sprint' : 'Kanji quiz';

  if (!questions.length) {
    return (
      <Screen>
        <TopBar title={title} />
        <View style={{ alignItems: 'center', gap: 14, marginTop: 40 }}>
          <Seal text="空" size={64} color={p.muted} />
          <T v="title" center>Nothing to review right now</T>
          <T v="body" center>Finish a story chapter to add its kanji to your reviews, or come back later when cards are due.</T>
          <Button label="Go to stories" onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );
  }

  if (i >= questions.length) {
    const pct = score / questions.length;
    return (
      <Screen>
        <TopBar title={title} />
        <View style={{ alignItems: 'center', gap: 14, marginTop: 30 }}>
          <Seal text={pct >= 0.9 ? '優' : pct >= 0.6 ? '良' : '可'} size={80} />
          <T v="display" center>{score} / {questions.length}</T>
          <T v="body" center>{pct >= 0.9 ? 'Splendid! The spirits shine brightly.' : pct >= 0.6 ? 'Good work. A little more practice and they will glow.' : 'Every mistake is a step. These will come back soon.'}</T>
          {missed.length ? (
            <Card style={{ alignSelf: 'stretch', gap: 10 }}>
              <T v="label">Look at these again</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Array.from(new Set(missed)).map((k) => (
                  <Pressable key={k} onPress={() => setEntry({ type: 'kanji', k })} style={[styles.opt, { width: 64, paddingVertical: 6, backgroundColor: p.bg, borderColor: p.line }]}>
                    <J brush size={30} style={{ lineHeight: 38 }}>{k}</J>
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="secondary" label="Again" onPress={() => { setSeed((s) => s + 1); setI(0); setScore(0); setMissed([]); setChosen(null); }} />
            <Button label="Done" onPress={() => router.back()} />
          </View>
        </View>
        <LookupSheet entry={entry} onClose={() => setEntry(null)} />
      </Screen>
    );
  }

  const q = questions[i];
  const info = KANJI[q.k];
  const answered = chosen !== null;
  const correct = chosen === q.answer;

  const answer = (oi: number) => {
    if (answered) return;
    setChosen(oi);
    const ok = oi === q.answer;
    if (ok) setScore((s) => s + 1);
    else setMissed((m) => [...m, q.k]);
    if (mode === 'review' || progress.cards[q.k]) {
      if (mode === 'review') grade(q.k, ok ? 'good' : 'again');
    }
    if (q.word) speakJa(q.word.r, settings.speechRate);
  };

  const promptLabel: Record<QType, string> = {
    meaning: 'What does this kanji mean?',
    kanji: 'Which kanji means…',
    reading: 'How do you read this word?',
    sorter: `Is ${q.k} read with on'yomi or kun'yomi here?`,
    builder: 'Which kanji is built from these parts?',
  };

  return (
    <Screen>
      <TopBar title={title} right={<Pill text={`${i + 1} / ${questions.length}`} />} />
      <ProgressBar value={i / questions.length} color={levelColor(p, info.l)} />
      <T v="label" center style={{ marginTop: 26 }}>{promptLabel[q.type]}</T>

      <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 150, marginVertical: 10 }}>
        {q.type === 'meaning' ? (
          <J brush size={110} style={{ lineHeight: 136 }}>{q.k}</J>
        ) : q.type === 'kanji' ? (
          <T v="display" center>{q.prompt}</T>
        ) : q.type === 'builder' ? (
          <J brush size={56} style={{ lineHeight: 72 }}>{q.prompt}</J>
        ) : q.word ? (
          answered ? (
            <WordRuby w={q.word} highlight={q.k} size={46} />
          ) : (
            <J size={52} bold>
              {Array.from(q.word.w).map((c, ci) => (
                <Text key={ci} style={{ color: c === q.k ? p.shu : p.ink }}>{c}</Text>
              ))}
            </J>
          )
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        {q.options.map((o, oi) => {
          const isAns = answered && oi === q.answer;
          const isWrong = answered && oi === chosen && !correct;
          return (
            <Pressable
              key={oi}
              onPress={() => answer(oi)}
              style={({ pressed }) => [
                styles.opt,
                {
                  width: q.optionsAreJa && q.type !== 'reading' ? '22%' : '47%',
                  borderColor: isAns ? p.matcha : isWrong ? p.danger : p.line,
                  backgroundColor: isAns ? p.matchaSoft : isWrong ? p.shuSoft : pressed ? p.bgAlt : p.card,
                },
              ]}
            >
              {q.optionsAreJa ? (
                <J brush={q.type !== 'reading'} size={q.type === 'reading' ? 20 : 34} style={{ lineHeight: q.type === 'reading' ? 28 : 44 }}>{o}</J>
              ) : (
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: p.ink, textAlign: 'center' }}>{o}</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {answered ? (
        <Card style={{ marginTop: 18, gap: 8, borderColor: correct ? p.matcha : p.danger, borderWidth: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <J brush size={44} style={{ lineHeight: 54 }}>{q.k}</J>
            <View style={{ flex: 1 }}>
              <T v="h2" color={correct ? p.matcha : p.danger}>{correct ? '正解! Correct' : 'Not quite'}</T>
              <T v="small">{info.m.slice(0, 3).join(', ')}</T>
              <J size={14} color={p.ai}>{info.on.map(hiraToKata).join('、')}  <Text style={{ color: p.matcha }}>{info.kun.slice(0, 3).join('、')}</Text></J>
            </View>
          </View>
          {q.word ? <T v="small">{q.word.w} ({q.word.r}): {q.word.m}</T> : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Button small kind="secondary" label="Study this kanji" onPress={() => setEntry({ type: 'kanji', k: q.k })} />
            <Button small label={i + 1 < questions.length ? 'Next' : 'Finish'} onPress={() => { setChosen(null); setI((x) => x + 1); }} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}
      <LookupSheet entry={entry} onClose={() => setEntry(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  opt: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', minHeight: 64 },
});
