import { useEffect, useState } from 'react';
import { hasJapaneseVoice } from '../../lib/speech';

/** null while checking; listening questions only appear when a Japanese voice exists */
export function useTts() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    hasJapaneseVoice().then((v) => {
      if (!alive) return;
      if (v) return setOk(true);
      // browsers often report voices a moment after load
      setTimeout(() => hasJapaneseVoice().then((v2) => alive && setOk(v2)), 600);
    });
    return () => {
      alive = false;
    };
  }, []);
  return ok;
}
