/**
 * Question generation for the Dojo. Recognition first (what does it mean?), then recall/production
 * (pick the spelling, complete the word, fill the sentence, build the reading from kana tiles).
 */
import { shuffle, Word, WORDS } from './data';
import { DKANJI, DSentence, Item, kanjiItem, kanjiMeaning, sentencesFor, wordItem, wordMeaning } from './dojo';

export type QKind =
  | 'meaning' // word -> meaning
  | 'reading' // word -> reading
  | 'fromMeaning' // meaning -> word
  | 'listen' // audio -> word
  | 'cloze' // sentence with a blank -> word
  | 'build' // word -> reading from kana tiles
  | 'kMeaning' // kanji -> meaning
  | 'kFromMeaning' // meaning -> kanji
  | 'kComplete' // word with a missing kanji -> kanji
  | 'match'; // pair items with meanings

export type Question = {
  kind: QKind;
  item: Item;
  options: string[];
  answer: number;
  optJa: boolean;
  word?: Word;
  kanji?: string;
  sentence?: DSentence;
  tiles?: string[];
  target?: string;
  pairs?: { item: Item; left: string; right: string }[];
  order?: number[]; // match: display order of the right column
};

const isK = (c: string) => /[一-鿿々]/.test(c);
const hasKanji = (s: string) => Array.from(s).some(isK);

let byLevel: Record<number, Word[]> | null = null;
function wordsAt(l: number) {
  if (!byLevel) {
    byLevel = {};
    for (const w of WORDS) if (!/[～〜]/.test(w.w)) (byLevel[w.l] ||= []).push(w);
  }
  return byLevel[l] || [];
}
const nearLevels = (l: number) => [l, l === 5 ? 4 : l + 1, l === 1 ? 2 : l - 1];
let kanjiByLevel: Record<number, string[]> | null = null;
function kanjiAt(l: number) {
  if (!kanjiByLevel) {
    kanjiByLevel = {};
    for (const [c, k] of Object.entries(DKANJI)) (kanjiByLevel[k.l] ||= []).push(c);
  }
  return kanjiByLevel[l] || [];
}

function sample<T>(arr: T[], n: number): T[] {
  const out: T[] = [];
  const used = new Set<number>();
  for (let tries = 0; out.length < n && tries < n * 30 && used.size < arr.length; tries++) {
    const i = Math.floor(Math.random() * arr.length);
    if (used.has(i)) continue;
    used.add(i);
    out.push(arr[i]);
  }
  return out;
}

/** n distinct wrong options, chosen from candidates (first ones preferred); `bad` rejects options that could also be right */
function distinct(answer: string, prefer: string[], fallback: string[], n = 3, bad?: (x: string) => boolean) {
  const out: string[] = [];
  const seen = new Set([answer]);
  for (const x of [...shuffle(prefer), ...shuffle(fallback)]) {
    if (out.length >= n) break;
    if (!x || seen.has(x) || bad?.(x)) continue;
    seen.add(x);
    out.push(x);
  }
  return out;
}

function choice(kind: QKind, item: Item, answer: string, wrong: string[], optJa: boolean, extra: Partial<Question> = {}): Question | null {
  if (wrong.length < 3) return null;
  const options = shuffle([answer, ...wrong]);
  return { kind, item, options, answer: options.indexOf(answer), optJa, ...extra };
}

