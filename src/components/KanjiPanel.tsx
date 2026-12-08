import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  appearances,
  chapterOfKanji,
  getStory,
  hiraToKata,
  KANJI,
  shortMeaning,
  splitKun,
  WORDS,
  Word,
} from '../lib/data';
import { mastery } from '../lib/srs';
import { useStore } from '../lib/store';
import { fonts, levelColor, useTheme } from '../lib/theme';
import { speakJa } from '../lib/speech';
import { StrokeAnimator } from './StrokeAnimator';
import { Button, J, Pill, T } from './ui';

export function KunChip({ k, color }: { k: string; color: string }) {
  const { stem, okuri, affix } = splitKun(k);
  return (
    <Text>
      {affix === 'suffix' ? <J size={17} color={color + '99'}>-</J> : null}
      <J size={17} bold color={color}>
        {stem}
      </J>
      {okuri ? <J size={17} color={color + 'AA'}>{'·' + okuri}</J> : null}
      {affix === 'prefix' ? <J size={17} color={color + '99'}>-</J> : null}
    </Text>
  );
}

/** Word rendered with its reading as furigana, highlighting one kanji */
export function WordRuby({ w, highlight, size = 20 }: { w: Word; highlight?: string; size?: number }) {
  const p = useTheme();
  const segs = w.s || [{ t: w.w, r: w.r, y: 'kana' as const }];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {segs.map((s, i) => {
        const showR = s.y !== 'kana';
        const hit = highlight && s.t.includes(highlight);
        return (
          <View key={i} style={{ alignItems: 'center' }}>
            <J size={size * 0.48} color={hit ? p.shu : p.muted} style={{ minHeight: size * 0.62 }}>
              {showR ? s.r : ' '}
            </J>
            <J size={size} color={hit ? p.shu : p.ink} bold={!!hit}>
              {s.t}
            </J>
          </View>
        );
      })}
    </View>
  );
}

