#!/usr/bin/env python3
"""Build app data for Kanji Tales from open sources.

Inputs (data/raw):
  kanji.json         - davidluzgouveia/kanji-data (KANJIDIC2 + JLPT levels)
  n1..n5.csv         - jamsinclair/open-anki-jlpt-decks (JLPT vocab)
  kanjivg/*.svg      - KanjiVG stroke data (CC BY-SA 3.0)

Outputs (src/data):
  kanji.json    - per-kanji meanings, readings, example words grouped by reading
  words.json    - vocabulary with per-kanji reading alignment (furigana)
  strokes.json  - stroke paths, stroke number positions, components
  chapters.json - kanji groups per story chapter (N5 -> N3)
"""
import csv
import json
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "src", "data")
os.makedirs(OUT, exist_ok=True)

KANJI = json.load(open(os.path.join(RAW, "kanji.json"), encoding="utf-8"))
TARGET_LEVELS = (5, 4, 3)


def kata_to_hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


def is_kanji(c):
    return "一" <= c <= "鿿" or c == "々" or "㐀" <= c <= "䶿"


RENDAKU = {
    "か": "が", "き": "ぎ", "く": "ぐ", "け": "げ", "こ": "ご",
    "さ": "ざ", "し": "じ", "す": "ず", "せ": "ぜ", "そ": "ぞ",
    "た": "だ", "ち": "ぢ", "つ": "づ", "て": "で", "と": "ど",
    "は": "ばぱ", "ひ": "びぴ", "ふ": "ぶぷ", "へ": "べぺ", "ほ": "ぼぽ",
}
# ぢ/づ are often written じ/ず
EXTRA_VOICE = {"ち": "じ", "つ": "ず"}


def variants(r):
    """Yield (variant, penalty) for sound changes: rendaku, gemination."""
    out = [(r, 0)]
    if r and r[0] in RENDAKU:
        for v in RENDAKU[r[0]]:
            out.append((v + r[1:], 1))
        if r[0] in EXTRA_VOICE:
            out.append((EXTRA_VOICE[r[0]] + r[1:], 1))
    for base, pen in list(out):
        if len(base) >= 2 and base[-1] in "つくちきち":
            out.append((base[:-1] + "っ", pen + 1))
    return out


def candidates(k):
    """Return list of (reading_in_word, key, type, penalty)."""
    info = KANJI.get(k)
    if not info:
        return []
    res = []
    for on in info.get("readings_on") or []:
        on = kata_to_hira(on).replace("-", "")
        if not on:
            continue
        for v, p in variants(on):
            res.append((v, on, "on", p))
    for kun in info.get("readings_kun") or []:
        raw = kun.replace("-", "")
        if not raw:
            continue
        stem = raw.split(".")[0]
        full = raw.replace(".", "")
        for form in {stem, full}:
            for v, p in variants(form):
                res.append((v, raw, "kun", p + (0.2 if form == full and "." in raw else 0)))
    # longer first helps the search find natural splits sooner
    res.sort(key=lambda x: (-len(x[0]), x[3]))
    return res