// Meanings that share a key word ("arrow" / "arrow sign") would make two options right
const STOP = new Set(['to', 'the', 'a', 'an', 'of', 'be', 'one', "one's", 'or', 'and', 'in', 'on', 'for', 'with', 'something', 'someone', 'etc', 'thing', 'do', 'make', 'get', 'go']);
const keyWords = (m: string) =>
  new Set(
    m
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .split(/[^a-z']+/)
      .filter((t) => t.length > 2 && !STOP.has(t)),
  );
function overlaps(a: string, b: string) {
  const ka = keyWords(a);
  for (const t of keyWords(b)) if (ka.has(t)) return true;
  return false;
}
const BY_FORM = new Map<string, Word>();
const formWord = (f: string) => {
  if (!BY_FORM.size) for (const w of WORDS) if (!BY_FORM.has(w.w)) BY_FORM.set(w.w, w);
  return BY_FORM.get(f);
};
/** a word option that means or (when heard) sounds like the answer */
const wordClash = (w: Word, byEar = false) => (f: string) => {
  const x = formWord(f);
  return !!x && (overlaps(wordMeaning(w), wordMeaning(x)) || (byEar && x.r === w.r));
};
/** a kanji option whose meaning overlaps the answer's */
const kanjiClash = (c: string) => (x: string) => overlaps(kanjiMeaning(c), kanjiMeaning(x));

function wordPool(w: Word) {
  return nearLevels(w.l).flatMap(wordsAt);
}

/** Words sharing a kanji with w, or the same length: good look-alike distractors */
function lookalikes(w: Word) {
  const ks = Array.from(w.w).filter(isK);
  const pool = wordPool(w);
  const sharing = ks.length ? pool.filter((x) => x.id !== w.id && ks.some((k) => x.w.includes(k))) : [];
  const sameShape = pool.filter((x) => x.id !== w.id && hasKanji(x.w) === hasKanji(w.w) && Math.abs(x.w.length - w.w.length) <= 1);
  return { sharing, sameShape };
}

const HIRA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんがぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽゃゅょっ';

export function makeWordQuestion(id: number, kind: QKind, tts: boolean): Question | null {
  const w = WORDS[id];
  const item = wordItem(id);
  const m = wordMeaning(w);
  const { sharing, sameShape } = lookalikes(w);
  const kanjiWord = hasKanji(w.w);
  switch (kind) {
    case 'meaning':
      return choice(kind, item, m, distinct(m, sameShape.slice(0, 40).map(wordMeaning), wordPool(w).slice(0, 400).map(wordMeaning), 3, (x) => overlaps(m, x)), false, { word: w });
    case 'reading': {
      if (!kanjiWord) return null;
      const near = sharing.concat(sameShape).filter((x) => hasKanji(x.w) && Math.abs(x.r.length - w.r.length) <= 1);
      return choice(kind, item, w.r, distinct(w.r, near.map((x) => x.r), sameShape.map((x) => x.r)), true, { word: w });
    }
    case 'fromMeaning':
      return choice(kind, item, w.w, distinct(w.w, sharing.map((x) => x.w), sameShape.map((x) => x.w), 3, wordClash(w)), true, { word: w });
    case 'listen':
      if (!tts) return null;
      return choice(kind, item, w.w, distinct(w.w, sharing.map((x) => x.w), sameShape.map((x) => x.w), 3, wordClash(w, true)), true, { word: w });
    case 'cloze': {
      const ss = sentencesFor(id);
      if (!ss.length) return null;
      const sentence = ss[Math.floor(Math.random() * ss.length)];
      return choice(kind, item, w.w, distinct(w.w, sameShape.map((x) => x.w), sharing.map((x) => x.w), 3, wordClash(w)), true, { word: w, sentence });
    }
    case 'build': {
      if (!kanjiWord || w.r.length < 2 || w.r.length > 7) return null;
      const chars = Array.from(w.r);
      const decoyPool = Array.from(sharing.concat(sameShape).map((x) => x.r).join('') + HIRA).filter((c) => /[ぁ-ゖ]/.test(c) && !chars.includes(c));
      const decoys = sample(Array.from(new Set(decoyPool)), chars.length <= 3 ? 3 : 4);
      return { kind, item, options: [], answer: -1, optJa: true, word: w, target: w.r, tiles: shuffle([...chars, ...decoys]) };
    }
    default:
      return null;
  }
}

export function makeKanjiQuestion(c: string, kind: QKind): Question | null {
  const info = DKANJI[c];
  if (!info) return null;
  const item = kanjiItem(c);
  const same = nearLevels(info.l).flatMap(kanjiAt).filter((x) => x !== c);
  const m = kanjiMeaning(c);
  switch (kind) {
    case 'kMeaning':
      return choice(kind, item, m, distinct(m, sample(same, 12).map(kanjiMeaning), sample(same, 30).map(kanjiMeaning), 3, (x) => overlaps(m, x)), false, { kanji: c });
    case 'kFromMeaning': {
      const similar = same.filter((x) => Math.abs((DKANJI[x].s || 0) - (info.s || 0)) <= 2);
      return choice(kind, item, c, distinct(c, sample(similar, 12), sample(same, 12), 3, kanjiClash(c)), true, { kanji: c });
    }
    case 'kComplete': {
      const ex = info.ex.map((i) => WORDS[i]).filter((w) => w.w.length >= 2 && w.w.length <= 4 && w.s);
      if (!ex.length) return makeKanjiQuestion(c, 'kFromMeaning');
      const w = ex[Math.floor(Math.random() * Math.min(3, ex.length))];
      const similar = same.filter((x) => Math.abs((DKANJI[x].s || 0) - (info.s || 0)) <= 3);
      // a kanji that also makes a real word in the gap would be a second right answer
      const fits = (x: string) => !!formWord(w.w.split(c).join(x));
      return choice(kind, item, c, distinct(c, sample(similar, 12), sample(same, 12), 3, fits), true, { kanji: c, word: w });
    }
    default:
      return null;
  }
}

export function makeQuestion(it: Item, kind: QKind, tts: boolean) {
  return it.kind === 'w' ? makeWordQuestion(it.id, kind, tts) : makeKanjiQuestion(it.c, kind);
}

export function makeMatch(items: Item[]): Question | null {
  const pairs: { item: Item; left: string; right: string }[] = [];
  const seenR = new Set<string>();
  for (const it of shuffle(items)) {
    if (pairs.length >= 5) break;
    const left = it.kind === 'w' ? WORDS[it.id].w : it.c;
    const right = it.kind === 'w' ? wordMeaning(WORDS[it.id]) : kanjiMeaning(it.c);
    if (!right || seenR.has(right) || pairs.some((p) => p.left === left)) continue;
    seenR.add(right);
    pairs.push({ item: it, left, right });
  }
  if (pairs.length < 3) return null;
  // shuffle the right column, never leaving it lined up with the left
  let order = shuffle(pairs.map((_, i) => i));
  while (pairs.length > 1 && order.every((v, i) => v === i)) order = shuffle(order);
  return { kind: 'match', item: pairs[0].item, options: [], answer: -1, optJa: true, pairs, order };
}

const WORD_RECOG: QKind[] = ['meaning'];
const WORD_RECALL: QKind[] = ['fromMeaning', 'cloze', 'cloze', 'build', 'reading', 'listen'];
const KANJI_RECOG: QKind[] = ['kMeaning'];
const KANJI_RECALL: QKind[] = ['kComplete', 'kFromMeaning'];

function firstOk(it: Item, kinds: QKind[], tts: boolean) {
  for (const k of kinds) {
    const q = makeQuestion(it, k, tts);
    if (q) return q;
  }
  return null;
}

/** A stage battle: every item once as recognition, then once as recall; a match round in the middle */
export function stageBattle(items: Item[], tts: boolean): Question[] {
  const recog: Question[] = [];
  const recall: Question[] = [];
  for (const it of items) {
    const a = firstOk(it, it.kind === 'w' ? WORD_RECOG : KANJI_RECOG, tts);
    if (a) recog.push(a);
    const b = firstOk(it, shuffle(it.kind === 'w' ? WORD_RECALL : KANJI_RECALL), tts) || firstOk(it, it.kind === 'w' ? ['fromMeaning', 'reading'] : ['kFromMeaning'], tts);
    if (b) recall.push(b);
  }
  const match = items.length >= 4 ? makeMatch(items) : null;
  return [...shuffle(recog), ...(match ? [match] : []), ...shuffle(recall)];
}

/** Mixed questions, one per item (reviews, bosses). Items already answered before get recall-type questions. */
export function mixedRound(items: Item[], tts: boolean, opts: { seen?: (it: Item) => number; noMatch?: boolean } = {}): Question[] {
  const qs: Question[] = [];
  for (const it of items) {
    const seen = opts.seen?.(it) ?? 1;
    const kinds = it.kind === 'w' ? (seen >= 1 ? shuffle([...WORD_RECALL, 'meaning']) : ['meaning', ...WORD_RECALL]) : seen >= 1 ? shuffle([...KANJI_RECALL, 'kMeaning']) : ['kMeaning', ...KANJI_RECALL];
    const q = firstOk(it, kinds as QKind[], tts);
    if (q) qs.push(q);
  }
  const out = shuffle(qs);
  if (!opts.noMatch && items.length >= 6) {
    const m = makeMatch(sample(items, 6));
    if (m) out.splice(Math.floor(out.length / 2), 0, m);
  }
  return out;
}

/** Quick questions for time attack */
export function quickQuestion(items: Item[], tts: boolean): Question | null {
  for (let tries = 0; tries < 10; tries++) {
    const it = items[Math.floor(Math.random() * items.length)];
    const kinds: QKind[] = it.kind === 'w' ? ['meaning', 'fromMeaning', 'reading'] : ['kMeaning', 'kFromMeaning'];
    const q = makeQuestion(it, kinds[Math.floor(Math.random() * kinds.length)], tts);
    if (q) return q;
  }
  return null;
}

export const KIND_LABEL: Record<QKind, string> = {
  meaning: 'What does this word mean?',
  reading: 'How is this word read?',
  fromMeaning: 'Which word means…',
  listen: 'Listen. Which word is it?',
  cloze: 'Fill in the blank',
  build: 'Build the reading',
  kMeaning: 'What does this kanji mean?',
  kFromMeaning: 'Which kanji means…',
  kComplete: 'Which kanji completes the word?',
  match: 'Match the pairs',
};
