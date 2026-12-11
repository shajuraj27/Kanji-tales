import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { hiraToKata, STROKES, WORDS } from '../../lib/data';
import { DKANJI, hasBrush, Item, kanjiMeaning, sentencesFor, wordMeaning } from '../../lib/dojo';
import { speakJa } from '../../lib/speech';
import { useStore } from '../../lib/store';
import { fonts, useTheme } from '../../lib/theme';
import { KunChip, WordRuby } from '../KanjiPanel';
import { StrokeAnimator } from '../StrokeAnimator';
import { J, Pill, T } from '../ui';
import { SentenceView } from './SentenceView';

export const dojoLevelColor = (p: ReturnType<typeof useTheme>, l: number) =>
  l === 5 ? p.matcha : l === 4 ? p.ai : l === 3 ? p.shu : l === 2 ? p.gold : p.ink;

/** A big kanji: textbook brush face when the font has it, else mincho */
export function BigKanji({ c, size = 96, color }: { c: string; size?: number; color?: string }) {
  return (
    <J brush={hasBrush(c)} bold={!hasBrush(c)} size={size} color={color} style={{ lineHeight: Math.round(size * 1.25) }}>
      {c}
    </J>
  );
}

export function Hearts({ n, max }: { n: number; max: number }) {
  const p = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {Array.from({ length: max }).map((_, i) => (
        <Text key={i} style={{ fontSize: 18, color: i < n ? p.shu : p.line }}>
          ♥
        </Text>
      ))}
    </View>
  );
}

/** Combo counter that pops when it grows */
export function Combo({ n }: { n: number }) {
  const p = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (n < 2) return;
    scale.setValue(1.35);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 4 }).start();
  }, [n, scale]);
  if (n < 2) return <View style={{ minWidth: 64 }} />;
  return (
    <Animated.View style={{ transform: [{ scale }], flexDirection: 'row', alignItems: 'baseline', gap: 3, minWidth: 64, justifyContent: 'center' }}>
      <J brush size={18} color={p.gold}>連</J>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: p.gold }}>×{n}</Text>
    </Animated.View>
  );
}

/** Shake animation for wrong answers */
export function useShake() {
  const [x] = useState(() => new Animated.Value(0));
  const shake = () =>
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((v) => Animated.timing(x, { toValue: v, duration: 45, useNativeDriver: true })),
    ).start();
  return { style: { transform: [{ translateX: x }] }, shake };
}

export function Stars({ n, size = 16, max = 3 }: { n: number; size?: number; max?: number }) {
  const p = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {Array.from({ length: max }).map((_, i) => (
        <Text key={i} style={{ fontSize: size, color: i < n ? p.gold : p.line, lineHeight: size * 1.2 }}>
          ★
        </Text>
      ))}
    </View>
  );
}

/** Full study view of a word or kanji (used in flashcards' back side and the info sheet) */
export function ItemDetail({ item, onItem, compact }: { item: Item; onItem?: (it: Item) => void; compact?: boolean }) {
  const p = useTheme();
  const { settings } = useStore();
  if (item.kind === 'w') {
    const w = WORDS[item.id];
    const sents = sentencesFor(item.id);
    const kanjiSegs = (w.s || []).filter((s) => s.y !== 'kana');
    return (
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <WordRuby w={w} size={compact ? 34 : 40} />
          <Pressable onPress={() => speakJa(w.r, settings.speechRate)} hitSlop={10} style={{ paddingBottom: 6 }}>
            <Text style={{ fontSize: 20, color: p.ai }}>🔊</Text>
          </Pressable>
          <Pill text={`N${w.l}`} color={p.onAccent} bg={dojoLevelColor(p, w.l)} style={{ marginBottom: 8 }} />
        </View>
        <T v="h2">{w.m}</T>
        {kanjiSegs.length ? (
          <View style={{ gap: 6 }}>
            {kanjiSegs.flatMap((s, si) =>
              Array.from(s.t).map((c, ci) => (
                <Pressable
                  key={`${si}-${ci}`}
                  disabled={!onItem || !DKANJI[c]}
                  onPress={() => onItem?.({ kind: 'k', c, key: 'k' + c })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: p.card, borderRadius: 10, padding: 8, borderWidth: 1, borderColor: p.line }}
                >
                  <BigKanji c={c} size={26} />
                  <View style={{ flex: 1 }}>
                    <T v="small" numberOfLines={1}>{kanjiMeaning(c) || '—'}</T>
                    {s.t.length === 1 ? (
                      <J size={13} color={s.y === 'on' ? p.ai : s.y === 'kun' ? p.matcha : p.muted}>
                        {s.y === 'on' ? `on'yomi ${hiraToKata(s.r)}` : s.y === 'kun' ? `kun'yomi ${s.r}` : `special reading ${s.r}`}
                      </J>
                    ) : null}
                  </View>
                  {DKANJI[c] ? <Pill text={`N${DKANJI[c].l}`} /> : null}
                  {onItem && DKANJI[c] ? <Text style={{ color: p.muted, fontSize: 18 }}>›</Text> : null}
                </Pressable>
              )),
            )}
          </View>
        ) : null}
        {sents.map((s, i) => (
          <View key={i} style={{ gap: 4, borderLeftWidth: 2, borderColor: p.gold, paddingLeft: 10 }}>
            <SentenceView s={s} size={compact ? 17 : 18} furigana={settings.furigana !== 'none'} />
            <T v="italic">{s.e}</T>
          </View>
        ))}
      </View>
    );
  }
  const k = DKANJI[item.c];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {STROKES[item.c] && !compact ? <StrokeAnimator kanji={item.c} size={130} controls={false} /> : <BigKanji c={item.c} size={84} />}
        <View style={{ flex: 1, gap: 4 }}>
          <T v="title">{k.m.slice(0, 3).join(', ')}</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pill text={`N${k.l}`} color={p.onAccent} bg={dojoLevelColor(p, k.l)} />
            {k.s ? <Pill text={`${k.s} strokes`} /> : null}
          </View>
        </View>
      </View>
      {k.on.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'baseline' }}>
          <T v="label" color={p.ai}>On</T>
          <J size={17} bold color={p.ai}>{k.on.map(hiraToKata).join('、')}</J>
        </View>
      ) : null}
      {k.kun.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'baseline' }}>
          <T v="label" color={p.matcha}>Kun</T>
          {k.kun.slice(0, 5).map((r) => (
            <KunChip key={r} k={r} color={p.matcha} />
          ))}
        </View>
      ) : null}
      <T v="label" style={{ marginTop: 4 }}>Words with {item.c}</T>
      <View style={{ gap: 6 }}>
        {k.ex.slice(0, compact ? 3 : 6).map((id) => (
          <Pressable
            key={id}
            disabled={!onItem}
            onPress={() => onItem?.({ kind: 'w', id, key: 'w' + id })}
            style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingVertical: 4 }}
          >
            <WordRuby w={WORDS[id]} highlight={item.c} size={20} />
            <T v="small" style={{ flex: 1, paddingBottom: 2 }} numberOfLines={1}>
              {wordMeaning(WORDS[id])}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
