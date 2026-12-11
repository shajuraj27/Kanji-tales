import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Battle, BattleResult } from '../../../components/dojo/Battle';
import { BigKanji, dojoLevelColor, Stars } from '../../../components/dojo/DojoBits';
import { Flashcards } from '../../../components/dojo/Flashcards';
import { ResultView } from '../../../components/dojo/ResultView';
import { useTts } from '../../../components/dojo/useTts';
import { WordRuby } from '../../../components/KanjiPanel';
import { Button, Card, Pill, Screen, T, TopBar } from '../../../components/ui';
import { WORDS } from '../../../lib/data';
import { getSection, getStage, kanjiMeaning, stageItems, stageUnlocked, useSentences, wordMeaning } from '../../../lib/dojo';
import { stageBattle } from '../../../lib/dojoQuestions';
import { useStore } from '../../../lib/store';
import { useTheme } from '../../../lib/theme';

type Phase = 'intro' | 'learn' | 'battle' | 'result';

export default function StageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // "Next stage" replaces the route with a new id: the key starts it fresh
  return <Stage key={id} id={id} />;
}

function Stage({ id }: { id: string }) {
  const p = useTheme();
  const { progress, settings, dojoFinishStage } = useStore();
  const st = getStage(Number(id));
  const [phase, setPhase] = useState<Phase>('intro');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [stars, setStars] = useState(0);
  const tts = useTts();
  const sentsReady = useSentences(st ? [st.l] : []);
  const items = useMemo(() => (st ? stageItems(st) : []), [st]);
  const questions = useMemo(
    () => (phase === 'battle' && sentsReady && tts !== null ? stageBattle(items, tts) : []),
    [phase, sentsReady, tts, items, attempt], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (!st) {
    return (
      <Screen>
        <TopBar title="Stage not found" />
      </Screen>
    );
  }
  const sec = getSection(st.sec)!;
  const idx = sec.st.indexOf(st.id) + 1;
  const color = dojoLevelColor(p, st.l);
  const prevStars = progress.dojo.stages[st.id]?.stars || 0;
  const locked = !stageUnlocked(progress.dojo, st.id, settings.unlockAll);
  const nextId = sec.st[idx];

  const onFinish = (r: BattleResult) => {
    const pct = r.answered ? r.correct / r.answered : 0;
    const s = r.failed ? 0 : pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : 1;
    setStars(s);
    setResult(r);
    setPhase('result');
    if (!r.failed) dojoFinishStage(st.id, s, r.results, r.xp + s * 20);
  };

  const title = `N${st.l} · Section ${sec.n} · Stage ${idx}`;

  return (
    <Screen>
      <TopBar title={title} right={prevStars ? <Stars n={prevStars} /> : undefined} />
      {phase === 'intro' ? (
        <View style={{ gap: 14 }}>
          <Card style={{ gap: 10, borderTopWidth: 4, borderTopColor: color }}>
            <T v="label">In this stage</T>
            {st.k ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {Array.from(st.k).map((c) => (
                  <View key={c} style={{ alignItems: 'center', width: 76, gap: 2 }}>
                    <BigKanji c={c} size={40} color={color} />
                    <T v="caption" center numberOfLines={2}>{kanjiMeaning(c)}</T>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={{ gap: 8 }}>
              {st.w.map((wid) => (
                <View key={wid} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
                  <WordRuby w={WORDS[wid]} size={20} />
                  <T v="small" style={{ flex: 1, paddingBottom: 2 }} numberOfLines={1}>
                    {wordMeaning(WORDS[wid])}
                  </T>
                </View>
              ))}
            </View>
          </Card>
          <T v="caption" center>
            Learn with flashcards, then win the challenge with 3 hearts. Correct answers in a row build a combo for extra XP.
          </T>
          {locked ? <Pill text="Finish the previous stage to unlock this one" style={{ alignSelf: 'center' }} /> : null}
          <Button label="Start learning" icon="学" disabled={locked} onPress={() => setPhase('learn')} />
          {prevStars ? <Button kind="secondary" label="Skip to the challenge" icon="戦" onPress={() => setPhase('battle')} /> : null}
        </View>
      ) : phase === 'learn' ? (
        <Flashcards items={items} onDone={() => setPhase('battle')} onSkip={() => setPhase('battle')} />
      ) : phase === 'battle' ? (
        questions.length ? (
          <Battle key={attempt} questions={questions} hearts={3} onFinish={onFinish} />
        ) : (
          <ActivityIndicator color={p.shu} style={{ marginTop: 60 }} />
        )
      ) : result ? (
        <ResultView
          r={result}
          seal={result.failed ? '負' : stars === 3 ? '優' : stars === 2 ? '良' : '可'}
          sealColor={result.failed ? p.muted : undefined}
          title={result.failed ? 'Out of hearts' : result.correct === result.answered ? 'Perfect!' : stars === 3 ? 'Excellent!' : 'Stage cleared'}
          stars={result.failed ? undefined : stars}
          message={
            result.failed
              ? 'No progress lost. Review the cards and try again.'
              : result.correct === result.answered
                ? 'Every answer right. These words are yours now.'
                : 'Cleared! Missed items come back sooner in your daily training.'
          }
        >
          {result.failed ? (
            <>
              <Button label="Review the cards" onPress={() => { setAttempt((a) => a + 1); setPhase('learn'); }} />
              <Button kind="secondary" label="Retry the challenge" onPress={() => { setAttempt((a) => a + 1); setPhase('battle'); }} />
            </>
          ) : (
            <>
              {nextId ? (
                <Button label="Next stage" icon="進" onPress={() => router.replace(`/dojo/stage/${nextId}`)} />
              ) : (
                <Button label="Face the gate keeper" icon="関" onPress={() => router.replace(`/dojo/boss/${sec.id}`)} />
              )}
              {stars < 3 ? <Button kind="secondary" label="Try for 3 stars" onPress={() => { setAttempt((a) => a + 1); setPhase('battle'); }} /> : null}
            </>
          )}
          <Button kind="ghost" label="Back to the Dojo" onPress={() => router.back()} />
        </ResultView>
      ) : null}
    </Screen>
  );
}
