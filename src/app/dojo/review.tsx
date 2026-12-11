import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Battle, BattleResult } from '../../components/dojo/Battle';
import { ResultView } from '../../components/dojo/ResultView';
import { useTts } from '../../components/dojo/useTts';
import { Button, Screen, Seal, T, TopBar } from '../../components/ui';
import { Item, itemFromKey, itemLevel, useSentences } from '../../lib/dojo';
import { mixedRound } from '../../lib/dojoQuestions';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const MAX = 20;

/** Daily training: spaced-repetition review of Dojo items that are due, graded as you answer */
export default function DojoReview() {
  const p = useTheme();
  const { progress, dojoDue, dojoAnswer } = useStore();
  const [items] = useState<Item[]>(() => dojoDue().slice(0, MAX).map(itemFromKey).filter((x): x is Item => !!x));
  const [result, setResult] = useState<BattleResult | null>(null);
  const tts = useTts();
  const ready = useSentences(items.map(itemLevel));
  const questions = useMemo(
    () => (ready && tts !== null ? mixedRound(items, tts, { seen: (it) => progress.dojo.cards[it.key]?.seen ?? 0 }) : []),
    [ready, tts], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (!items.length) {
    return (
      <Screen>
        <TopBar title="Daily training" />
        <View style={{ alignItems: 'center', gap: 14, marginTop: 40 }}>
          <Seal text="休" size={70} color={p.muted} />
          <T v="title" center>Nothing due right now</T>
          <T v="body" center>Clear a stage to add its words and kanji. They come back here just before you would forget them.</T>
          <Button label="Back to the Dojo" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title="Daily training" />
      {result ? (
        <ResultView
          r={result}
          seal={result.correct / Math.max(1, result.answered) >= 0.8 ? '優' : '良'}
          title="Training done"
          message="Each answer has rescheduled its card. Misses come back soon; the rest wait longer."
        >
          <Button label="Back to the Dojo" onPress={() => router.back()} />
        </ResultView>
      ) : questions.length ? (
        <Battle questions={questions} onAnswer={dojoAnswer} onFinish={setResult} />
      ) : (
        <ActivityIndicator color={p.shu} style={{ marginTop: 60 }} />
      )}
    </Screen>
  );
}