export function KanjiPanel({
  k,
  onWord,
  compact,
  onNavigate,
}: {
  k: string;
  onWord?: (id: number) => void;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const p = useTheme();
  const { progress } = useStore();
  const info = KANJI[k];
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [showRare, setShowRare] = useState(false);
  if (!info) {
    return <T v="italic">This kanji is beyond N3; it is not covered by the app yet.</T>;
  }
  const usedKun = new Set(info.ex.filter((g) => g.y === 'kun').map((g) => g.k));
  const kunSorted = info.kun.slice().sort((a, b) => Number(usedKun.has(b.replace(/-/g, ''))) - Number(usedKun.has(a.replace(/-/g, ''))));
  const kunCommon = kunSorted.filter((r, i) => usedKun.has(r.replace(/-/g, '')) || (usedKun.size === 0 && i < 3));
  const chapterId = chapterOfKanji[k];
  const spirit = getStory(chapterId)?.spirits?.[k];
  const m = mastery(progress.cards[k]);
  const seen = appearances(k).slice(0, compact ? 2 : 4);
  const go = (path: string) => {
    onNavigate?.();
    router.push(path as any);
  };

  return (
    <View style={{ gap: 18 }}>
      {/* header */}
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <View
          style={{
            width: 112,
            height: 112,
            borderRadius: 16,
            backgroundColor: p.card,
            borderWidth: 1,
            borderColor: p.line,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <J brush size={76} style={{ lineHeight: 96 }}>
            {k}
          </J>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="title" style={{ fontSize: 24 }}>{info.m[0]}</T>
          {info.m.length > 1 ? <T v="small">{info.m.slice(1).join(' · ')}</T> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            <Pill text={`N${info.l}`} color={p.onAccent} bg={levelColor(p, info.l)} />
            <Pill text={`${info.s} strokes`} />
            {chapterId ? <Pill text={`Chapter ${chapterId}`} /> : null}
            <Pill
              text={m === 'new' ? 'Not studied' : m === 'learning' ? 'Learning' : m === 'familiar' ? 'Familiar' : 'Mastered ✓'}
              color={m === 'mastered' ? p.matcha : m === 'new' ? p.muted : p.gold}
            />
          </View>
        </View>
      </View>

      {/* readings */}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <ReadingLabel ja="音" en="ON" color={p.ai} bg={p.aiSoft} />
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {info.on.length ? (
              info.on.map((r) => (
                <Pressable key={r} onPress={() => speakJa(r)} style={[styles.chip, { backgroundColor: p.aiSoft }]}>
                  <J size={17} bold color={p.ai}>
                    {hiraToKata(r)}
                  </J>
                </Pressable>
              ))
            ) : (
              <T v="caption">none</T>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <ReadingLabel ja="訓" en="KUN" color={p.matcha} bg={p.matchaSoft} />
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {info.kun.length ? (
              <>
                {(showRare ? kunSorted : kunCommon).map((r) => (
                  <Pressable key={r} onPress={() => speakJa(splitKun(r).stem + splitKun(r).okuri)} style={[styles.chip, { backgroundColor: p.matchaSoft, opacity: usedKun.has(r.replace(/-/g, '')) ? 1 : 0.7 }]}>
                    <KunChip k={r} color={p.matcha} />
                  </Pressable>
                ))}
                {kunSorted.length > kunCommon.length ? (
                  <Pressable onPress={() => setShowRare((v) => !v)} style={[styles.chip, { borderWidth: 1, borderColor: p.line }]}>
                    <T v="caption">{showRare ? 'fewer' : `+${kunSorted.length - kunCommon.length} rare`}</T>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <T v="caption">none</T>
            )}
          </View>
        </View>
        <T v="caption">On'yomi is the Chinese-derived reading, mostly used in compounds. Kun'yomi is the native Japanese reading, often with okurigana (shown after ·).</T>
      </View>

      {/* spirit + mnemonic */}
      {spirit ? (
        <View style={{ backgroundColor: p.goldSoft, borderRadius: 14, padding: 14, gap: 6, borderLeftWidth: 3, borderLeftColor: p.gold }}>
          <T v="label" color={p.gold}>The spirit of {k}</T>
          <T v="italic" style={{ color: p.inkSoft }}>{spirit.p}</T>
          {spirit.m ? <T v="small"><Text style={{ fontFamily: fonts.bodyBold }}>Remember: </Text>{spirit.m}</T> : null}
        </View>
      ) : null}

      {/* parts */}
      {info.parts?.length ? (
        <View style={{ gap: 8 }}>
          <T v="label">Built from</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {info.parts.map((pt, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {i > 0 ? <T v="h2" color={p.muted}>+</T> : null}
                <Pressable
                  disabled={!KANJI[pt.o || pt.e]}
                  onPress={() => go(`/kanji/${encodeURIComponent(pt.o || pt.e)}`)}
                  style={[styles.part, { backgroundColor: p.card, borderColor: p.line }]}
                >
                  <J brush size={28} style={{ lineHeight: 36 }}>{pt.e}</J>
                  <T v="caption" style={{ marginTop: -2 }}>
                    {pt.o ? `from ${pt.o}` : KANJI[pt.e] ? shortMeaning(KANJI[pt.e].m[0]) : pt.p || 'part'}
                  </T>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* stroke order */}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="label">Stroke order</T>
          <Button small kind="secondary" icon="筆" label="Practice writing" onPress={() => go(`/write/${encodeURIComponent(k)}`)} />
        </View>
        <StrokeAnimator kanji={k} size={compact ? 190 : 230} />
      </View>

      {/* examples grouped by reading */}
      <View style={{ gap: 12 }}>
        <T v="label">Words by reading</T>
        {info.ex.length === 0 ? <T v="italic">No example words yet.</T> : null}
        {info.ex.map((g, gi) => {
          const col = g.y === 'on' ? p.ai : g.y === 'kun' ? p.matcha : p.gold;
          const soft = g.y === 'on' ? p.aiSoft : g.y === 'kun' ? p.matchaSoft : p.goldSoft;
          const limit = expanded[gi] ? 10 : compact ? 3 : 5;
          return (
            <View key={gi} style={{ borderRadius: 14, borderWidth: 1, borderColor: p.line, overflow: 'hidden', backgroundColor: p.card }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: soft }}>
                {g.y === 'on' ? (
                  <J size={18} bold color={col}>{hiraToKata(g.k)}</J>
                ) : g.y === 'kun' ? (
                  <KunChip k={g.k} color={col} />
                ) : (
                  <J size={16} bold color={col}>特別</J>
                )}
                <T v="caption" color={col} style={{ flex: 1 }}>
                  {g.y === 'on' ? "on'yomi" : g.y === 'kun' ? "kun'yomi" : 'special readings'} · {g.n} word{g.n === 1 ? '' : 's'}
                </T>
              </View>
              {g.w.slice(0, limit).map((id) => {
                const w = WORDS[id];
                return (
                  <Pressable
                    key={id}
                    onPress={() => onWord?.(id)}
                    style={({ pressed }) => [styles.wordRow, { borderTopColor: p.line, backgroundColor: pressed ? p.bgAlt : 'transparent' }]}
                  >
                    <WordRuby w={w} highlight={k} size={19} />
                    <T v="small" style={{ flex: 1 }} numberOfLines={2}>
                      {w.m}
                    </T>
                    <T v="caption" color={levelColor(p, Math.max(3, w.l))}>N{w.l}</T>
                  </Pressable>
                );
              })}
              {g.w.length > limit ? (
                <Pressable onPress={() => setExpanded((e) => ({ ...e, [gi]: true }))} style={{ padding: 10, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.line }}>
                  <T v="caption" color={col}>Show {g.w.length - limit} more</T>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* story appearances */}
      {seen.length ? (
        <View style={{ gap: 8 }}>
          <T v="label">Seen in the story</T>
          {seen.map((a, i) => (
            <Pressable key={i} onPress={() => go(`/story/${a.story}`)} style={{ backgroundColor: p.card, borderRadius: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line }}>
              <J size={16}>
                {a.text.split(k).flatMap((part, j, arr) =>
                  j < arr.length - 1
                    ? [part, <J key={j} size={16} bold color={p.shu}>{k}</J>]
                    : [part],
                )}
              </J>
              <T v="caption" style={{ marginTop: 4 }}>{a.en} · Ch. {a.story}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ReadingLabel({ ja, en, color, bg }: { ja: string; en: string; color: string; bg: string }) {
  return (
    <View style={{ width: 52, alignItems: 'center', paddingVertical: 4, borderRadius: 10, backgroundColor: bg }}>
      <J size={16} bold color={color}>{ja}</J>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, color, letterSpacing: 1 }}>{en}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  part: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1, minWidth: 64 },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
