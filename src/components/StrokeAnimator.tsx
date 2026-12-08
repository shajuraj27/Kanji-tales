import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { STROKES } from '../lib/data';
import { fonts, useTheme } from '../lib/theme';

const STROKE_COLORS = ['#B2402E', '#2E4C6D', '#55703F', '#A9864E', '#7A4E7E', '#3F7C7A', '#9A5B2E', '#5B5F97'];

export function GridBg({ size, color }: { size: number; color: string }) {
  return (
    <G>
      <Rect x={1} y={1} width={107} height={107} fill="none" stroke={color} strokeWidth={0.8} rx={4} />
      <Line x1={54.5} y1={2} x2={54.5} y2={107} stroke={color} strokeWidth={0.6} strokeDasharray="2,3" />
      <Line x1={2} y1={54.5} x2={107} y2={54.5} stroke={color} strokeWidth={0.6} strokeDasharray="2,3" />
    </G>
  );
}

/**
 * Animated stroke order diagram based on KanjiVG data.
 * progress = number of strokes drawn (fractional while animating).
 */
export function StrokeAnimator({
  kanji,
  size = 200,
  autoPlay = true,
  colorful = true,
  controls = true,
}: {
  kanji: string;
  size?: number;
  autoPlay?: boolean;
  colorful?: boolean;
  controls?: boolean;
}) {
  const p = useTheme();
  const data = STROKES[kanji];
  const n = data?.p.length || 0;
  const [progress, setProgress] = useState(autoPlay ? 0 : n);
  const [playing, setPlaying] = useState(autoPlay);
  const [showNums, setShowNums] = useState(true);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);
  const progRef = useRef(progress);
  progRef.current = progress;

  const stop = () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
  };

  const tick = useCallback(
    (t: number) => {
      if (!data) return;
      const dt = last.current ? t - last.current : 16;
      last.current = t;
      const cur = progRef.current;
      const i = Math.min(n - 1, Math.floor(cur));
      // duration of a stroke scales with its length; short pause between strokes
      const dur = 260 + (data.l[i] || 60) * 7;
      let next = cur + dt / dur;
      if (next >= n) {
        setProgress(n);
        setPlaying(false);
        stop();
        return;
      }
      setProgress(next);
      raf.current = requestAnimationFrame(tick);
    },
    [data, n],
  );

  useEffect(() => {
    if (playing) {
      last.current = 0;
      raf.current = requestAnimationFrame(tick);
    }
    return stop;
  }, [playing, tick]);

  useEffect(() => {
    setProgress(autoPlay ? 0 : n);
    setPlaying(autoPlay);
  }, [kanji]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return null;

  const play = () => {
    stop();
    setProgress(0);
    setPlaying(true);
  };
  const step = (d: number) => {
    stop();
    setPlaying(false);
    setProgress((pr) => Math.max(0, Math.min(n, Math.round(d > 0 ? Math.floor(pr) + 1 : Math.ceil(pr) - 1))));
  };

  const current = Math.min(n - 1, Math.floor(progress));
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, backgroundColor: p.card, borderRadius: 12 }}>
        <Svg width={size} height={size} viewBox="0 0 109 109">
          <GridBg size={size} color={p.line} />
          {/* faint full kanji underneath */}
          {data.p.map((d, i) => (
            <Path key={'bg' + i} d={d} stroke={p.line} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {data.p.map((d, i) => {
            const len = data.l[i];
            const f = Math.max(0, Math.min(1, progress - i));
            if (f <= 0) return null;
            const col = colorful ? STROKE_COLORS[i % STROKE_COLORS.length] : p.ink;
            return (
              <Path
                key={i}
                d={d}
                stroke={f < 1 || i === current ? p.shu : col}
                strokeWidth={3.4}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${len} ${len}`}
                strokeDashoffset={len * (1 - f)}
              />
            );
          })}
          {/* start dot of the stroke being drawn */}
          {progress < n && data.q[current] ? (
            <Circle cx={data.q[current][0][0]} cy={data.q[current][0][1]} r={2.6} fill={p.shu} opacity={0.9} />
          ) : null}
          {showNums &&
            data.n.map(([x, y], i) =>
              i < Math.ceil(progress) ? (
                <SvgText key={'n' + i} x={x} y={y} fontSize={7} fill={colorful ? STROKE_COLORS[i % STROKE_COLORS.length] : p.muted} fontWeight="bold">
                  {i + 1}
                </SvgText>
              ) : null,
            )}
        </Svg>
      </View>
      {controls ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <CtrlBtn label="◀" onPress={() => step(-1)} />
          <CtrlBtn label={playing ? '❚❚' : '▶'} wide onPress={() => (playing ? (stop(), setPlaying(false)) : progress >= n ? play() : setPlaying(true))} />
          <CtrlBtn label="▶|" onPress={() => step(1)} />
          <CtrlBtn label="↻" onPress={play} />
          <CtrlBtn label="#" active={showNums} onPress={() => setShowNums((s) => !s)} />
        </View>
      ) : null}
      {controls ? (
        <Text style={{ fontFamily: fonts.body, color: p.muted, fontSize: 13, marginTop: 6 }}>
          Stroke {Math.min(n, Math.max(1, Math.ceil(progress)))} of {n}
        </Text>
      ) : null}
    </View>
  );
}

function CtrlBtn({ label, onPress, wide, active }: { label: string; onPress: () => void; wide?: boolean; active?: boolean }) {
  const p = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        minWidth: wide ? 54 : 38,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? p.shuSoft : p.bgAlt,
        opacity: pressed ? 0.7 : 1,
        paddingHorizontal: 8,
      })}
    >
      <Text style={{ color: active ? p.shu : p.ink, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
