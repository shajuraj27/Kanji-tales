import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { StrokeAnimator } from '../../components/StrokeAnimator';
import { Button, J, Pill, Screen, Segmented, T, TopBar } from '../../components/ui';
import { PadMode, WritingPad } from '../../components/WritingPad';
import { hiraToKata, KANJI, splitKun } from '../../lib/data';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const MODES: { value: PadMode; label: string }[] = [
  { value: 'trace', label: '1 · Trace' },
  { value: 'guide', label: '2 · Hints' },
  { value: 'memory', label: '3 · Memory' },
];

export default function WriteRoute() {
  const { c, set } = useLocalSearchParams<{ c: string; set?: string }>();
  return <WriteScreen key={c} c={c} set={set} />;
}

function WriteScreen({ c, set }: { c: string; set?: string }) {
  const k = decodeURIComponent(c || '');
  const list = set ? Array.from(decodeURIComponent(set)) : [k];
  const p = useTheme();
  const { width } = useWindowDimensions();
  const { recordWrite, grade, progress } = useStore();
  const [mode, setMode] = useState<PadMode>('trace');
  const [watch, setWatch] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const info = KANJI[k];
  const size = Math.min(340, width - 48);
  const idx = list.indexOf(k);
  const nextK = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

  if (!info) return <Screen><TopBar /><T>Unknown kanji.</T></Screen>;

  const onComplete = (mistakes: number) => {
    setResult(mistakes);
    recordWrite(k, mistakes === 0);
    if (mode === 'memory' && progress.cards[k]) grade(k, mistakes === 0 ? 'good' : mistakes <= 2 ? 'hard' : 'again');
  };
  const goMode = (m: PadMode) => {
    setMode(m);
    setResult(null);
    setResetKey((r) => r + 1);
  };
  const goNextKanji = () => {
    if (nextK) router.replace(`/write/${encodeURIComponent(nextK)}?set=${encodeURIComponent(list.join(''))}`);
  };

  return (
    <Screen>
      <TopBar title="Writing practice" right={list.length > 1 ? <Pill text={`${idx + 1} / ${list.length}`} /> : null} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <J brush size={48} style={{ lineHeight: 60 }}>{mode === 'memory' && result === null ? '？' : k}</J>
        <View style={{ flex: 1 }}>
          <T v="h2">{info.m.slice(0, 3).join(', ')}</T>
          <J size={15} color={p.ai}>{info.on.map(hiraToKata).join('、')}</J>
          <J size={15} color={p.matcha}>{info.kun.slice(0, 4).map((r) => { const s = splitKun(r); return s.stem + (s.okuri ? '(' + s.okuri + ')' : ''); }).join('、')}</J>
        </View>
        <Pill text={`${info.s} strokes`} />
      </View>

      <Segmented options={MODES} value={mode} onChange={goMode} />
      <T v="caption" center style={{ marginVertical: 10 }}>
        {mode === 'trace'
          ? 'Trace over the grey kanji. Start each stroke at the red dot.'
          : mode === 'guide'
            ? 'Write on your own. If you slip, the next stroke is shown.'
            : 'Write it from memory. A hint appears after two misses.'}
      </T>

      <WritingPad kanji={k} mode={mode} size={size} onComplete={onComplete} resetKey={resetKey} />

      {result !== null ? (
        <View style={{ alignItems: 'center', gap: 10, marginTop: 4 }}>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Button kind="secondary" label="Again" icon="↻" onPress={() => goMode(mode)} />
            {mode !== 'memory' ? (
              <Button label={mode === 'trace' ? 'Now with hints' : 'Now from memory'} onPress={() => goMode(mode === 'trace' ? 'guide' : 'memory')} />
            ) : nextK ? (
              <Button label={`Next: ${nextK}`} icon="次" onPress={goNextKanji} />
            ) : (
              <Button label="Done" onPress={() => router.back()} />
            )}
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <Button kind="ghost" small label={watch ? 'Hide stroke order' : 'Watch the stroke order'} onPress={() => setWatch((w) => !w)} />
        </View>
      )}
      {watch ? (
        <View style={{ marginTop: 10 }}>
          <StrokeAnimator kanji={k} size={200} />
        </View>
      ) : null}
    </Screen>
  );
}