def align(expr, reading, fallback=True):
    """Align word expression with its reading.

    Returns list of segments: {t: text, r: reading, k: kanji_reading_key, y: on|kun|special}
    or None if alignment fails entirely.
    """
    reading = kata_to_hira(reading)
    chars = list(expr)
    n = len(chars)
    best = [None, 1e9]

    def score(segs):
        s = 0.0
        for i, seg in enumerate(segs):
            s += seg["p"]
            if seg["y"] == "kun":
                prev_k = i > 0 and segs[i - 1]["y"] in ("on", "kun")
                next_k = i + 1 < len(segs) and segs[i + 1]["y"] in ("on", "kun")
                if prev_k or next_k:
                    s += 0.3  # compounds lean on'yomi
            if seg["y"] == "on":
                nxt = segs[i + 1] if i + 1 < len(segs) else None
                prv = segs[i - 1] if i > 0 else None
                alone = (not nxt or nxt["y"] == "kana") and (not prv or prv["y"] == "kana")
                if alone and nxt and nxt["y"] == "kana":
                    s += 0.3  # single kanji + okurigana leans kun'yomi
        return s

    def rec(i, j, segs, prev_cands):
        if best[1] == 0:
            return
        if i == n:
            if j == len(reading):
                sc = score(segs)
                if sc < best[1]:
                    best[0], best[1] = list(segs), sc
            return
        c = chars[i]
        if not is_kanji(c):
            h = kata_to_hira(c)
            if reading[j:j + len(h)] == h or (c == "ー" and j < len(reading)):
                ln = len(h) if c != "ー" else 1
                segs.append({"t": c, "r": reading[j:j + ln], "y": "kana", "p": 0})
                rec(i + 1, j + ln, segs, None)
                segs.pop()
            return
        cands = candidates(c) if c != "々" else [
            (v, key, y, p) for (_, key, y, p0) in (prev_cands or []) for v, p in variants(key) for p in [p0 + p]
        ]
        seen = set()
        for v, key, y, p in cands:
            if (v, key, y) in seen:
                continue
            seen.add((v, key, y))
            if reading.startswith(v, j):
                segs.append({"t": c, "r": v, "k": key, "y": y, "p": p})
                rec(i + 1, j + len(v), segs, cands)
                segs.pop()

    rec(0, 0, [], None)
    if best[0] is not None:
        return [{k: v for k, v in s.items() if k != "p"} for s in best[0]]

    if not fallback:
        return None
    # Fallback: kana anchors with kanji runs as special readings (jukujikun / ateji)
    runs = []
    for c in chars:
        kind = "k" if is_kanji(c) else "a"
        if runs and runs[-1][0] == kind:
            runs[-1][1] += c
        else:
            runs.append([kind, c])
    pattern = "^" + "".join(
        "(.+?)" if kind == "k" else "(" + re.escape(kata_to_hira(t)) + ")" for kind, t in runs
    ) + "$"
    m = re.match(pattern, reading)
    if not m:
        return None
    segs = []
    for (kind, t), g in zip(runs, m.groups()):
        if kind == "a":
            segs.append({"t": t, "r": g, "y": "kana"})
        else:
            segs.append({"t": t, "r": g, "y": "special"})
    return segs


def clean_meaning(m):
    m = m.strip().strip('"')
    return re.sub(r"\s+", " ", m)


