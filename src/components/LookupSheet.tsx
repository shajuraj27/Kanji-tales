import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { hiraToKata, isKanjiChar, KANJI, Seg, Token, WORDS } from '../lib/data';
import { speakJa } from '../lib/speech';
import { useStore } from '../lib/store';
import { fonts, levelColor, useTheme } from '../lib/theme';
import { KanjiPanel } from './KanjiPanel';
import { Sheet } from './Sheet';
import { J, Pill, T } from './ui';

export type LookupEntry =
  | { type: 'token'; token: Token; sentence?: { ja: string; en: string } }
  | { type: 'word'; id: number }
  | { type: 'kanji'; k: string };

/** Bottom sheet showing a word (with kanji breakdown) or a kanji, with an internal back stack. */
export function LookupSheet({ entry, onClose }: { entry: LookupEntry | null; onClose: () => void }) {
  const p = useTheme();
  const [stack, setStack] = useState<LookupEntry[]>([]);
  useEffect(() => {
    setStack(entry ? [entry] : []);
  }, [entry]);
  const top = stack[stack.length - 1];
  const push = (e: LookupEntry) => setStack((s) => [...s, e]);
  const back = () => setStack((s) => s.slice(0, -1));

  const header =
    stack.length > 1 ? (
      <Pressable onPress={back} style={{ paddingHorizontal: 20, paddingVertical: 6 }} hitSlop={8}>
        <Text style={{ fontFamily: fonts.bodyBold, color: p.shu, fontSize: 15 }}>‹ Back</Text>
      </Pressable>
    ) : null;

  return (
    <Sheet visible={!!top} onClose={onClose} header={header}>
      {top?.type === 'kanji' ? (
        <View style={{ paddingTop: 8 }}>
          <KanjiPanel k={top.k} compact onWord={(id) => push({ type: 'word', id })} onNavigate={onClose} />
        </View>
      ) : top ? (
        <WordView entry={top} onKanji={(k) => push({ type: 'kanji', k })} onWord={(id) => push({ type: 'word', id })} onNavigate={onClose} />
      ) : null}
    </Sheet>
  );
}

function WordView({
  entry,
  onKanji,
  onWord,
  onNavigate,
}: {
  entry: Exclude<LookupEntry, { type: 'kanji' }>;
  onKanji: (k: string) => void;
  onWord: (id: number) => void;
  onNavigate: () => void;
}) {
  const p = useTheme();
  const { settings } = useStore();
  const token: Token =
    entry.type === 'token'
      ? entry.token
      : { s: WORDS[entry.id].w, r: WORDS[entry.id].r, g: WORDS[entry.id].s || [{ t: WORDS[entry.id].w, r: WORDS[entry.id].r, y: 'kana' }], w: entry.id };
  const word = token.w != null ? WORDS[token.w] : undefined;
  const kanjiInWord = Array.from(new Set(Array.from(token.s).filter((c) => isKanjiChar(c) && c !== '々')));
  const [sel, setSel] = useState<string | null>(kanjiInWord.find((k) => KANJI[k]) || null);
  useEffect(() => setSel(kanjiInWord.find((k) => KANJI[k]) || null), [token.s]); // eslint-disable-line react-hooks/exhaustive-deps
  const isInflected = word && word.w !== token.s;
  const meaning = token.m || word?.m;

  return (
    <View style={{ gap: 16, paddingTop: 6 }}>
      {/* the word */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexShrink: 1, flexWrap: 'wrap' }}>
          {token.g.map((s, i) => (
            <View key={i} style={{ alignItems: 'center' }}>
              <J size={16} color={s.y === 'on' ? p.ai : s.y === 'kun' ? p.matcha : s.y === 'special' ? p.gold : p.muted} style={{ minHeight: 22 }}>
                {s.y === 'kana' ? ' ' : s.r}
              </J>
              <J size={40} bold={s.y !== 'kana'} style={{ lineHeight: 52 }}>
                {s.t}
              </J>
            </View>
          ))}
        </View>
        <Pressable
          onPress={() => speakJa(token.r, settings.speechRate)}
          style={({ pressed }) => [{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.shuSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={{ fontSize: 18, color: p.shu }}>🔊</Text>
        </Pressable>
      </View>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <J size={17} color={p.inkSoft}>{token.r}</J>
          {word ? <Pill text={`N${word.l} word`} color={p.onAccent} bg={levelColor(p, Math.max(3, word.l))} /> : null}
        </View>
        {meaning ? <T v="body" style={{ fontSize: 19, color: p.ink }}>{meaning}</T> : <T v="italic">No dictionary entry.</T>}
        {isInflected ? (
          <Pressable onPress={() => onWord(word!.id)}>
            <T v="small">
              Dictionary form: <Text style={{ fontFamily: fonts.mincho, color: p.shu }}>{word!.w}</Text>
              <Text style={{ color: p.muted }}> ({word!.r}) ›</Text>
            </T>
          </Pressable>
        ) : null}
      </View>

      {/* how each kanji is read here */}
      {token.g.some((s) => s.y !== 'kana') ? (
        <View style={{ gap: 8 }}>
          <T v="label">How it's read</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {token.g
              .filter((s) => s.y !== 'kana')
              .map((s, i) => (
                <SegChip key={i} s={s} onPress={() => (s.t.length === 1 ? onKanji(s.t) : undefined)} />
              ))}
          </View>
        </View>
      ) : null}

      {entry.type === 'token' && entry.sentence ? (
        <View style={{ backgroundColor: p.card, borderRadius: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line, gap: 4 }}>
          <T v="label">In the story</T>
          <J size={16}>{entry.sentence.ja}</J>
          <T v="caption">{entry.sentence.en}</T>
        </View>
      ) : null}

      {/* kanji tabs */}
      {kanjiInWord.length ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {kanjiInWord.map((k) => {
              const active = sel === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setSel(k)}
                  style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: active ? p.shu : p.line, backgroundColor: active ? p.shuSoft : p.card, alignItems: 'center' }}
                >
                  <J brush size={26} color={active ? p.shu : p.ink} style={{ lineHeight: 34 }}>{k}</J>
                  <T v="caption" numberOfLines={1} style={{ maxWidth: 80 }}>{KANJI[k] ? KANJI[k].m[0] : 'beyond N3'}</T>
                </Pressable>
              );
            })}
          </View>
          {sel ? <KanjiPanel k={sel} compact onWord={onWord} onNavigate={onNavigate} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function SegChip({ s, onPress }: { s: Seg; onPress?: () => void }) {
  const p = useTheme();
  const col = s.y === 'on' ? p.ai : s.y === 'kun' ? p.matcha : p.gold;
  const bg = s.y === 'on' ? p.aiSoft : s.y === 'kun' ? p.matchaSoft : p.goldSoft;
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 }}>
      <J brush size={22} color={p.ink} style={{ lineHeight: 28 }}>{s.t}</J>
      <Text style={{ color: p.muted }}>→</Text>
      <J size={16} bold color={col}>{s.y === 'on' ? hiraToKata(s.r) : s.r}</J>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: col, letterSpacing: 0.8 }}>
        {s.y === 'on' ? 'ON' : s.y === 'kun' ? 'KUN' : 'SPECIAL'}
      </Text>
    </Pressable>
  );
}
