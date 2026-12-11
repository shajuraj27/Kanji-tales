import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { WORDS } from '../../lib/data';
import { DKANJI, hasBrush, Item, kanjiMeaning, wordMeaning } from '../../lib/dojo';
import { KIND_LABEL, Question } from '../../lib/dojoQuestions';
import { speakJa } from '../../lib/speech';
import { useStore } from '../../lib/store';
import { fonts, useTheme } from '../../lib/theme';
import { WordRuby } from '../KanjiPanel';
import { Button, Card, J, ProgressBar, T } from '../ui';
import { BigKanji, Combo, Hearts, useShake } from './DojoBits';
import { ItemSheet } from './ItemSheet';
import { SentenceView } from './SentenceView';

export type BattleResult = {
  correct: number;
  answered: number;
  results: Record<string, boolean>; // item key -> answered without mistakes
  xp: number;
  maxCombo: number;
  failed: boolean; // ran out of hearts
  missed: Item[];
};

type Props = {
  questions: Question[];
  /** endless mode: called for more questions (time attack) */
  more?: () => Question | null;
  hearts?: number;
  /** seconds per question (boss); running out counts as a miss */
  perQuestion?: number;
  /** total seconds for the whole round (time attack) */
  total?: number;
  /** called after every answer (reviews grade cards immediately) */
  onAnswer?: (key: string, ok: boolean, xp: number) => void;
  onFinish: (r: BattleResult) => void;
};

const mult = (combo: number) => 1 + Math.min(2, Math.floor(combo / 3) * 0.5);

