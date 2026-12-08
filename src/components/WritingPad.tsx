import { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, PanResponder, Platform, Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { STROKES } from '../lib/data';
import { fonts, useTheme } from '../lib/theme';
import { GridBg } from './StrokeAnimator';

export type PadMode = 'trace' | 'guide' | 'memory';
type Pt = [number, number];

function resample(pts: Pt[], n = 16): Pt[] {
  if (pts.length < 2) return Array(n).fill(pts[0] || [0, 0]);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const step = total / (n - 1);
  const out: Pt[] = [pts[0]];
  let acc = 0;
  let target = step;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (seg > 0 && acc + seg >= target && out.length < n) {
      const t = (target - acc) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      target += step;
    }
    acc += seg;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

function avgDist(a: Pt[], b: Pt[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]);
  return s / a.length;
}

function strokeLen(pts: Pt[]) {
  let t = 0;
  for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return t;
}

/** Compare a drawn stroke to expected stroke i. Returns verdict. */
function judge(drawn: Pt[], expected: Pt[][], i: number): 'ok' | 'direction' | { order: number } | 'shape' {
  const d = resample(drawn);
  const exp = expected[i];
  const expLen = strokeLen(exp);
  const tol = Math.max(13, Math.min(20, expLen * 0.32));
  const fwd = avgDist(d, exp);
  if (fwd < tol) return 'ok';
  const rev = avgDist(d.slice().reverse(), exp);
  if (rev < tol) return 'direction';
  for (let j = i + 1; j < expected.length; j++) {
    if (avgDist(d, expected[j]) < tol * 0.85) return { order: j };
  }
  return 'shape';
}

export function WritingPad({
  kanji,
  mode,
  size = 300,
  onComplete,
  resetKey,
}: {
  kanji: string;
  mode: PadMode;
  size?: number;
  onComplete: (mistakes: number) => void;
  resetKey?: number;
}) {
  const p = useTheme();
  const data = STROKES[kanji];
  const n = data?.p.length || 0;
  const [done, setDone] = useState(0);
  const [live, setLive] = useState<Pt[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [missesHere, setMissesHere] = useState(0);
  const [msg, setMsg] = useState<{ text: string; good?: boolean } | null>(null);
  const [flash, setFlash] = useState<Pt[] | null>(null);
  const pts = useRef<Pt[]>([]);
  const state = useRef({ done: 0, missesHere: 0, mistakes: 0 });
  state.current = { done, missesHere, mistakes };
  const scale = 109 / size;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    setDone(0);
    setLive([]);
    setMistakes(0);
    setMissesHere(0);
    setMsg(null);
    setFlash(null);
  }, [kanji, mode, resetKey]);

  const toPt = (e: GestureResponderEvent): Pt => {
    const ne = e.nativeEvent as any;
    let x = ne.locationX;
    let y = ne.locationY;
    if (Platform.OS === 'web' && ne.offsetX != null && ne.target === ne.currentTarget) {
      x = ne.offsetX;
      y = ne.offsetY;
    }
    return [Math.max(0, Math.min(109, x * scale)), Math.max(0, Math.min(109, y * scale))];
  };

  const finishStroke = () => {
    const drawn = pts.current;
    pts.current = [];
    setLive([]);
    if (!data || state.current.done >= n) return;
    if (strokeLen(drawn) < 3) return; // a tap
    const i = state.current.done;
    const v = judge(drawn, data.q as Pt[][], i);
    if (v === 'ok') {
      const nd = i + 1;
      setDone(nd);
      setMissesHere(0);
      setMsg(null);
      if (nd >= n) {
        setMsg({ text: state.current.mistakes === 0 ? 'Perfect! 完璧' : 'Well written!', good: true });
        onCompleteRef.current(state.current.mistakes);
      }
      return;
    }
    setFlash(drawn);
    setTimeout(() => setFlash(null), 450);
    setMistakes((m) => m + 1);
    setMissesHere((m) => m + 1);
    if (v === 'direction') setMsg({ text: `Right shape, wrong direction. Stroke ${i + 1} starts at the dot.` });
    else if (typeof v === 'object') setMsg({ text: `That's stroke ${v.order + 1}. Write stroke ${i + 1} first.` });
    else setMsg({ text: `Not quite. Try stroke ${i + 1} again.` });
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          pts.current = [toPt(e)];
          setLive(pts.current);
        },
        onPanResponderMove: (e) => {
          const pt = toPt(e);
          const last = pts.current[pts.current.length - 1];
          if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) > 0.8) {
            pts.current = [...pts.current, pt];
            setLive(pts.current);
          }
        },
        onPanResponderRelease: finishStroke,
        onPanResponderTerminate: finishStroke,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kanji, mode, size, n],
  );

  if (!data) return null;
  const showHint = mode === 'trace' || (mode === 'guide' && missesHere >= 1) || (mode === 'memory' && missesHere >= 2);
  const showAllGuide = mode === 'trace';

  return (
    <View style={{ alignItems: 'center' }}>
      <View
        {...responder.panHandlers}
        style={[
          { width: size, height: size, backgroundColor: p.card, borderRadius: 14, borderWidth: 1, borderColor: p.line, overflow: 'hidden' },
          Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as any) : null,
        ]}
      >
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Svg width={size} height={size} viewBox="0 0 109 109">
            <GridBg size={size} color={p.line} />
            {showAllGuide &&
              data.p.map((d, i) => (
                <Path key={'g' + i} d={d} stroke={p.line} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              ))}
            {showHint && done < n ? (
              <>
                <Path d={data.p[done]} stroke={p.gold} opacity={0.55} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <Circle cx={data.q[done][0][0]} cy={data.q[done][0][1]} r={3.2} fill={p.shu} />
              </>
            ) : null}
            {data.p.slice(0, done).map((d, i) => (
              <Path key={'d' + i} d={d} stroke={p.ink} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {flash ? (
              <Polyline points={flash.map((q) => q.join(',')).join(' ')} stroke={p.danger} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
            ) : null}
            {live.length > 1 ? (
              <Polyline points={live.map((q) => q.join(',')).join(' ')} stroke={p.ink} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
            ) : null}
          </Svg>
        </View>
      </View>
      <View style={{ minHeight: 44, justifyContent: 'center', marginTop: 8 }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, textAlign: 'center', color: msg?.good ? p.matcha : msg ? p.danger : p.muted }}>
          {msg ? msg.text : done < n ? `Stroke ${done + 1} of ${n}` : ''}
        </Text>
      </View>
    </View>
  );
}
