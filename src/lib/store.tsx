import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS } from './data';
import { Card, Grade, newCard, review } from './srs';

export type FuriganaMode = 'all' | 'new' | 'none';
export type Settings = {
  theme: 'paper' | 'night';
  furigana: FuriganaMode;
  english: 'below' | 'tap' | 'hidden';
  textScale: number; // 0.85 - 1.4
  unlockAll: boolean;
  dailyGoal: number; // reviews/day
  speechRate: number;
};

export type Progress = {
  chapters: Record<number, { done: boolean; best: number; at: number }>;
  readTo: Record<number, number>; // story id -> last paragraph index reached
  cards: Record<string, Card>;
  streak: { count: number; last: string }; // last = YYYY-MM-DD
  today: { date: string; reviews: number; written: number };
  xp: number;
  written: Record<string, number>; // kanji -> successful writes
  dojo: DojoProgress;
};

/** Dojo (game mode) progress: kept apart from the story chapters and their review deck */
export type DojoProgress = {
  stages: Record<number, { stars: number; at: number }>;
  bosses: Record<number, { best: number; at: number }>; // section id -> best accuracy % when passed
  cards: Record<string, Card>; // 'w123' (word id) or 'k日' (kanji)
  xp: number;
  best: { time: number; match: number };
  today: { date: string; answered: number };
};

const EMPTY_DOJO: DojoProgress = {
  stages: {},
  bosses: {},
  cards: {},
  xp: 0,
  best: { time: 0, match: 0 },
  today: { date: '', answered: 0 },
};

const DEFAULT_SETTINGS: Settings = {
  theme: 'paper',
  furigana: 'all',
  english: 'tap',
  textScale: 1,
  unlockAll: false,
  dailyGoal: 20,
  speechRate: 0.9,
};

const EMPTY: Progress = {
  chapters: {},
  readTo: {},
  cards: {},
  streak: { count: 0, last: '' },
  today: { date: '', reviews: 0, written: 0 },
  xp: 0,
  written: {},
  dojo: EMPTY_DOJO,
};

const KEY = 'kanji-tales/v1';

export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function bumpDay(p: Progress): Progress {
  const t = todayStr();
  let { streak, today } = p;
  if (today.date !== t) today = { date: t, reviews: 0, written: 0 };
  if (streak.last !== t) {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    streak = { count: streak.last === todayStr(y) ? streak.count + 1 : 1, last: t };
  }
  return { ...p, streak, today };
}

