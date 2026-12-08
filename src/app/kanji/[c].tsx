import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { KanjiPanel } from '../../components/KanjiPanel';
import { LookupEntry, LookupSheet } from '../../components/LookupSheet';
import { Button, Screen, TopBar } from '../../components/ui';
import { CHAPTERS, chapterOfKanji, KANJI } from '../../lib/data';
import { useStore } from '../../lib/store';

export default function KanjiPage() {
  const { c } = useLocalSearchParams<{ c: string }>();
  const k = decodeURIComponent(c || '');
  const { progress, addCards } = useStore();
  const [entry, setEntry] = useState<LookupEntry | null>(null);
  const chapter = CHAPTERS.find((ch) => ch.id === chapterOfKanji[k]);
  const idx = chapter ? chapter.kanji.indexOf(k) : -1;
  const prev = chapter && idx > 0 ? chapter.kanji[idx - 1] : null;
  const next = chapter && idx >= 0 && idx < chapter.kanji.length - 1 ? chapter.kanji[idx + 1] : null;
  const inReviews = !!progress.cards[k];

  return (
    <Screen>
      <TopBar title={KANJI[k] ? `${k} · ${KANJI[k].m[0]}` : k} />
      <View style={{ paddingTop: 6 }}>
        <KanjiPanel key={k} k={k} onWord={(id) => setEntry({ type: 'word', id })} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 26, flexWrap: 'wrap', justifyContent: 'center' }}>
        {prev ? <Button kind="secondary" label={`‹ ${prev}`} onPress={() => router.replace(`/kanji/${encodeURIComponent(prev)}`)} /> : null}
        {KANJI[k] && !inReviews ? <Button label="Add to reviews" icon="復" onPress={() => addCards([k])} /> : null}
        {next ? <Button kind="secondary" label={`${next} ›`} onPress={() => router.replace(`/kanji/${encodeURIComponent(next)}`)} /> : null}
      </View>
      <LookupSheet entry={entry} onClose={() => setEntry(null)} />
    </Screen>
  );
}
