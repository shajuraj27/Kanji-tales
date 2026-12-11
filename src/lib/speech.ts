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

let jaVoice: Promise<boolean> | null = null;
/** Whether this device has a Japanese voice (listening questions are skipped without one) */
export function hasJapaneseVoice(): Promise<boolean> {
  jaVoice ||= Speech.getAvailableVoicesAsync()
    .then((vs) => {
      if (!vs.length) jaVoice = null; // browsers load voices late: ask again next time
      return vs.some((v) => (v.language || '').toLowerCase().replace('_', '-').startsWith('ja'));
    })
    .catch(() => false);
  return jaVoice;
}

export function stopSpeech() {
  current = null;
  Speech.stop();
}
