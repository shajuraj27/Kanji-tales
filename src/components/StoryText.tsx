import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { isKanjiChar, Token } from '../lib/data';
import { fonts, useTheme } from '../lib/theme';

const CLOSE = '、。，．・：；？！」』）〕】〉》ー〜…っゃゅょァィゥェォャュョッ!?,.)';
const OPEN = '「『（〔【〈《(';

/** Split plain text into line-breakable units, keeping punctuation attached (kinsoku shori).
 *  Beginner text written with spaces between phrases breaks only at the spaces. */
function units(text: string): string[] {
  if (/[ \u3000]/.test(text.trim()) || text.startsWith(' ') || text.endsWith(' ')) {
    const out: string[] = [];
    for (const piece of text.split(/([ \u3000])/)) {
      if (!piece) continue;
      if (piece === ' ' || piece === '\u3000') out.push(' ');
      else if (piece.length <= 14) out.push(piece);
      else out.push(...charUnits(piece));
    }
    return out;
  }
  return charUnits(text);
}

function charUnits(text: string): string[] {
  const out: string[] = [];
  let pendingOpen = '';
  for (const ch of Array.from(text)) {
    if (ch === ' ' || ch === '　') {
      if (pendingOpen) {
        out.push(pendingOpen);
        pendingOpen = '';
      }
      out.push(' ');
      continue;
    }
    if (OPEN.includes(ch)) {
      pendingOpen += ch;
      continue;
    }
    if (CLOSE.includes(ch) && out.length && out[out.length - 1] !== ' ' && !pendingOpen) {
      out[out.length - 1] += ch;
      continue;
    }
    out.push(pendingOpen + ch);
    pendingOpen = '';
  }
  if (pendingOpen) out.push(pendingOpen);
  return out;
}

export type StoryTextProps = {
  parts: (string | Token)[];
  size: number;
  furigana: (kanji: string) => boolean;
  highlight: Set<string>;
  selected?: Token | null;
  onToken?: (t: Token) => void;
};

/** Japanese sentence with furigana above kanji; every marked word is tappable. */
export const StoryText = memo(function StoryText({ parts, size, furigana, highlight, selected, onToken }: StoryTextProps) {
  const p = useTheme();
  const fs = Math.round(size * 0.5);
  const fh = Math.round(fs * 1.25);
  const lh = Math.round(size * 1.45);
  const items: React.ReactElement[] = [];
  parts.forEach((part, pi) => {
    if (typeof part === 'string') {
      units(part).forEach((u, ui) => {
        if (u === ' ') {
          items.push(<View key={`${pi}-${ui}`} style={{ width: size * 0.4, height: fh + lh }} />);
          return;
        }
        items.push(
          <View key={`${pi}-${ui}`}>
            <View style={{ height: fh }} />
            <Text style={{ fontFamily: fonts.mincho, fontSize: size, lineHeight: lh, color: p.ink }}>{u}</Text>
          </View>,
        );
      });
      return;
    }
    const isNew = Array.from(part.s).some((c) => highlight.has(c));
    const isSel = selected === part;
    items.push(
      <Pressable
        key={pi}
        onPress={() => onToken?.(part)}
        style={({ pressed, hovered }: any) => ({
          flexDirection: 'row',
          borderRadius: 6,
          backgroundColor: isSel ? p.shuSoft : pressed || hovered ? p.bgAlt : 'transparent',
        })}
      >
        {part.g.map((s, si) => {
          const hasKanji = Array.from(s.t).some(isKanjiChar);
          const show = hasKanji && Array.from(s.t).some((c) => furigana(c));
          return (
            <View key={si} style={{ alignItems: 'center' }}>
              <Text numberOfLines={1} style={{ height: fh, fontFamily: fonts.mincho, fontSize: fs, lineHeight: fh, color: isNew ? p.shu : p.muted }}>
                {show ? s.r : ''}
              </Text>
              <Text
                style={{
                  fontFamily: hasKanji ? fonts.minchoBold : fonts.mincho,
                  fontSize: size,
                  lineHeight: lh,
                  color: isNew && hasKanji ? p.shu : p.ink,
                  textDecorationLine: hasKanji ? 'underline' : 'none',
                  textDecorationStyle: 'dotted',
                  textDecorationColor: isNew ? p.shu : p.line,
                }}
              >
                {s.t}
              </Text>
            </View>
          );
        })}
      </Pressable>,
    );
  });
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>{items}</View>;
});

export const plainText = (parts: (string | Token)[]) => parts.map((t) => (typeof t === 'string' ? t : t.s)).join('');
export const readingText = (parts: (string | Token)[]) => parts.map((t) => (typeof t === 'string' ? t : t.r)).join('');
