#!/usr/bin/env python3
"""Build data for the Dojo game mode (N5 -> N1), separate from the story chapters.

Inputs:
  src/data/words.json        - JLPT vocabulary with furigana alignment (from build_data.py)
  data/raw/kanji.json        - davidluzgouveia/kanji-data (KANJIDIC2 + JLPT levels)
  data/raw/examples.utf.gz   - Tanaka Corpus / Tatoeba example sentences (CC BY 2.0 FR), with word index lines

Outputs (src/data/dojo):
  stages.json   - sections and stages for every level (bundled; small)
  kanji.json    - compact info for all 2,211 JLPT kanji (bundled)
  sents-n{L}.json - example sentences for the words taught in level L (loaded on demand)

Design: the Dojo is word-first. Each stage teaches ~8 words of one JLPT level plus the new kanji of that level
that those words need. A word is only placed once every same-or-easier-level kanji in it has been taught;
kanji from harder levels may appear early and are shown with furigana.
"""
import gzip
import json
import math
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "src", "data", "dojo")
os.makedirs(OUT, exist_ok=True)

WORDS = json.load(open(os.path.join(ROOT, "src", "data", "words.json"), encoding="utf-8"))
KRAW = json.load(open(os.path.join(RAW, "kanji.json"), encoding="utf-8"))
LEVELS = (5, 4, 3, 2, 1)
WORDS_PER_STAGE = 8
STAGES_PER_SECTION = 8


def is_kanji(c):
    return "一" <= c <= "鿿" or c == "々" or "㐀" <= c <= "䶿"


def kata_to_hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


KLEVEL = {k: v["jlpt_new"] for k, v in KRAW.items() if v.get("jlpt_new")}
KFREQ = {k: (KRAW[k].get("freq") or 3000) for k in KLEVEL}


# ------------------------------------------------------------------ kanji (compact, all levels)
def kanji_meanings(info):
    out, seen = [], set()
    for m in (info.get("wk_meanings") or []) + (info.get("meanings") or []):
        if "radical" in m.lower() and "(no." in m.lower():
            continue
        m = m.lstrip("^")
        if m.lower() in seen:
            continue
        seen.add(m.lower())
        out.append(m)
    return out[:4]


words_with = defaultdict(list)
for w in WORDS:
    if "～" in w["w"] or "〜" in w["w"]:
        continue
    for c in set(w["w"]):
        if c in KLEVEL:
            words_with[c].append(w["id"])

kanji_out = {}
for k, lvl in KLEVEL.items():
    info = KRAW[k]
    # example words: easiest level first, then shortest
    ex = sorted(words_with.get(k, []), key=lambda i: (-WORDS[i]["l"], len(WORDS[i]["w"])))[:6]
    kanji_out[k] = {
        "l": lvl,
        "m": kanji_meanings(info),
        "on": [kata_to_hira(r) for r in info.get("readings_on") or [] if r.replace("-", "")],
        "kun": [r for r in info.get("readings_kun") or [] if r.replace("-", "")],
        "s": info.get("strokes"),
        "ex": ex,
    }


# ------------------------------------------------------------------ stages
def word_score(w):
    ks = [c for c in w["w"] if c in KLEVEL]
    if not ks:
        return 800 + len(w["r"]) * 40  # kana words: spread through the level
    return max(KFREQ[c] for c in ks) + len(w["w"]) * 10


