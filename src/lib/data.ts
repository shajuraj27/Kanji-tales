import kanjiData from '../data/kanji.json';
import wordsData from '../data/words.json';
import strokesData from '../data/strokes.json';
import chaptersData from '../data/chapters.json';
import storiesData from '../data/stories.json';

export type Seg = { t: string; r: string; k?: string; y: 'on' | 'kun' | 'kana' | 'special' };
export type Word = { id: number; w: string; r: string; m: string; l: number; s?: Seg[] };
export type ExampleGroup = { y: 'on' | 'kun' | 'special'; k: string; w: number[]; n: number };
export type Kanji = {
  c: string;
  l: number;
  s: number;
  f: number | null;
  g: number | null;
  m: string[];
  on: string[];
  kun: string[];
  ex: ExampleGroup[];
  parts: { e: string; p: string; o: string }[];
};
export type Strokes = { p: string[]; n: [number, number][]; l: number[]; q: [number, number][][] };
export type Token = { s: string; r: string; g: Seg[]; w?: number; m?: string };
export type Sentence = { j: (string | Token)[]; e: string };
export type Story = {
  id: number;
  level: number;
  kanji: string[];
  title: string;
  titleJa: (string | Token)[];
  summary: string;
  spirits: Record<string, { p: string; m: string }>;
  paras: Sentence[][];
  quiz: { q: string; o: string[]; a: number }[];
};
export type ChapterInfo = { id: number; level: number; kanji: string[] };

export const KANJI = kanjiData as unknown as Record<string, Kanji>;
export const WORDS = wordsData as unknown as Word[];
export const STROKES = strokesData as unknown as Record<string, Strokes>;
export const CHAPTERS = chaptersData as ChapterInfo[];
export const STORIES = storiesData as unknown as Story[];

const storyById = new Map(STORIES.map((s) => [s.id, s]));
export const getStory = (id: number) => storyById.get(id);

export const chapterOfKanji: Record<string, number> = {};
for (const ch of CHAPTERS) for (const k of ch.kanji) chapterOfKanji[k] = ch.id;

export const LEVELS = [5, 4, 3] as const;
export const ARCS: Record<number, { title: string; ja: string; blurb: string }> = {
  5: { title: 'The Quiet Town', ja: '静かな町', blurb: 'Bring the grey town of Hoshimachi back to life.' },
  4: { title: 'The Festival of Lanterns', ja: '灯籠祭り', blurb: 'Save the summer festival from the kanji-eating Shimi.' },
  3: { title: 'The Keeper Trials', ja: '守り人の試練', blurb: 'Face the Kanji King, a brilliant rival, and a forgotten spirit.' },
};

export const isKanjiChar = (c: string) => /[一-鿿㐀-䶿々]/.test(c);

export const kataToHira = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const hiraToKata = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** "い.きる" -> { stem: "い", okuri: "きる" } ; "-び" -> { stem: "び", prefix/suffix marks } */
export function splitKun(k: string) {
  const clean = k.replace(/-/g, '');
  const [stem, okuri = ''] = clean.split('.');
  return { stem, okuri, affix: k.startsWith('-') ? 'suffix' : k.endsWith('-') ? 'prefix' : '' };
}

/** Story appearances: kanji -> [{story, sentence index}] (built lazily) */
let appearanceIndex: Record<string, { story: number; text: string; en: string }[]> | null = null;
export function appearances(k: string) {
  if (!appearanceIndex) {
    appearanceIndex = {};
    for (const st of STORIES) {
      for (const para of st.paras) {
        for (const sent of para) {
          const text = sent.j.map((t) => (typeof t === 'string' ? t : t.s)).join('');
          const seen = new Set<string>();
          for (const ch of text) {
            if (KANJI[ch] && !seen.has(ch)) {
              seen.add(ch);
              (appearanceIndex[ch] ||= []).push({ story: st.id, text, en: sent.e });
            }
          }
        }
      }
    }
  }
  return appearanceIndex[k] || [];
}

/** All words (any level) containing a kanji, for search & quizzes */
let wordsByKanji: Record<string, number[]> | null = null;
export function wordsWithKanji(k: string) {
  if (!wordsByKanji) {
    wordsByKanji = {};
    for (const w of WORDS) {
      for (const ch of new Set(w.w)) if (KANJI[ch]) (wordsByKanji[ch] ||= []).push(w.id);
    }
  }
  return wordsByKanji[k] || [];
}

export const shortMeaning = (m: string) => m.split(/[;,]/)[0].trim();

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
