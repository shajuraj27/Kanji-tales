# Kanji Tales (星町の物語)

Learn the 612 JLPT N5–N3 kanji by reading one continuous story. Tap any word or kanji for its meanings,
on'yomi and kun'yomi, stroke-order animation, and example words grouped by reading. Practice writing it
with stroke checking. Daily spaced-repetition reviews keep it in memory.

One codebase runs on **iOS, Android and the web** (Expo + React Native + react-native-web).

## Run it

You need Node.js 20+.

```bash
npm install
npx expo start
```

- **Phone:** install **Expo Go** from the App Store / Play Store and scan the QR code shown in the terminal
  (phone and computer on the same Wi-Fi, or run `npx expo start --tunnel`).
- **Web:** press `w` in the terminal, or run `npm run web`.
- **Static website build:** `npm run build:web` → the `dist/` folder can be hosted anywhere (Netlify, Vercel,
  GitHub Pages, etc.).
- **Installable app (APK / App Store):** `npx eas-cli@latest build -p android` (or `-p ios`). Needs a free Expo account.

## What's inside

| Feature | Where |
|---|---|
| Story reader: furigana (all / new only / off), tap-for-English, audio per sentence, paragraph-by-paragraph reveal, end-of-chapter quiz | `src/app/story/[id].tsx` |
| Word & kanji lookup sheet: per-kanji reading breakdown (on/kun), meanings, story "spirit" mnemonic, parts, stroke animation, example words by reading | `src/components/LookupSheet.tsx`, `KanjiPanel.tsx` |
| Stroke-order animation (KanjiVG) | `src/components/StrokeAnimator.tsx` |
| Writing practice: trace → hints → memory, checks stroke shape, direction and order | `src/components/WritingPad.tsx`, `src/app/write/[c].tsx` |
| Quizzes: daily review (SRS), meaning, kanji-from-meaning, word reading, on/kun sorter, kanji builder | `src/app/quiz.tsx`, `src/lib/srs.ts` |
| Kanji browser with search & mastery colours | `src/app/(tabs)/kanji.tsx` |
| Progress, ranks, Hoshimachi restoration map, settings (paper / night theme, text size, etc.) | `src/app/(tabs)/me.tsx` |
| **Dojo** (道場): a separate word-and-kanji game for N5 → N1, see below | `src/app/(tabs)/dojo.tsx`, `src/app/dojo/` |

Progress is saved on the device (AsyncStorage / localStorage).

### Dojo mode

A game mode for vocabulary and kanji, separate from the stories, covering all JLPT levels (N5 → N1:
2,211 kanji, 7,680 words, 960 stages).

- **Stages** of about 8 words (plus the kanji they introduce) along a winding path. Each stage is
  **flashcards** first, then a **challenge** with 3 hearts and combo XP, scored with 1–3 stars.
- Question types: meaning, reading, pick-the-word, listening, **fill the blank in a real sentence**,
  **build the reading from kana tiles**, kanji meaning, kanji from meaning, **complete the word**, and matching boards.
  Distractors are look-alikes, filtered so that only one option is ever right.
- Every 8 stages a **gate keeper** (20 timed questions, 70% to pass) opens the next section.
- **Daily training** brings back due words and kanji with spaced repetition; **Time attack** and
  **Match rush** are score-chasing arcade rounds over everything learned.
- Martial-arts ranks from 10th kyū to dan grades.

## Content pipeline

```
data/raw/            open data (KANJIDIC2 via kanji-data, JLPT vocab lists, KanjiVG SVGs)
scripts/build_data.py       -> src/data/{kanji,words,strokes,chapters}.json
                               (also aligns every word's reading to each kanji: on / kun / special)
stories/chNN.md             story chapters in a simple markup: [先生|せんせい]
scripts/compile_stories.py  -> validates + compiles src/data/stories.json
scripts/build_dojo.py       -> src/data/dojo/{stages,kanji,sents-n1..n5}.json  (Dojo mode)
scripts/subset_fonts.py     -> trims the Japanese fonts to the characters actually used
```

Run everything with `npm run data` (needs Python 3 and `pip install fonttools pykakasi`).
The Dojo also needs the Tanaka example sentences in `data/raw/examples.utf.gz`
(from the Tatoeba / Tanaka Corpus download). Each level's sentences are a separate file, loaded only
when that level is played.

The story compiler enforces the graded-reader rules. It rejects a chapter that uses a kanji you have not learned yet,
a reading that doesn't fit the kanji, or a new kanji used fewer than twice. It warns when a new kanji
appears in only one word or shows only one reading type. To write a chapter:

```bash
python3 scripts/allowed.py 12 words     # allowed kanji + usable vocabulary for chapter 12
python3 scripts/compile_stories.py 12   # validate chapter 12
```

See `stories/STORY_BIBLE.md` for the world, characters and arc plan.

## Credits & licences

- Kanji data: KANJIDIC2 © EDRDG (CC BY-SA 4.0), via davidluzgouveia/kanji-data (MIT).
- Stroke order: KanjiVG © Ulrich Apel (CC BY-SA 3.0).
- JLPT vocabulary: jamsinclair/open-anki-jlpt-decks (based on Jonathan Waller's JLPT lists, CC BY).
- Dojo example sentences: Tanaka Corpus via Tatoeba (CC BY 2.0 FR).
- Fonts: Shippori Mincho, Klee One, EB Garamond, Cormorant Garamond (SIL Open Font License).
- Stories, characters and app code are original to this project.

If you publish the app, keep these attributions (the Me tab shows them) and note that CC BY-SA data
stays under CC BY-SA.
