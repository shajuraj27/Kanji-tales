/**
 * Dojo (道場): the word-first game mode, N5 -> N1. Separate content and progress from the story chapters.
 * Data is built by scripts/build_dojo.py. Example sentences are split per level and loaded on demand.
 */
import { useEffect, useState } from 'react';
import stagesData from '../data/dojo/stages.json';
import dkanjiData from '../data/dojo/kanji.json';
import { KANJI, shortMeaning, Word, WORDS } from './data';
import type { DojoProgress } from './store';

export type DStage = { id: number; l: number; sec: number; k: string; w: number[] };
export type DSection = { id: number; l: number; n: number; st: number[] };
export type DKanji = { l: number; m: string[]; on: string[]; kun: string[]; s: number | null; ex: number[] };
/** One sentence: groups of parts; a part is plain text or [kanji, reading]. t = index of the target group */
export type DPart = string | [string, string];
export type DSentence = { j: DPart[][]; t: number; e: string };

const SD = stagesData as unknown as { sections: DSection[]; stages: DStage[] };
export const DSTAGES = SD.stages;
export const DSECTIONS = SD.sections;
export const DKANJI = dkanjiData as unknown as Record<string, DKanji>;
export const DLEVELS = [5, 4, 3, 2, 1] as const;

const stageById = new Map(DSTAGES.map((s) => [s.id, s]));
const sectionById = new Map(DSECTIONS.map((s) => [s.id, s]));
export const getStage = (id: number) => stageById.get(id);
export const getSection = (id: number) => sectionById.get(id);
export const sectionsOf = (l: number) => DSECTIONS.filter((s) => s.l === l);

export const LEVEL_INFO: Record<number, { ja: string; en: string; blurb: string }> = {
  5: { ja: '入門', en: 'Beginner', blurb: 'Everyday words: numbers, family, food, time.' },
  4: { ja: '初級', en: 'Elementary', blurb: 'Daily life, plans, feelings and simple verbs.' },
  3: { ja: '中級', en: 'Intermediate', blurb: 'Work, travel, opinions and the news of the day.' },
  2: { ja: '上級', en: 'Upper', blurb: 'Society, business and abstract ideas.' },
  1: { ja: '達人', en: 'Master', blurb: 'Literary, formal and specialist vocabulary.' },
};

// ------------------------------------------------------------------ items
/** A study item: a word ('w' + id) or a kanji ('k' + char). Keys are used for the SRS deck. */
export type Item = { kind: 'w'; id: number; key: string } | { kind: 'k'; c: string; key: string };
export const wordItem = (id: number): Item => ({ kind: 'w', id, key: 'w' + id });
export const kanjiItem = (c: string): Item => ({ kind: 'k', c, key: 'k' + c });
export const itemFromKey = (key: string): Item | null => {
  if (key[0] === 'w') {
    const id = Number(key.slice(1));
    return WORDS[id] ? wordItem(id) : null;
  }
  const c = key.slice(1);
  return DKANJI[c] ? kanjiItem(c) : null;
};
export const stageItems = (st: DStage): Item[] => [...Array.from(st.k).map(kanjiItem), ...st.w.map(wordItem)];
export const itemLevel = (it: Item) => (it.kind === 'w' ? WORDS[it.id].l : DKANJI[it.c]?.l || 1);

/** Klee One (textbook brush) is subset to the N5–N3 kanji; other kanji use the mincho face */
export const hasBrush = (c: string) => !!KANJI[c] || !/[一-鿿]/.test(c);

export const wordMeaning = (w: Word) => cleanMeaning(shortMeaning(w.m));
export const cleanMeaning = (m: string) =>
  m
    .replace(/^\s*\([^)]*\)\s*/, '') // leading "(n)" style tags
    .replace(/^[-\s]+|[-\s]+$/g, '') // "-- honorific form for ... --"
    .replace(/\s+/g, ' ')
    .trim();
export const kanjiMeaning = (c: string) => DKANJI[c]?.m.slice(0, 2).join(', ') || '';

// ------------------------------------------------------------------ unlocking
export function stageDone(d: DojoProgress, id: number) {
  return (d.stages[id]?.stars || 0) > 0;
}
export function sectionCleared(d: DojoProgress, secId: number) {
  return !!d.bosses[secId];
}
/** First stage of each level is open, so learners can start at any level. Inside a level stages are sequential,
 *  and the first stage of a section needs the previous section's boss to be beaten. */
