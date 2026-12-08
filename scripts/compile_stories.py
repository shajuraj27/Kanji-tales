#!/usr/bin/env python3
"""Validate and compile story chapters (stories/chNN.md) into src/data/stories.json.

Usage:
  python3 scripts/compile_stories.py            # validate all + compile
  python3 scripts/compile_stories.py 3 4 5      # validate only these chapters (still compiles all valid ones)

Chapter file format (stories/ch01.md):

  title: The Quiet Town
  titleJa: しずかな[町|まち]
  summary: One or two English sentences for the chapter list.

  ## spirits
  一: personality line | mnemonic line
  人: ...

  ## text
  J: [一|ひと]つの ふねが [川|かわ]を くだります。
  E: A single boat goes down the river.
  J: ...
  E: ...
  (blank line = new paragraph)

  ## quiz
  Q: Who met Ren at the river?
  A: *Pon | Grandma Sumi | the Shimi
  (the option starting with * is correct; options are shuffled by the app)

Word markup: [surface|reading] or [surface|reading|lemma] or [surface|reading|lemma|gloss]
  - every kanji in J:/titleJa lines must be inside a [ ] token
  - lemma = dictionary form if surface is inflected (e.g. [生まれました|うまれました|生まれる])
  - gloss = short English meaning, required when the word is not in the JLPT vocab list
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data as bd  # noqa: E402  (recomputes the data in memory, so word ids stay in sync)

ROOT = bd.ROOT
STORIES = os.path.join(ROOT, "stories")
CHAPTERS = bd.chapters
WORDS = bd.words
KANJI = bd.kanji_out

by_word = {}
by_word_reading = {}
for w in WORDS:
    by_word.setdefault(w["w"], []).append(w)
    by_word_reading[(w["w"], bd.kata_to_hira(w["r"]))] = w

TOKEN = re.compile(r"\[([^\[\]|]+)\|([^\[\]|]+)(?:\|([^\[\]|]*))?(?:\|([^\[\]]*))?\]")


def lookup(surface, reading, lemma):
    reading = bd.kata_to_hira(reading)
    if (surface, reading) in by_word_reading:
        return by_word_reading[(surface, reading)]
    for cand in (lemma, surface):
        if cand and cand in by_word:
            opts = by_word[cand]
            # prefer the entry whose reading shares the longest prefix with this reading
            def common(a, b):
                n = 0
                while n < min(len(a), len(b)) and a[n] == b[n]:
                    n += 1
                return n
            return max(opts, key=lambda w: (common(bd.kata_to_hira(w["r"]), reading), -w["l"]))
    return None


def parse_line(text, allowed, errors, ctx, counts):
    """Turn a marked-up Japanese line into tokens. Returns list."""
    out = []
    pos = 0
    for m in TOKEN.finditer(text):
        plain = text[pos:m.start()]
        if plain:
            out.append(plain)
        pos = m.end()
        surface, reading, lemma, gloss = m.group(1).strip(), m.group(2).strip(), (m.group(3) or "").strip(), (m.group(4) or "").strip()
        tok = {"s": surface, "r": reading}
        segs = bd.align(surface, reading, False)
        entry = lookup(surface, reading, lemma)
        # [大|おお]きい : the token may be the kanji part of a longer word; extend into following kana
        if not lemma:
            follow = re.match(r"[\u3041-\u309f]{1,5}", text[m.end():])
            if follow:
                kana = follow.group(0)
                for n in range(len(kana), 0, -1):
                    longer = by_word_reading.get((surface + kana[:n], bd.kata_to_hira(reading + kana[:n])))
                    if longer:
                        entry = longer
                        break
        if segs is None:
            loose = bd.align(surface, reading, True)
            if loose is not None and entry is not None and entry.get("s") and any(s["y"] == "special" for s in entry["s"]):
                segs = loose
            elif loose is not None and gloss:
                segs = loose  # explicit special reading with a gloss, accepted
                errors.append(f"WARN {ctx}: special reading [{surface}|{reading}] accepted because a gloss is given; double-check it")
            else:
                errors.append(f"ERROR {ctx}: reading does not fit kanji: [{surface}|{reading}] (check the reading, or split the token)")
                segs = loose or [{"t": surface, "r": reading, "y": "special"}]
        tok["g"] = segs
        if entry is not None:
            tok["w"] = entry["id"]
        if gloss:
            tok["m"] = gloss
        if entry is None and not gloss:
            errors.append(f"ERROR {ctx}: [{surface}|{reading}] not in vocab list; add a lemma (dictionary form) or a gloss: [{surface}|{reading}|lemma|gloss]")
        if not any(bd.is_kanji(c) for c in surface):
            errors.append(f"WARN {ctx}: token [{surface}|{reading}] has no kanji; plain kana does not need brackets")
        for c in surface:
            if bd.is_kanji(c) and c != "々":
                if c not in allowed:
                    errors.append(f"ERROR {ctx}: kanji {c} in [{surface}] is not learned yet (write that word in kana)")
                counts.setdefault(c, []).append(surface + "|" + reading)
        out.append(tok)
    rest = text[pos:]
    if rest:
        out.append(rest)
    for piece in out:
        if isinstance(piece, str):
            stray = [c for c in piece if bd.is_kanji(c)]
            if stray:
                errors.append(f"ERROR {ctx}: kanji outside [ ] markup: {''.join(stray)} in '{piece.strip()}'")
            if "[" in piece or "]" in piece or "|" in piece:
                errors.append(f"ERROR {ctx}: broken markup near '{piece.strip()}'")
    # merge adjacent strings
    merged = []
    for p in out:
        if isinstance(p, str) and merged and isinstance(merged[-1], str):
            merged[-1] += p
        else:
            merged.append(p)
    return merged


def compile_chapter(ch, allowed):
    path = os.path.join(STORIES, "ch%02d.md" % ch["id"])
    errors = []
    if not os.path.exists(path):
        return None, [f"MISSING ch{ch['id']:02d}"]
    raw = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    head, _, body = raw.partition("## spirits")
    spirits_raw, _, body = body.partition("## text")
    text_raw, _, quiz_raw = body.partition("## quiz")
    meta = {}
    for line in head.splitlines():
        if ":" in line:
            k, _, v = line.partition(":")
            meta[k.strip()] = v.strip()
    counts = {}
    for key in ("title", "titleJa", "summary"):
        if not meta.get(key):
            errors.append(f"ERROR ch{ch['id']}: missing '{key}:' line")
    out = {
        "id": ch["id"],
        "level": ch["level"],
        "kanji": ch["kanji"],
        "title": meta.get("title", ""),
        "titleJa": parse_line(meta.get("titleJa", ""), allowed, errors, f"ch{ch['id']} titleJa", {}),
        "summary": meta.get("summary", ""),
    }
    spirits = {}
    for line in spirits_raw.splitlines():
        line = line.strip()
        if not line:
            continue
        k, sep, v = line.partition(":")
        k = k.strip()
        if not sep or len(k) != 1:
            errors.append(f"ERROR ch{ch['id']} spirits: bad line '{line}' (expected 'X: personality | mnemonic')")
            continue
        pers, _, mnem = v.partition("|")
        spirits[k] = {"p": pers.strip(), "m": mnem.strip()}
    for k in ch["kanji"]:
        if k not in spirits:
            errors.append(f"ERROR ch{ch['id']} spirits: missing entry for {k}")
    out["spirits"] = spirits

    paras, cur, pending_j, n_sent = [], [], None, 0
    lineno = 0
    for line in text_raw.splitlines():
        lineno += 1
        s = line.strip()
        if not s:
            if cur:
                paras.append(cur)
                cur = []
            continue
        if s.startswith("J:"):
            if pending_j is not None:
                errors.append(f"ERROR ch{ch['id']} text line {lineno}: J: without a following E:")
            pending_j = parse_line(s[2:].strip(), allowed, errors, f"ch{ch['id']} text line {lineno}", counts)
        elif s.startswith("E:"):
            if pending_j is None:
                errors.append(f"ERROR ch{ch['id']} text line {lineno}: E: without a J: before it")
                continue
            cur.append({"j": pending_j, "e": s[2:].strip()})
            pending_j = None
            n_sent += 1
        else:
            errors.append(f"ERROR ch{ch['id']} text line {lineno}: line must start with J: or E: -> '{s[:30]}'")
    if cur:
        paras.append(cur)
    out["paras"] = paras

    quiz, q = [], None
    for line in quiz_raw.splitlines():
        s = line.strip()
        if s.startswith("Q:"):
            q = {"q": s[2:].strip()}
        elif s.startswith("A:") and q:
            opts = [o.strip() for o in s[2:].split("|")]
            ans = [i for i, o in enumerate(opts) if o.startswith("*")]
            if len(ans) != 1:
                errors.append(f"ERROR ch{ch['id']} quiz: exactly one option must start with *")
                continue
            q["o"] = [o.lstrip("*").strip() for o in opts]
            q["a"] = ans[0]
            quiz.append(q)
            q = None
    if len(quiz) < 2:
        errors.append(f"ERROR ch{ch['id']} quiz: need at least 2 questions")
    out["quiz"] = quiz

    lo, hi = {5: (20, 34), 4: (25, 40), 3: (30, 46)}[ch["level"]]
    if not lo <= n_sent <= hi:
        errors.append(f"WARN ch{ch['id']}: {n_sent} sentences (target {lo}-{hi})")
    for k in ch["kanji"]:
        uses = counts.get(k, [])
        if len(uses) < 2:
            errors.append(f"ERROR ch{ch['id']}: new kanji {k} used {len(uses)} time(s); use it at least 3 times")
        elif len(uses) < 3:
            errors.append(f"WARN ch{ch['id']}: new kanji {k} used only {len(uses)} times (aim for 3+)")
        distinct = {u for u in uses}
        if len(uses) >= 2 and len(distinct) < 2:
            errors.append(f"WARN ch{ch['id']}: new kanji {k} only appears in one word/reading ({uses[0]}); use it in a second word")
        info = KANJI[k]
        if info["on"] and info["kun"] and uses:
            types = set()
            for p in paras:
                for sent in p:
                    for t in sent["j"]:
                        if isinstance(t, dict):
                            for g in t["g"]:
                                if g["t"] == k and g["y"] in ("on", "kun"):
                                    types.add(g["y"])
            if len(types) < 2:
                errors.append(f"WARN ch{ch['id']}: {k} has on and kun readings but the story only shows {types or 'neither'}; show both if natural")
    return out, errors


def main():
    only = {int(a) for a in sys.argv[1:] if a.isdigit()}
    allowed = set()
    compiled, all_errors = [], []
    for ch in CHAPTERS:
        allowed |= set(ch["kanji"])
        res, errs = compile_chapter(ch, set(allowed))
        if only and ch["id"] not in only:
            errs = [e for e in errs if not e.startswith("MISSING")]
            hard = [e for e in errs if e.startswith("ERROR")]
            if res and not hard:
                compiled.append(res)
            continue
        all_errors += errs
        if res and not any(e.startswith("ERROR") for e in errs):
            compiled.append(res)
    if not only:  # full build writes the app data; validating single chapters writes nothing
        with open(os.path.join(bd.OUT, "stories.json"), "w", encoding="utf-8") as f:
            json.dump(compiled, f, ensure_ascii=False, separators=(",", ":"))
    for e in all_errors:
        print(e)
    n_err = sum(1 for e in all_errors if e.startswith("ERROR"))
    print(f"\ncompiled {len(compiled)} chapter(s); {n_err} error(s), {sum(1 for e in all_errors if e.startswith('WARN'))} warning(s)")
    sys.exit(1 if n_err else 0)


if __name__ == "__main__":
    main()
