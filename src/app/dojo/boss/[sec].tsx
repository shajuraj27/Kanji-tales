import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Battle, BattleResult } from '../../../components/dojo/Battle';
import { dojoLevelColor } from '../../../components/dojo/DojoBits';
import { ResultView } from '../../../components/dojo/ResultView';
import { useTts } from '../../../components/dojo/useTts';
import { Button, Card, J, Pill, Screen, Seal, T, TopBar } from '../../../components/ui';
import { shuffle } from '../../../lib/data';
import { bossUnlocked, getSection, getStage, sectionsOf, stageItems, useSentences } from '../../../lib/dojo';
import { mixedRound } from '../../../lib/dojoQuestions';
import { useStore } from '../../../lib/store';
import { useTheme } from '../../../lib/theme';

const COUNT = 20;
const PASS = 0.7;
const SECONDS = 15;

/** Section gate: a timed mixed test over every stage in the section. Passing opens the next section. */
export default function BossScreen() {
  const { sec } = useLocalSearchParams<{ sec: string }>();
  return <Boss key={sec} secParam={sec} />;
}

function Boss({ secParam }: { secParam: string }) {
  const p = useTheme();
  const { progress, settings, dojoFinishBoss } = useStore();
  const sec = getSection(Number(secParam));
  const [phase, setPhase] = useState<'intro' | 'battle' | 'result'>('intro');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<BattleResult | null>(null);
  const tts = useTts();
  const ready = useSentences(sec ? [sec.l] : []);

  const questions = useMemo(() => {
    if (!sec || phase !== 'battle' || !ready || tts === null) return [];
    const items = shuffle(sec.st.flatMap((id) => stageItems(getStage(id)!))).slice(0, COUNT);
    return mixedRound(items, tts, { seen: (it) => progress.dojo.cards[it.key]?.seen ?? 0, noMatch: true });
  }, [sec, phase, ready, tts, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sec) return <Screen><TopBar title="Gate not found" /></Screen>;
  const color = dojoLevelColor(p, sec.l);
  const open = bossUnlocked(progress.dojo, sec.id, settings.unlockAll);
  const best = progress.dojo.bosses[sec.id]?.best;
  const nextSec = sectionsOf(sec.l).find((s) => s.n === sec.n + 1);

  const onFinish = (r: BattleResult) => {
    setResult(r);
    setPhase('result');
    const pct = r.answered ? r.correct / r.answered : 0;
    if (!r.failed && pct >= PASS) dojoFinishBoss(sec.id, Math.round(pct * 100), r.results, r.xp + 100);
  };

  const pct = result && result.answered ? result.correct / result.answered : 0;
  const passed = !!result && !result.failed && pct >= PASS;

  return (
    <Screen>
      <TopBar title={`N${sec.l} · Section ${sec.n} gate`} right={best ? <Pill text={`Best ${best}%`} /> : undefined} />
      {phase === 'intro' ? (
        <View style={{ alignItems: 'center', gap: 14, marginTop: 10 }}>
          <Seal text="関" size={96} color={color} />
          <T v="display" center>The Gate Keeper</T>
          <J size={16} color={p.muted}>関所の番人</J>
          <Card style={{ alignSelf: 'stretch', gap: 6 }}>
            <T v="small">• {COUNT} mixed questions from all {sec.st.length} stages of this section</T>
            <T v="small">• {SECONDS} seconds per question, 3 hearts</T>
            <T v="small">• Score {Math.round(PASS * 100)}% or more to pass and open the next section</T>
          </Card>
          {!open ? <Pill text="Clear every stage of this section first" /> : null}
          <Button label="Challenge the gate" icon="戦" disabled={!open} onPress={() => setPhase('battle')} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : phase === 'battle' ? (
        questions.length ? (
          <Battle key={attempt} questions={questions} hearts={3} perQuestion={SECONDS} onFinish={onFinish} />
        ) : (
          <ActivityIndicator color={p.shu} style={{ marginTop: 60 }} />
        )
      ) : result ? (
        <ResultView
          r={result}
          seal={passed ? '通' : '負'}
          sealColor={passed ? color : p.muted}
          title={passed ? 'Gate opened!' : 'The gate holds'}
          message={passed ? `${Math.round(pct * 100)}%. The next section is open.` : result.failed ? 'Out of hearts. Review the stages and try again.' : `${Math.round(pct * 100)}%. You need ${Math.round(PASS * 100)}% to pass.`}
        >
          {passed && nextSec ? <Button label={`Section ${nextSec.n}`} icon="進" onPress={() => router.replace(`/dojo/stage/${nextSec.st[0]}`)} /> : null}
          {!passed ? <Button label="Try again" onPress={() => { setAttempt((a) => a + 1); setPhase('battle'); }} /> : null}
          <Button kind="ghost" label="Back to the Dojo" onPress={() => router.back()} />
        </ResultView>
      ) : null}
    </Screen>
  );
}
