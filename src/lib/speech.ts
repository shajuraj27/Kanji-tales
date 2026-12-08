import * as Speech from 'expo-speech';

let current: string | null = null;

/** Speak Japanese text. Calling again with the same text while speaking stops it. */
export function speakJa(text: string, rate = 0.9, onDone?: () => void) {
  Speech.stop();
  if (current === text) {
    current = null;
    onDone?.();
    return;
  }
  current = text;
  Speech.speak(text, {
    language: 'ja-JP',
    rate,
    onDone: () => {
      current = null;
      onDone?.();
    },
    onStopped: () => onDone?.(),
    onError: () => {
      current = null;
      onDone?.();
    },
  });
}

export function stopSpeech() {
  current = null;
  Speech.stop();
}