# ---------------------------------------------------------------- vocabulary
words = []
seen = set()
for lvl in (5, 4, 3, 2, 1):
    with open(os.path.join(RAW, f"n{lvl}.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            expr, rd, meaning = row["expression"].strip(), row["reading"].strip(), row["meaning"]
            if not expr or not rd:
                continue
            # entries like "一昨日; 一昨年" -> take first form
            expr = re.split(r"[;；、,]", expr)[0].strip()
            rd = re.split(r"[;；、,]", rd)[0].strip()
            # some entries carry a suru / na suffix only in the reading
            if any(is_kanji(c) for c in expr) and align(expr, rd, False) is None:
                for suf in ("する", "な"):
                    if rd.endswith(suf) and not expr.endswith(suf) and align(expr, rd[: -len(suf)], False):
                        rd = rd[: -len(suf)]
                        break
            if expr.endswith("な") and len(expr) > 1 and rd.endswith("な"):
                expr, rd = expr[:-1], rd[:-1]
            key = (expr, rd)
            if key in seen:
                continue
            seen.add(key)
            words.append({"w": expr, "r": rd, "m": clean_meaning(meaning), "l": lvl})

aligned_fail = 0
for i, w in enumerate(words):
    w["id"] = i
    if any(is_kanji(c) for c in w["w"]):
        segs = align(w["w"], w["r"])
        if segs is None:
            aligned_fail += 1
        else:
            w["s"] = segs
print(f"words: {len(words)}  alignment failures: {aligned_fail}", file=sys.stderr)

# ---------------------------------------------------------------- kanji
def kanji_meanings(info):
    out, seen_m = [], set()
    for m in (info.get("wk_meanings") or []) + (info.get("meanings") or []):
        if "radical" in m.lower() and "(no." in m.lower():
            continue
        m = m.lstrip("^")
        if m.lower() in seen_m:
            continue
        seen_m.add(m.lower())
        out.append(m)
    return out[:6]


targets = {k: v for k, v in KANJI.items() if v.get("jlpt_new") in TARGET_LEVELS}

examples = defaultdict(lambda: defaultdict(list))  # kanji -> reading key -> [word ids]
for w in words:
    if "～" in w["w"] or "〜" in w["w"]:
        continue
    for seg in w.get("s", []):
        if seg["y"] in ("on", "kun"):
            if len(seg["t"]) == 1 and seg["t"] in targets:
                examples[seg["t"]][(seg["y"], seg["k"])].append(w["id"])
        elif seg["y"] == "special":
            for c in seg["t"]:
                if c in targets:
                    examples[c][("special", "")].append(w["id"])

kanji_out = {}
for k, info in targets.items():
    groups = []
    on_list = [kata_to_hira(r) for r in info.get("readings_on") or []]
    kun_list = info.get("readings_kun") or []
    ex = examples.get(k, {})
    order = [("on", r.replace("-", "")) for r in on_list] + [("kun", r.replace("-", "")) for r in kun_list] + [("special", "")]
    used = set()
    for key in order + sorted(ex.keys()):
        if key in used or key not in ex:
            continue
        used.add(key)
        ids = sorted(set(ex[key]), key=lambda i: (-words[i]["l"], len(words[i]["w"])))
        groups.append({"y": key[0], "k": key[1], "w": ids[:10], "n": len(ids)})
    groups.sort(key=lambda g: ({"on": 0, "kun": 1, "special": 2}[g["y"]], -g["n"]))
    kanji_out[k] = {
        "c": k,
        "l": info["jlpt_new"],
        "s": info["strokes"],
        "f": info.get("freq"),
        "g": info.get("grade"),
        "m": kanji_meanings(info),
        "on": [r for r in on_list if r.replace("-", "")],
        "kun": kun_list,
        "ex": groups,
        "wk": info.get("wk_level") or 99,
    }


# ---------------------------------------------------------------- svg path sampling
def _num_tokens(d):
    return re.findall(r"[MmCcSsLlHhVvZz]|-?\d*\.?\d+(?:e-?\d+)?", d)


def sample_path(d, per_curve=16):
    """Return polyline points [[x,y],...] approximating an SVG path (KanjiVG subset)."""
    toks = _num_tokens(d)
    i, cmd = 0, None
    x = y = sx = sy = 0.0
    last_c2 = None
    pts = []

    def num():
        nonlocal i
        v = float(toks[i]); i += 1
        return v

    def cubic(p0, p1, p2, p3):
        for k in range(1, per_curve + 1):
            t = k / per_curve
            mt = 1 - t
            pts.append([
                mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0],
                mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1],
            ])

    while i < len(toks):
        if re.fullmatch(r"[A-Za-z]", toks[i]):
            cmd = toks[i]; i += 1
            if cmd in "Zz":
                pts.append([sx, sy]); x, y = sx, sy
                continue
        rel = cmd.islower()
        C = cmd.upper()
        if C == "M":
            nx, ny = num(), num()
            if rel: nx += x; ny += y
            x, y, sx, sy = nx, ny, nx, ny
            pts.append([x, y]); last_c2 = None
            cmd = "l" if rel else "L"
        elif C == "L":
            nx, ny = num(), num()
            if rel: nx += x; ny += y
            for k in range(1, 5):
                pts.append([x + (nx - x) * k / 4, y + (ny - y) * k / 4])
            x, y = nx, ny; last_c2 = None
        elif C == "H":
            nx = num() + (x if rel else 0)
            pts.append([nx, y]); x = nx; last_c2 = None
        elif C == "V":
            ny = num() + (y if rel else 0)
            pts.append([x, ny]); y = ny; last_c2 = None
        elif C == "C":
            vals = [num() for _ in range(6)]
            if rel:
                vals = [v + (x if j % 2 == 0 else y) for j, v in enumerate(vals)]
            cubic((x, y), vals[0:2], vals[2:4], vals[4:6])
            last_c2 = vals[2:4]; x, y = vals[4], vals[5]
        elif C == "S":
            vals = [num() for _ in range(4)]
            if rel:
                vals = [v + (x if j % 2 == 0 else y) for j, v in enumerate(vals)]
            c1 = [2 * x - last_c2[0], 2 * y - last_c2[1]] if last_c2 else [x, y]
            cubic((x, y), c1, vals[0:2], vals[2:4])
            last_c2 = vals[0:2]; x, y = vals[2], vals[3]
        else:
            raise ValueError("unsupported path command " + cmd)
    return pts


