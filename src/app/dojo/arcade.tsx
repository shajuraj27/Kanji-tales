import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Battle, BattleResult } from '../../components/dojo/Battle';
import { ResultView } from '../../components/dojo/ResultView';
import { Button, Card, Pill, Screen, Seal, T, TopBar } from '../../components/ui';
import { shuffle } from '../../lib/data';
import { DSTAGES, Item, itemFromKey, stageItems } from '../../lib/dojo';
import { makeMatch, Question, quickQuestion } from '../../lib/dojoQuestions';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const MODES = {
  time: { seal: '速', title: 'Time attack', seconds: 60, rules: 'Answer as many as you can in 60 seconds. Combos multiply your score.' },
  match: { seal: '合', title: 'Match rush', seconds: 90, rules: 'Clear as many matching boards as you can in 90 seconds.' },
} as const;

/** Arcade: quick score-chasing rounds over the words and kanji you have learned in the Dojo */
export default function Arcade() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = params.mode === 'match' ? 'match' : 'time';
  const cfg = MODES[mode];
  const p = useTheme();
  const { progress, dojoArcade } = useStore();
  const [phase, setPhase] = useState<'intro' | 'play' | 'result'>('intro');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [newBest, setNewBest] = useState(false);

  const [pool, setPool] = useState<Item[]>([]);
  const [first, setFirst] = useState<Question[]>([]);
  const next = () => (mode === 'time' ? quickQuestion(pool, false) : makeMatch(shuffle(pool).slice(0, 8)));
  const best = progress.dojo.best[mode];

  const start = () => {
    const learned = Object.keys(progress.dojo.cards).map(itemFromKey).filter((x): x is Item => !!x);
    const items = learned.length >= 8 ? learned : DSTAGES.slice(0, 3).flatMap(stageItems);
    const q = mode === 'time' ? quickQuestion(items, false) : makeMatch(shuffle(items).slice(0, 8));
    setPool(items);
    setFirst(q ? [q] : []);
    setAttempt((a) => a + 1);
    setResult(null);
    setPhase('play');
  };

  const onFinish = (r: BattleResult) => {
    setNewBest(r.xp > best);
    dojoArcade(mode, r.xp);
    setResult(r);
    setPhase('result');
  };

  return (
    <Screen>
      <TopBar title={cfg.title} right={best ? <Pill text={`Best ${best}`} /> : undefined} />
      {phase === 'intro' ? (
        <View style={{ alignItems: 'center', gap: 14, marginTop: 10 }}>
          <Seal text={cfg.seal} size={90} color={mode === 'time' ? p.shu : p.ai} />
          <T v="display" center>{cfg.title}</T>
          <Card style={{ alignSelf: 'stretch', gap: 6 }}>
            <T v="small">{cfg.rules}</T>
            <T v="caption">{Object.keys(progress.dojo.cards).length >= 8 ? `Drawing from the ${Object.keys(progress.dojo.cards).length} items you have learned.` : 'Clear a few stages to play with your own words. Until then, the first N5 stages are used.'}</T>
          </Card>
          <Button label="Start" icon="始" onPress={start} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : phase === 'play' ? (
        first.length ? (
          <Battle key={attempt} questions={first} more={next} total={cfg.seconds} onFinish={onFinish} />
        ) : (
          <ActivityIndicator color={p.shu} style={{ marginTop: 60 }} />
        )
      ) : result ? (
        <ResultView r={result} seal={newBest ? '新' : cfg.seal} title={`${result.xp} points`} message={newBest ? 'A new personal best!' : best ? `Your best is ${Math.max(best, result.xp)}.` : 'Nice run.'}>
          <Button label="Play again" onPress={start} />
          <Button kind="ghost" label="Back to the Dojo" onPress={() => router.back()} />
        </ResultView>
      ) : null}
    </Screen>
  );
}
