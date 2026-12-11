import { Text, View } from 'react-native';
import { DSentence } from '../../lib/dojo';
import { useTheme } from '../../lib/theme';
import { J } from '../ui';

/**
 * An example sentence with furigana. The target word can be highlighted, or hidden behind a blank (cloze).
 * When `reveal` is given with a blank, the answer is shown in its place.
 */
export function SentenceView({
  s,
  size = 20,
  furigana = true,
  blank = false,
  reveal,
  highlight = true,
}: {
  s: DSentence;
  size?: number;
  furigana?: boolean;
  blank?: boolean;
  reveal?: 'right' | 'wrong';
  highlight?: boolean;
}) {
  const p = useTheme();
  const rubySize = Math.round(size * 0.5);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
      {s.j.map((g, gi) => {
        const isT = gi === s.t;
        if (isT && blank && !reveal) {
          return (
            <View key={gi} style={{ alignItems: 'center', paddingHorizontal: 2 }}>
              {furigana ? <Text style={{ fontSize: rubySize, lineHeight: rubySize + 4 }}> </Text> : null}
              <View style={{ minWidth: size * 2.6, borderBottomWidth: 2, borderColor: p.shu, marginBottom: 4, height: size * 1.2, justifyContent: 'flex-end', alignItems: 'center' }}>
                <J size={size * 0.8} color={p.shu}>？</J>
              </View>
            </View>
          );
        }
        const color = isT && (highlight || reveal) ? (reveal === 'wrong' ? p.danger : reveal === 'right' ? p.matcha : p.shu) : p.ink;
        return g.flatMap((part, pi) => {
          if (typeof part === 'string') {
            // split plain text into characters so long kana runs can wrap
            return Array.from(part).map((ch, ci) => (
              <View key={`${gi}-${pi}-${ci}`} style={{ alignItems: 'center' }}>
                {furigana ? <Text style={{ fontSize: rubySize, lineHeight: rubySize + 4 }}> </Text> : null}
                <J size={size} color={color} bold={isT && (highlight || !!reveal)}>{ch}</J>
              </View>
            ));
          }
          return [
            <View key={`${gi}-${pi}`} style={{ alignItems: 'center' }}>
              {furigana ? (
                <J size={rubySize} color={isT && (highlight || reveal) ? color : p.muted} style={{ lineHeight: rubySize + 4 }}>
                  {part[1]}
                </J>
              ) : null}
              <J size={size} color={color} bold={isT && (highlight || !!reveal)}>{part[0]}</J>
            </View>,
          ];
        });
      })}
    </View>
  );
}