export function stageUnlocked(d: DojoProgress, id: number, unlockAll = false) {
  if (unlockAll) return true;
  const st = getStage(id);
  if (!st) return false;
  const sec = getSection(st.sec)!;
  const idx = sec.st.indexOf(id);
  if (idx > 0) return stageDone(d, sec.st[idx - 1]);
  const prevSec = getSection(st.sec - 1);
  if (!prevSec || prevSec.l !== st.l) return true;
  return sectionCleared(d, prevSec.id);
}
export function bossUnlocked(d: DojoProgress, secId: number, unlockAll = false) {
  const sec = getSection(secId);
  return !!sec && (unlockAll || sec.st.every((id) => stageDone(d, id)));
}
/** Where to continue in a level: the first unlocked stage not yet done, or the boss */
export function nextInLevel(d: DojoProgress, l: number, unlockAll = false): { stage?: DStage; bossOf?: DSection } | null {
  for (const sec of sectionsOf(l)) {
    for (const id of sec.st) if (!stageDone(d, id)) return stageUnlocked(d, id, unlockAll) ? { stage: getStage(id) } : null;
    if (!sectionCleared(d, sec.id)) return { bossOf: sec };
  }
  return null;
}

// ------------------------------------------------------------------ ranks (martial-arts grades)
export const RANKS = [
  { xp: 0, ja: '十級', en: '10th kyū', belt: '#E9E1D2' },
  { xp: 300, ja: '九級', en: '9th kyū', belt: '#E2C44F' },
  { xp: 800, ja: '八級', en: '8th kyū', belt: '#D98A3A' },
  { xp: 1500, ja: '七級', en: '7th kyū', belt: '#6E9B4F' },
  { xp: 2500, ja: '六級', en: '6th kyū', belt: '#3F7A86' },
  { xp: 4000, ja: '五級', en: '5th kyū', belt: '#2E4C6D' },
  { xp: 6000, ja: '四級', en: '4th kyū', belt: '#6B4C8A' },
  { xp: 8500, ja: '三級', en: '3rd kyū', belt: '#8A5A3C' },
  { xp: 11500, ja: '二級', en: '2nd kyū', belt: '#6E4630' },
  { xp: 15000, ja: '一級', en: '1st kyū', belt: '#4E3222' },
  { xp: 20000, ja: '初段', en: '1st dan', belt: '#1F1A17' },
  { xp: 28000, ja: '二段', en: '2nd dan', belt: '#1F1A17' },
  { xp: 38000, ja: '三段', en: '3rd dan', belt: '#1F1A17' },
  { xp: 50000, ja: '四段', en: '4th dan', belt: '#1F1A17' },
  { xp: 65000, ja: '五段', en: '5th dan', belt: '#1F1A17' },
];
export function rankOf(xp: number) {
  const i = RANKS.reduce((a, r, j) => (xp >= r.xp ? j : a), 0);
  return { rank: RANKS[i], next: RANKS[i + 1] as (typeof RANKS)[number] | undefined };
}

// ------------------------------------------------------------------ sentences (lazy, per level)
const sentCache: Record<number, Record<string, DSentence[]>> = {};
const sentLoading: Record<number, Promise<Record<string, DSentence[]>>> = {};

function importLevel(l: number): Promise<{ default: unknown }> {
  switch (l) {
    case 5:
      return import('../data/dojo/sents-n5.json');
    case 4:
      return import('../data/dojo/sents-n4.json');
    case 3:
      return import('../data/dojo/sents-n3.json');
    case 2:
      return import('../data/dojo/sents-n2.json');
    default:
      return import('../data/dojo/sents-n1.json');
  }
}

export function loadSentences(l: number) {
  if (sentCache[l]) return Promise.resolve(sentCache[l]);
  sentLoading[l] ||= importLevel(l).then((m) => {
    sentCache[l] = ((m as { default?: unknown }).default ?? m) as Record<string, DSentence[]>;
    return sentCache[l];
  });
  return sentLoading[l];
}

/** Sentences for a word, if its level pack is loaded */
export const sentencesFor = (wid: number): DSentence[] => sentCache[WORDS[wid].l]?.[String(wid)] || [];

/** Load the sentence packs for some levels; returns true once all are ready */
export function useSentences(levels: number[]) {
  const key = Array.from(new Set(levels)).sort().join(',');
  const [doneKey, setDoneKey] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const ls = key ? key.split(',').map(Number) : [];
    Promise.all(ls.map(loadSentences))
      .catch(() => {})
      .finally(() => alive && setDoneKey(key));
    return () => {
      alive = false;
    };
  }, [key]);
  return doneKey === key || levels.every((l) => !!sentCache[l]);
}

export const sentenceText = (s: DSentence) => s.j.map((g) => g.map((p) => (typeof p === 'string' ? p : p[0])).join('')).join('');
export const sentenceReading = (s: DSentence) => s.j.map((g) => g.map((p) => (typeof p === 'string' ? p : p[1])).join('')).join('');