def poly_len(pts):
    return sum(((pts[k][0] - pts[k - 1][0]) ** 2 + (pts[k][1] - pts[k - 1][1]) ** 2) ** 0.5 for k in range(1, len(pts)))


def resample(pts, n=20):
    total = poly_len(pts)
    if total == 0:
        return [pts[0]] * n
    out, step, acc = [pts[0]], total / (n - 1), 0.0
    target = step
    for k in range(1, len(pts)):
        a, b = pts[k - 1], pts[k]
        seg = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        while seg > 0 and acc + seg >= target and len(out) < n:
            t = (target - acc) / seg
            out.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
            target += step
        acc += seg
    while len(out) < n:
        out.append(pts[-1])
    return [[int(round(p[0])), int(round(p[1]))] for p in out]

# ---------------------------------------------------------------- strokes
NS = "{http://www.w3.org/2000/svg}"
KVG = "{http://kanjivg.tagaini.net}"
import xml.etree.ElementTree as ET

strokes_out = {}
for k in targets:
    path = os.path.join(RAW, "kanjivg", "%05x.svg" % ord(k))
    tree = ET.parse(path)
    root = tree.getroot()
    paths = []
    comps = []
    for g in root.iter(NS + "g"):
        el = g.get(KVG + "element")
        gid = g.get("id", "")
        if el and gid.count("-g") == 1 and gid.endswith(tuple("0123456789")) and el != k:
            # top-level components only (one -g level)
            if re.fullmatch(r"kvg:[0-9a-f]+-g\d+", gid):
                comps.append({"e": el, "p": g.get(KVG + "position") or "", "o": g.get(KVG + "original") or ""})
    for p in root.iter(NS + "path"):
        paths.append(p.get("d"))
    nums = []
    for t in root.iter(NS + "text"):
        m = re.search(r"matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)", t.get("transform", ""))
        if m:
            nums.append([float(m.group(1)), float(m.group(2))])
    lens, samples = [], []
    for d in paths:
        pts = sample_path(d)
        lens.append(round(poly_len(pts) + 1, 1))
        samples.append(resample(pts, 16))
    strokes_out[k] = {"p": paths, "n": nums, "c": comps, "l": lens, "q": samples}
    if len(paths) != targets[k]["strokes"]:
        pass  # KanjiVG is the stroke authority for drawing

for k, v in kanji_out.items():
    v["parts"] = strokes_out[k]["c"]

# ---------------------------------------------------------------- chapters
def split_even(items, size):
    n = max(1, round(len(items) / size))
    base, extra = divmod(len(items), n)
    out, i = [], 0
    for c in range(n):
        ln = base + (1 if c < extra else 0)
        out.append(items[i:i + ln])
        i += ln
    return out


chapters = []
for lvl, size in ((5, 8), (4, 10), (3, 12)):
    ks = sorted([k for k, v in kanji_out.items() if v["l"] == lvl], key=lambda k: (kanji_out[k]["wk"], kanji_out[k]["f"] or 9999))
    for group in split_even(ks, size):
        chapters.append({"id": len(chapters) + 1, "level": lvl, "kanji": group})

for v in kanji_out.values():
    del v["wk"]

if __name__ == "__main__":
    def dump(name, obj):
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        print(f"{name}: {os.path.getsize(os.path.join(OUT, name)) // 1024} KB", file=sys.stderr)

    dump("kanji.json", kanji_out)
    dump("words.json", words)
    dump("strokes.json", strokes_out)
    dump("chapters.json", chapters)
    print("chapters:", len(chapters), [len(c["kanji"]) for c in chapters], file=sys.stderr)