known = set()
stages = []
sections = []
for L in LEVELS:
    focus = sorted([k for k, l in KLEVEL.items() if l == L], key=lambda k: ((KRAW[k].get("wk_level") or 99), KFREQ[k]))
    pool, seen_expr = [], set()
    for w in sorted((w for w in WORDS if w["l"] == L and "～" not in w["w"] and "〜" not in w["w"]), key=word_score):
        if w["w"] in seen_expr:  # e.g. 十 (じゅう) and 十 (とお): teach one entry per spelling
            continue
        seen_expr.add(w["w"])
        pool.append(w)
    n_stages_est = max(1, math.ceil(len(pool) / WORDS_PER_STAGE))
    per_stage = max(1, math.ceil(len(focus) / n_stages_est))
    used = set()
    level_stages = []

    def gate_ok(w):
        # every same-or-easier-level kanji must already be taught
        return all(c in known for c in w["w"] if c in KLEVEL and KLEVEL[c] >= L)

    while len(used) < len(pool) or focus:
        new_k = []
        while focus and len(new_k) < per_stage:
            new_k.append(focus.pop(0))
        known.update(new_k)
        chosen = []
        # 1) words that use this stage's new kanji
        for k in new_k:
            for w in pool:
                if w["id"] not in used and k in w["w"] and gate_ok(w) and w["id"] not in chosen:
                    chosen.append(w["id"])
                    break
        # 2) fill with other ready words, most common first
        for w in pool:
            if len(chosen) >= WORDS_PER_STAGE:
                break
            if w["id"] not in used and w["id"] not in chosen and gate_ok(w):
                chosen.append(w["id"])
        # nothing ready and no kanji left to unlock: place leftovers anyway
        if not chosen and not new_k:
            chosen = [w["id"] for w in pool if w["id"] not in used][:WORDS_PER_STAGE]
        if not chosen and new_k and not focus:
            pass  # kanji-only stage at the end of a level is fine
        used.update(chosen)
        if not chosen and not new_k:
            break
        level_stages.append({"l": L, "k": "".join(new_k), "w": chosen})

    # merge tiny trailing stages
    while len(level_stages) > 1 and len(level_stages[-1]["w"]) + len(level_stages[-1]["k"]) < 4:
        last = level_stages.pop()
        level_stages[-1]["k"] += last["k"]
        level_stages[-1]["w"] += last["w"]

    for i in range(0, len(level_stages), STAGES_PER_SECTION):
        sec_id = len(sections) + 1
        ids = []
        for st in level_stages[i:i + STAGES_PER_SECTION]:
            st["id"] = len(stages) + 1
            st["sec"] = sec_id
            stages.append(st)
            ids.append(st["id"])
        sections.append({"id": sec_id, "l": L, "n": len([s for s in sections if s["l"] == L]) + 1, "st": ids})

print("stages per level:", {L: sum(1 for s in stages if s["l"] == L) for L in LEVELS}, file=sys.stderr)
print("sections:", len(sections), "stages:", len(stages), file=sys.stderr)
missing_k = [k for k in KLEVEL if k not in known]
print("kanji never taught:", len(missing_k), file=sys.stderr)

# ------------------------------------------------------------------ sentences (Tanaka corpus)
TOKEN = re.compile(r"^(?P<h>[^\(\[\{~]+)(?:\((?P<r>[^)]*)\))?(?:\[(?P<s>\d+)\])?(?:\{(?P<f>[^}]*)\})?(?P<g>~)?$")

reading_of = defaultdict(set)  # expression -> readings from the vocab list
for w in WORDS:
    reading_of[w["w"]].add(kata_to_hira(w["r"]))

try:
    import pykakasi
    KAKASI = pykakasi.kakasi()
except Exception:  # noqa: BLE001
    KAKASI = None


def kakasi_reading(text):
    if not KAKASI:
        return None
    return "".join(x["hira"] for x in KAKASI.convert(text))


def ruby_parts(surface, head, head_reading):
    """Split a surface form into parts: plain kana strings and [kanji_run, reading] pairs."""
    if not any(is_kanji(c) for c in surface):
        return [surface]
    reading = None
    if head_reading and head == surface:
        reading = head_reading
    elif head_reading:
        # inflected: same kanji prefix as the headword; drop the headword's kana tail from its reading
        m = re.match(r"^(.*?)([ぁ-ゖー]*)$", head)
        kpart, tail = m.group(1), m.group(2)
        if kpart and surface.startswith(kpart) and head_reading.endswith(tail) and not any(is_kanji(c) for c in surface[len(kpart):]):
            kread = head_reading[: len(head_reading) - len(tail)] if tail else head_reading
            return split_runs(kpart, kread) + ([surface[len(kpart):]] if surface[len(kpart):] else [])
    if reading is None and head != surface:
        # spelling differs from the headword (人込み -> 人ごみ): the reading is usually the same
        hr = head_reading or kakasi_reading(head)
        if hr:
            parts = split_runs(surface, hr)
            if not (len(parts) == 1 and isinstance(parts[0], list) and parts[0][0] == surface and any(not is_kanji(c) for c in surface)):
                return parts
    if reading is None:
        reading = kakasi_reading(surface)
    if not reading:
        return [surface]
    return split_runs(surface, reading)


