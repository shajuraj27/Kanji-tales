import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { WORDS } from '../../lib/data';
import { Item } from '../../lib/dojo';
import { speakJa } from '../../lib/speech';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { Button, Card, J, ProgressBar, T } from '../ui';
import { BigKanji, ItemDetail } from './DojoBits';

/**
 * Learn phase: flip each card, then say whether you knew it. Cards marked "again" come back at the end of the deck.
 */
export function Flashcards({ items, onDone, onSkip }: { items: Item[]; onDone: () => void; onSkip?: () => void }) {
  const p = useTheme();
  const { settings } = useStore();
  const [deck, setDeck] = useState(items);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [flip] = useState(() => new Animated.Value(1));
  const total = items.length;
  const seenUnique = Math.min(total, i);

  const it = deck[i];
  if (!it) return null;

  const turn = (toBack: boolean) => {
    Animated.timing(flip, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
      setFlipped(toBack);
      Animated.timing(flip, { toValue: 1, duration: 140, useNativeDriver: true }).start();
    });
    if (toBack) speakJa(it.kind === 'w' ? WORDS[it.id].r : it.c, settings.speechRate);
  };

  const next = (again: boolean) => {
    const d = again ? [...deck, it] : deck;
    if (again) setDeck(d);
    setFlipped(false);
    flip.setValue(1);
    if (i + 1 >= d.length) onDone();
    else setI(i + 1);
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={seenUnique / total} color={p.gold} />
        </View>
        <T v="caption">
          {Math.min(i + 1, deck.length)} / {deck.length}
        </T>
      </View>
      <T v="label" center>
        {it.kind === 'k' ? 'New kanji' : 'New word'} · tap the card to flip
      </T>
      <Animated.View style={{ transform: [{ scaleX: flip }] }}>
        <Pressable onPress={() => !flipped && turn(true)}>
          <Card style={{ minHeight: 320, justifyContent: 'center', padding: 20 }}>
            {!flipped ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                {it.kind === 'k' ? (
                  <BigKanji c={it.c} size={120} />
                ) : (
                  <J bold size={WORDS[it.id].w.length > 5 ? 40 : 56} style={{ textAlign: 'center' }}>
                    {WORDS[it.id].w}
                  </J>
                )}
                <T v="caption">Do you know it? Think of the reading and meaning, then flip.</T>
              </View>
            ) : (
              <ItemDetail item={it} compact />
            )}
          </Card>
        </Pressable>
      </Animated.View>
      {flipped ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" label="Show again later" onPress={() => next(true)} style={{ flex: 1 }} />
          <Button label="Got it" icon="○" onPress={() => next(false)} style={{ flex: 1 }} />
        </View>
      ) : (
        <Button label="Flip card" onPress={() => turn(true)} />
      )}
      {onSkip ? <Button kind="ghost" small label="Skip to the challenge ›" onPress={onSkip} /> : null}
    </View>
  );
}