type Store = {
  ready: boolean;
  settings: Settings;
  progress: Progress;
  setSettings: (s: Partial<Settings>) => void;
  completeChapter: (id: number, score: number) => void;
  setReadTo: (id: number, para: number) => void;
  grade: (k: string, g: Grade) => void;
  addCards: (ks: string[]) => void;
  recordWrite: (k: string, clean: boolean) => void;
  isUnlocked: (id: number) => boolean;
  dueKanji: () => string[];
  resetAll: () => void;
  dojoFinishStage: (id: number, stars: number, results: Record<string, boolean>, xp: number) => void;
  dojoFinishBoss: (section: number, pct: number, results: Record<string, boolean>, xp: number) => void;
  dojoAnswer: (key: string, ok: boolean, xp: number) => void;
  dojoArcade: (mode: 'time' | 'match', score: number) => void;
  dojoDue: () => string[];
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const data = JSON.parse(raw);
          setSettingsState({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
          const saved = data.progress || {};
          setProgress({ ...EMPTY, ...saved, dojo: { ...EMPTY_DOJO, ...(saved.dojo || {}) } });
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify({ settings, progress })).catch(() => {});
    }, 300);
  }, [settings, progress, ready]);

  const setSettings = useCallback((s: Partial<Settings>) => setSettingsState((o) => ({ ...o, ...s })), []);

  const addCards = useCallback((ks: string[]) => {
    setProgress((p) => {
      const cards = { ...p.cards };
      let changed = false;
      for (const k of ks) {
        if (!cards[k]) {
          cards[k] = newCard();
          changed = true;
        }
      }
      return changed ? { ...p, cards } : p;
    });
  }, []);

  const completeChapter = useCallback((id: number, score: number) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const prev = p.chapters[id];
      const ch = CHAPTERS.find((c) => c.id === id);
      const cards = { ...p.cards };
      for (const k of ch?.kanji || []) if (!cards[k]) cards[k] = newCard();
      return {
        ...p,
        cards,
        xp: p.xp + (prev?.done ? 10 : 100) + score * 10,
        chapters: { ...p.chapters, [id]: { done: true, best: Math.max(prev?.best || 0, score), at: Date.now() } },
      };
    });
  }, []);

  const setReadTo = useCallback((id: number, para: number) => {
    setProgress((p) => ((p.readTo[id] || 0) >= para ? p : { ...p, readTo: { ...p.readTo, [id]: para } }));
  }, []);

  const grade = useCallback((k: string, g: Grade) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const card = p.cards[k] || newCard();
      return {
        ...p,
        cards: { ...p.cards, [k]: review(card, g) },
        today: { ...p.today, reviews: p.today.reviews + 1 },
        xp: p.xp + (g === 'again' ? 1 : 5),
      };
    });
  }, []);

  const recordWrite = useCallback((k: string, clean: boolean) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      return {
        ...p,
        written: { ...p.written, [k]: (p.written[k] || 0) + 1 },
        today: { ...p.today, written: p.today.written + 1 },
        xp: p.xp + (clean ? 8 : 3),
      };
    });
  }, []);

  const isUnlocked = useCallback(
    (id: number) => settings.unlockAll || id === 1 || !!progress.chapters[id - 1]?.done || !!progress.chapters[id]?.done,
    [settings.unlockAll, progress.chapters],
  );

  const dueKanji = useCallback(() => {
    const now = Date.now();
    return Object.entries(progress.cards)
      .filter(([, c]) => c.due <= now)
      .sort((a, b) => a[1].due - b[1].due)
      .map(([k]) => k);
  }, [progress.cards]);

  /** Grade every item seen in a stage / boss round and add new ones to the Dojo deck */
  const gradeAll = (d: DojoProgress, results: Record<string, boolean>) => {
    const cards = { ...d.cards };
    for (const [key, ok] of Object.entries(results)) cards[key] = review(cards[key] || newCard(), ok ? 'good' : 'again');
    return cards;
  };

  const dojoDay = (d: DojoProgress, n: number): DojoProgress['today'] => {
    const t = todayStr();
    return d.today.date === t ? { date: t, answered: d.today.answered + n } : { date: t, answered: n };
  };

  const dojoFinishStage = useCallback((id: number, stars: number, results: Record<string, boolean>, xp: number) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const d = p.dojo;
      const prev = d.stages[id]?.stars || 0;
      return {
        ...p,
        dojo: {
          ...d,
          cards: gradeAll(d, results),
          stages: { ...d.stages, [id]: { stars: Math.max(prev, stars), at: Date.now() } },
          xp: d.xp + xp,
          today: dojoDay(d, Object.keys(results).length),
        },
      };
    });
  }, []);

  const dojoFinishBoss = useCallback((section: number, pct: number, results: Record<string, boolean>, xp: number) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const d = p.dojo;
      const prev = d.bosses[section]?.best || 0;
      return {
        ...p,
        dojo: {
          ...d,
          cards: gradeAll(d, results),
          bosses: { ...d.bosses, [section]: { best: Math.max(prev, pct), at: Date.now() } },
          xp: d.xp + xp,
          today: dojoDay(d, Object.keys(results).length),
        },
      };
    });
  }, []);

  const dojoAnswer = useCallback((key: string, ok: boolean, xp: number) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const d = p.dojo;
      return {
        ...p,
        dojo: {
          ...d,
          cards: { ...d.cards, [key]: review(d.cards[key] || newCard(), ok ? 'good' : 'again') },
          xp: d.xp + xp,
          today: dojoDay(d, 1),
        },
      };
    });
  }, []);

  const dojoArcade = useCallback((mode: 'time' | 'match', score: number) => {
    setProgress((p0) => {
      const p = bumpDay(p0);
      const d = p.dojo;
      return { ...p, dojo: { ...d, xp: d.xp + Math.round(score / 2), best: { ...d.best, [mode]: Math.max(d.best[mode], score) } } };
    });
  }, []);

  const dojoDue = useCallback(() => {
    const now = Date.now();
    return Object.entries(progress.dojo.cards)
      .filter(([, c]) => c.due <= now)
      .sort((a, b) => a[1].due - b[1].due)
      .map(([k]) => k);
  }, [progress.dojo.cards]);

  const resetAll = useCallback(() => {
    setProgress(EMPTY);
    setSettingsState(DEFAULT_SETTINGS);
  }, []);

  const value = useMemo(
    () => ({
      ready, settings, progress, setSettings, completeChapter, setReadTo, grade, addCards, recordWrite, isUnlocked, dueKanji, resetAll,
      dojoFinishStage, dojoFinishBoss, dojoAnswer, dojoArcade, dojoDue,
    }),
    [
      ready, settings, progress, setSettings, completeChapter, setReadTo, grade, addCards, recordWrite, isUnlocked, dueKanji, resetAll,
      dojoFinishStage, dojoFinishBoss, dojoAnswer, dojoArcade, dojoDue,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}