def split_runs(text, reading):
    """Align text (kanji+kana) with its full reading using kana anchors."""
    runs = []
    for c in text:
        kind = "k" if is_kanji(c) else "a"
        if runs and runs[-1][0] == kind:
            runs[-1][1] += c
        else:
            runs.append([kind, c])
    pattern = "^" + "".join("(.+?)" if kind == "k" else "(" + re.escape(kata_to_hira(t)) + ")" for kind, t in runs) + "$"
    m = re.match(pattern, kata_to_hira(reading))
    if not m:
        return [[text, reading]]
    out = []
    for (kind, t), g in zip(runs, m.groups()):
        out.append([t, g] if kind == "k" else t)
    return out


target_ids = {wid for st in stages for wid in st["w"]}
by_expr = defaultdict(list)
for wid in target_ids:
    w = WORDS[wid]
    by_expr[w["w"]].append(wid)

cands = defaultdict(list)  # word id -> [(score, sentence)]
lines = gzip.open(os.path.join(RAW, "examples.utf.gz"), "rt", encoding="utf-8").read().split("\n")
for i in range(0, len(lines) - 1):
    a = lines[i]
    if not a.startswith("A: "):
        continue
    b = lines[i + 1]
    if not b.startswith("B: "):
        continue
    ja, _, en = a[3:].partition("\t")
    en = en.split("#ID=")[0].strip()
    if not (5 <= len(ja) <= 30) or not en:
        continue
    toks = []
    for raw in b[3:].split(" "):
        m = TOKEN.match(raw)
        if not m:
            toks = None
            break
        toks.append(m.groupdict())
    if not toks:
        continue
    # locate each token's surface in the sentence, in order
    pos, groups, ok = 0, [], True
    for t in toks:
        surf = t["f"] or t["h"]
        j = ja.find(surf, pos)
        if j < 0:
            ok = False
            break
        if j > pos:
            groups.append({"text": ja[pos:j], "tok": None})
        groups.append({"text": surf, "tok": t})
        pos = j + len(surf)
    if not ok:
        continue
    if pos < len(ja):
        groups.append({"text": ja[pos:], "tok": None})
    hard = sum(1 for c in ja if is_kanji(c) and KLEVEL.get(c, 0) == 0) * 3 + sum(1 for c in ja if is_kanji(c))
    for gi, g in enumerate(groups):
        t = g["tok"]
        if not t:
            continue
        hits = by_expr.get(t["h"], []) + (by_expr.get(g["text"], []) if g["text"] != t["h"] else [])
        for wid in set(hits):
            w = WORDS[wid]
            if t["r"] and kata_to_hira(t["r"]) != kata_to_hira(w["r"]) and t["h"] == w["w"]:
                continue
            wk = [c for c in w["w"] if is_kanji(c)]
            if wk and not all(c in g["text"] for c in wk):
                continue  # written in kana here (often a different sense): useless as a kanji cloze
            lvl_pen = sum(5 for c in ja if c in KLEVEL and KLEVEL[c] < w["l"] - 1)
            score = (0 if t["g"] else 15) + hard + lvl_pen + abs(len(ja) - 14)
            if len(cands[wid]) < 40:
                cands[wid].append((score, ja, en, groups, gi))


def render(groups, target):
    out = []
    for gi, g in enumerate(groups):
        t = g["tok"]
        if t:
            rd = t["r"] or (next(iter(reading_of[t["h"]])) if len(reading_of.get(t["h"], ())) == 1 else None)
            parts = ruby_parts(g["text"], t["h"], kata_to_hira(rd) if rd else None)
        else:
            parts = ruby_parts(g["text"], g["text"], None) if any(is_kanji(c) for c in g["text"]) else [g["text"]]
        out.append(parts)
    return {"j": out, "t": target}


sents = {L: {} for L in LEVELS}
covered = 0
for wid in target_ids:
    lst = sorted(cands.get(wid, []), key=lambda x: x[0])
    chosen, seen_ja = [], set()
    for score, ja, en, groups, gi in lst:
        if ja in seen_ja:
            continue
        seen_ja.add(ja)
        s = render(groups, gi)
        s["e"] = en
        chosen.append(s)
        if len(chosen) == 2:
            break
    if chosen:
        covered += 1
        sents[WORDS[wid]["l"]][str(wid)] = chosen
print(f"sentences: {covered}/{len(target_ids)} words have examples", file=sys.stderr)


def dump(name, obj):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    print(f"dojo/{name}: {os.path.getsize(path) // 1024} KB", file=sys.stderr)


dump("stages.json", {"sections": sections, "stages": stages})
dump("kanji.json", kanji_out)
for L in LEVELS:
    dump(f"sents-n{L}.json", sents[L])
