#!/usr/bin/env python3
"""Writer helper.
  python3 scripts/allowed.py 12          -> kanji allowed in chapter 12 (all earlier + its own new kanji)
  python3 scripts/allowed.py 12 words    -> also list JLPT words whose kanji are all allowed in chapter 12
"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(ROOT, "src/data/chapters.json"), encoding="utf-8"))
W = json.load(open(os.path.join(ROOT, "src/data/words.json"), encoding="utf-8"))
n = int(sys.argv[1])
allowed = set()
for c in C:
    if c["id"] <= n:
        allowed |= set(c["kanji"])
new = next(c for c in C if c["id"] == n)["kanji"]
print("NEW in this chapter:", " ".join(new))
print("ALL allowed:", "".join(k for c in C if c["id"] <= n for k in c["kanji"]))
if len(sys.argv) > 2:
    def kanji(s): return [ch for ch in s if "一" <= ch <= "鿿"]
    for w in W:
        ks = kanji(w["w"])
        if ks and all(k in allowed for k in ks) and any(k in new for k in ks):
            print(f'{w["w"]}\t{w["r"]}\tN{w["l"]}\t{w["m"][:50]}')