export function Battle({ questions: initial, more, hearts: maxHearts, perQuestion, total, onAnswer, onFinish }: Props) {
  const p = useTheme();
  const { settings } = useStore();
  const [qs, setQs] = useState(initial);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null); // -1 = timed out / wrong build
  const [built, setBuilt] = useState<number[]>([]); // tile indexes for build questions
  const [hearts, setHearts] = useState(maxHearts ?? 0);
  const [combo, setCombo] = useState(0);
  const st = useRef({ correct: 0, answered: 0, xp: 0, maxCombo: 0, results: {} as Record<string, boolean>, missed: [] as Item[] });
  const [sheet, setSheet] = useState<Item | null>(null);
  const [qLeft, setQLeft] = useState(perQuestion ?? 0);
  const [tLeft, setTLeft] = useState(total ?? 0);
  const finished = useRef(false);
  const { style: shakeStyle, shake } = useShake();
  const q = qs[i];
  const answered = chosen !== null;

  const finish = useCallback(
    (failed: boolean) => {
      if (finished.current) return;
      finished.current = true;
      const s = st.current;
      onFinish({ correct: s.correct, answered: s.answered, results: s.results, xp: s.xp, maxCombo: s.maxCombo, failed, missed: s.missed });
    },
    [onFinish],
  );

  const record = useCallback(
    (items: Item[], ok: boolean) => {
      const s = st.current;
      s.answered += 1;
      let gained = 0;
      if (ok) {
        s.correct += 1;
        const c = combo + 1;
        gained = Math.round(10 * mult(c));
        s.xp += gained;
        s.maxCombo = Math.max(s.maxCombo, c);
        setCombo(c);
      } else {
        setCombo(0);
        shake();
        if (maxHearts) setHearts((h) => h - 1);
      }
      for (const it of items) {
        s.results[it.key] = (s.results[it.key] ?? true) && ok;
        if (!ok && !s.missed.some((m) => m.key === it.key)) s.missed.push(it);
        onAnswer?.(it.key, ok, ok ? Math.round(gained / items.length) : 0);
      }
    },
    [combo, maxHearts, onAnswer, shake],
  );

  const goNext = useCallback(() => {
    if (finished.current) return;
    if (maxHearts && hearts <= 0) return finish(true);
    let list = qs;
    if (i + 1 >= list.length && more) {
      const nq = more();
      if (nq) {
        list = [...list, nq];
        setQs(list);
      }
    }
    if (i + 1 >= list.length) return finish(false);
    setI(i + 1);
    setChosen(null);
    setBuilt([]);
    setQLeft(perQuestion ?? 0);
  }, [finish, hearts, i, maxHearts, more, perQuestion, qs]);

  // speak listening prompts
  useEffect(() => {
    if (q?.kind === 'listen' && q.word) speakJa(q.word.r, settings.speechRate);
  }, [q, settings.speechRate]);

  // per-question timer: running out counts as a miss
  const recordRef = useRef(record);
  useEffect(() => {
    recordRef.current = record;
  });
  useEffect(() => {
    if (!perQuestion || answered || !q || q.kind === 'match') return;
    const start = Date.now();
    const t = setInterval(() => {
      const left = perQuestion - (Date.now() - start) / 1000;
      if (left > 0) return setQLeft(left);
      clearInterval(t);
      setQLeft(0);
      setChosen(-1);
      recordRef.current([q.item], false);
    }, 100);
    return () => clearInterval(t);
  }, [perQuestion, answered, q]);

  // whole-round timer
  useEffect(() => {
    if (!total) return;
    const t = setInterval(() => setTLeft((x) => Math.max(0, x - 0.1)), 100);
    return () => clearInterval(t);
  }, [total]);
  useEffect(() => {
    if (total && tLeft <= 0) finish(false);
  }, [tLeft, total, finish]);

  // quick auto-advance after a correct answer keeps the game moving
  const lastCorrect = answered && q && q.kind !== 'match' && (q.kind === 'build' ? chosen === 1 : chosen === q.answer);
  // timed rounds also move on by themselves after a miss
  const autoNext = !!lastCorrect || (!!total && answered && q?.kind !== 'match');
  useEffect(() => {
    if (!autoNext) return;
    const t = setTimeout(goNext, total ? (lastCorrect ? 350 : 1100) : 900);
    return () => clearTimeout(t);
  }, [autoNext, lastCorrect, goNext, total]);

  if (!q) return null;

  const choose = (oi: number) => {
    if (answered) return;
    setChosen(oi);
    const ok = oi === q.answer;
    record([q.item], ok);
    if (q.word && q.kind !== 'listen') speakJa(q.word.r, settings.speechRate);
  };

  const target = q.target ? Array.from(q.target) : [];
  const tapTile = (ti: number) => {
    if (answered || built.includes(ti)) return;
    const nb = [...built, ti];
    setBuilt(nb);
    if (nb.length === target.length) {
      const ok = nb.map((x) => q.tiles![x]).join('') === q.target;
      setChosen(ok ? 1 : -1);
      record([q.item], ok);
      if (q.word) speakJa(q.word.r, settings.speechRate);
    }
  };

  const progressValue = total ? tLeft / total : (i + (answered ? 1 : 0)) / qs.length;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {maxHearts ? <Hearts n={hearts} max={maxHearts} /> : null}
        <View style={{ flex: 1 }}>
          <ProgressBar value={progressValue} color={total ? (tLeft < 10 ? p.danger : p.gold) : p.shu} />
        </View>
        {total ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: tLeft < 10 ? p.danger : p.ink, minWidth: 34, textAlign: 'right' }}>{Math.ceil(tLeft)}s</Text>
        ) : (
          <T v="caption">
            {i + 1}/{qs.length}
          </T>
        )}
        <Combo n={combo} />
      </View>
      {perQuestion && q.kind !== 'match' ? (
        <View style={{ height: 3, backgroundColor: p.bgAlt, borderRadius: 2 }}>
          <View style={{ height: 3, width: `${(qLeft / perQuestion) * 100}%`, backgroundColor: qLeft < 4 ? p.danger : p.ai, borderRadius: 2 }} />
        </View>
      ) : null}

      <T v="label" center style={{ marginTop: 8 }}>
        {KIND_LABEL[q.kind]}
      </T>

      {q.kind === 'match' ? (
        <MatchBoard
          key={i}
          q={q}
          onDone={(wrongKeys) => {
            const items = q.pairs!.map((x) => x.item);
            const good = items.filter((it) => !wrongKeys.has(it.key));
            const bad = items.filter((it) => wrongKeys.has(it.key));
            if (good.length) record(good, true);
            if (bad.length) record(bad, false);
            setTimeout(goNext, 500);
          }}
        />
      ) : (
        <Animated.View style={[{ gap: 14 }, shakeStyle]}>
          <Prompt q={q} answered={answered} correct={!!lastCorrect} />
          {q.kind === 'build' ? (
            <BuildPad q={q} built={built} answered={answered} onTile={tapTile} onUndo={() => !answered && setBuilt((b) => b.slice(0, -1))} />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              {q.options.map((o, oi) => {
                const isAns = answered && oi === q.answer;
                const isWrong = answered && oi === chosen && oi !== q.answer;
                const kanjiOpt = q.kind === 'kFromMeaning' || q.kind === 'kComplete';
                return (
                  <Pressable
                    key={oi}
                    onPress={() => choose(oi)}
                    style={({ pressed }) => [
                      styles.opt,
                      {
                        width: kanjiOpt ? '22%' : '47%',
                        borderColor: isAns ? p.matcha : isWrong ? p.danger : p.line,
                        backgroundColor: isAns ? p.matchaSoft : isWrong ? p.shuSoft : pressed ? p.bgAlt : p.card,
                        opacity: answered && !isAns && !isWrong ? 0.55 : 1,
                      },
                    ]}
                  >
                    {kanjiOpt ? (
                      <BigKanji c={o} size={34} />
                    ) : q.optJa ? (
                      <J size={o.length > 6 ? 17 : 21} bold={q.kind !== 'reading'} style={{ textAlign: 'center' }}>{o}</J>
                    ) : (
                      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: p.ink, textAlign: 'center' }} numberOfLines={3}>
                        {o}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </Animated.View>
      )}

      {answered && q.kind !== 'match' ? (
        <Feedback q={q} correct={!!lastCorrect} timedOut={chosen === -1 && q.kind !== 'build'} onNext={goNext} onDetails={() => setSheet(q.item)} last={!more && i + 1 >= qs.length} out={!!maxHearts && hearts <= 0} />
      ) : null}
      <ItemSheet item={sheet} onClose={() => setSheet(null)} />
    </View>
  );
}

function Prompt({ q, answered, correct }: { q: Question; answered: boolean; correct: boolean }) {
  const p = useTheme();
  const { settings } = useStore();
  const w = q.word;
  const box = { alignItems: 'center' as const, justifyContent: 'center' as const, minHeight: 150, paddingVertical: 8 };
  switch (q.kind) {
    case 'meaning':
    case 'reading':
    case 'build':
      return (
        <View style={box}>
          {answered && w ? <WordRuby w={w} size={w.w.length > 5 ? 34 : 46} /> : <J bold size={w!.w.length > 5 ? 38 : 54}>{w!.w}</J>}
          {q.kind === 'build' ? <T v="caption" style={{ marginTop: 6 }}>{wordMeaning(w!)}</T> : null}
        </View>
      );
    case 'fromMeaning':
      return (
        <View style={box}>
          <T v="display" center>{wordMeaning(w!)}</T>
          {answered ? <T v="caption">{w!.r}</T> : null}
        </View>
      );
    case 'listen':
      return (
        <View style={box}>
          <Pressable onPress={() => speakJa(w!.r, settings.speechRate)} style={[styles.listen, { borderColor: p.ai, backgroundColor: p.aiSoft }]}>
            <Text style={{ fontSize: 40 }}>🔊</Text>
          </Pressable>
          <T v="caption" style={{ marginTop: 8 }}>{answered ? `${w!.r} · ${wordMeaning(w!)}` : 'Tap to hear it again'}</T>
        </View>
      );
    case 'cloze':
      return (
        <Card style={{ gap: 8, paddingVertical: 18 }}>
          <SentenceView s={q.sentence!} size={21} furigana={settings.furigana !== 'none'} blank reveal={answered ? (correct ? 'right' : 'wrong') : undefined} highlight={false} />
          <T v="italic">{q.sentence!.e}</T>
          {!answered ? <T v="caption">The word may appear in a different form in the sentence.</T> : null}
        </Card>
      );
    case 'kMeaning':
      return (
        <View style={box}>
          <BigKanji c={q.kanji!} size={110} />
        </View>
      );
    case 'kFromMeaning':
      return (
        <View style={box}>
          <T v="display" center>{kanjiMeaning(q.kanji!)}</T>
          {answered ? <T v="caption">{DKANJI[q.kanji!].on.slice(0, 2).join('、')}</T> : null}
        </View>
      );
    case 'kComplete': {
      const word = w!;
      return (
        <View style={box}>
          {answered ? (
            <WordRuby w={word} highlight={q.kanji} size={46} />
          ) : (
            <View style={{ alignItems: 'center' }}>
              <J size={20} color={p.muted}>{word.r}</J>
              <View style={{ flexDirection: 'row' }}>
                {Array.from(word.w).map((c, ci) =>
                  c === q.kanji ? (
                    <View key={ci} style={{ width: 52, height: 60, borderWidth: 2, borderStyle: 'dashed', borderColor: p.shu, borderRadius: 8, marginHorizontal: 2 }} />
                  ) : (
                    <J key={ci} bold size={48} style={{ lineHeight: 62 }}>{c}</J>
                  ),
                )}
              </View>
            </View>
          )}
          <T v="caption" style={{ marginTop: 6 }}>{wordMeaning(word)}</T>
        </View>
      );
    }
    default:
      return null;
  }
}

function BuildPad({ q, built, answered, onTile, onUndo }: { q: Question; built: number[]; answered: boolean; onTile: (i: number) => void; onUndo: () => void }) {
  const p = useTheme();
  const target = Array.from(q.target!);
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        {target.map((_, ti) => {
          const tile = built[ti] !== undefined ? q.tiles![built[ti]] : '';
          return (
            <View key={ti} style={[styles.slot, { borderColor: tile ? p.ink : p.line, backgroundColor: p.card }]}>
              <J size={24}>{tile}</J>
            </View>
          );
        })}
      </View>
      {answered && built.map((x) => q.tiles![x]).join('') !== q.target ? <J size={18} color={p.matcha}>→ {q.target}</J> : null}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 360 }}>
        {q.tiles!.map((t, ti) => {
          const used = built.includes(ti);
          return (
            <Pressable key={ti} disabled={used || answered} onPress={() => onTile(ti)} style={({ pressed }) => [styles.tile, { borderColor: p.line, backgroundColor: used ? p.bgAlt : pressed ? p.goldSoft : p.card, opacity: used ? 0.35 : 1 }]}>
              <J size={24}>{t}</J>
            </Pressable>
          );
        })}
      </View>
      {!answered && built.length ? <Button kind="ghost" small label="⌫ Undo" onPress={onUndo} /> : null}
    </View>
  );
}

function MatchBoard({ q, onDone }: { q: Question; onDone: (wrong: Set<string>) => void }) {
  const p = useTheme();
  const pairs = q.pairs!;
  const right = q.order!.map((i) => pairs[i]);
  const [selL, setSelL] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [wrong] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<number | null>(null);

  const pickRight = (ri: number) => {
    if (selL === null) return;
    const rp = right[ri];
    if (rp === pairs[selL]) {
      const nd = new Set(done).add(selL);
      setDone(nd);
      setSelL(null);
      if (nd.size === pairs.length) onDone(wrong);
    } else {
      wrong.add(pairs[selL].item.key);
      setFlash(ri);
      setTimeout(() => setFlash(null), 350);
      setSelL(null);
    }
  };

  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 2, gap: 8 }}>
        {pairs.map((pr, li) => {
          const isDone = done.has(li);
          const sel = selL === li;
          return (
            <Pressable key={li} disabled={isDone} onPress={() => setSelL(li)} style={[styles.matchCell, { borderColor: sel ? p.shu : p.line, backgroundColor: isDone ? p.matchaSoft : sel ? p.shuSoft : p.card, opacity: isDone ? 0.5 : 1 }]}>
              {pr.left.length === 1 ? <BigKanji c={pr.left} size={26} /> : <J bold size={pr.left.length > 5 ? 15 : 19} style={{ textAlign: 'center' }}>{pr.left}</J>}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 3, gap: 8 }}>
        {right.map((pr, ri) => {
          const li = pairs.indexOf(pr);
          const isDone = done.has(li);
          return (
            <Pressable key={ri} disabled={isDone} onPress={() => pickRight(ri)} style={[styles.matchCell, { borderColor: flash === ri ? p.danger : p.line, backgroundColor: isDone ? p.matchaSoft : flash === ri ? p.shuSoft : p.card, opacity: isDone ? 0.5 : 1 }]}>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: p.ink, textAlign: 'center' }} numberOfLines={2}>
                {pr.right}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Feedback({ q, correct, timedOut, onNext, onDetails, last, out }: { q: Question; correct: boolean; timedOut: boolean; onNext: () => void; onDetails: () => void; last: boolean; out: boolean }) {
  const p = useTheme();
  const it = q.item;
  const w = it.kind === 'w' ? WORDS[it.id] : null;
  return (
    <Card style={{ gap: 8, borderColor: correct ? p.matcha : p.danger, borderWidth: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {w ? <WordRuby w={w} size={26} /> : <J brush={hasBrush(it.kind === 'k' ? it.c : '')} size={40} style={{ lineHeight: 50 }}>{it.kind === 'k' ? it.c : ''}</J>}
        <View style={{ flex: 1 }}>
          <T v="h2" color={correct ? p.matcha : p.danger}>{correct ? '正解! Correct' : timedOut ? '時間切れ: out of time' : '残念: not quite'}</T>
          <T v="small" numberOfLines={2}>{w ? w.m : it.kind === 'k' ? DKANJI[it.c].m.slice(0, 3).join(', ') : ''}</T>
        </View>
      </View>
      {!correct ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <Button small kind="secondary" label="Study it" onPress={onDetails} />
          <Button small label={out ? 'See results' : last ? 'Finish' : 'Next'} onPress={onNext} style={{ flex: 1 }} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  opt: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', minHeight: 64 },
  slot: { width: 44, height: 50, borderBottomWidth: 2, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 50, height: 50, borderWidth: 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  matchCell: { minHeight: 52, borderWidth: 1.5, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 6 },
  listen: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
