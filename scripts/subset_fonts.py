#!/usr/bin/env python3
"""Subset the Japanese fonts to the characters the app uses (re-run after stories change)."""
import glob, json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
chars = set()
for p in [os.path.join(ROOT, "src/data", f) for f in ("kanji.json", "words.json", "stories.json", "chapters.json")] + glob.glob(os.path.join(ROOT, "src/data/dojo/*.json")):
    if os.path.exists(p):
        chars |= set(open(p, encoding="utf-8").read())
for f in glob.glob(os.path.join(ROOT, "stories/*.md")) + glob.glob(os.path.join(ROOT, "src/**/*.tsx"), recursive=True) + glob.glob(os.path.join(ROOT, "src/**/*.ts"), recursive=True):
    chars |= set(open(f, encoding="utf-8").read())
ranges = [(0x20, 0x7E), (0xA0, 0xFF), (0x2010, 0x203B), (0x3000, 0x30FF), (0xFF01, 0xFF5E), (0x2190, 0x21FF), (0x25A0, 0x25FF), (0x2460, 0x2473)]
for a, b in ranges:
    chars |= {chr(c) for c in range(a, b + 1)}
text = "".join(sorted(c for c in chars if c.isprintable()))
open(os.path.join(ROOT, "data/subset-chars.txt"), "w", encoding="utf-8").write(text)
NM = os.path.join(ROOT, "node_modules/@expo-google-fonts")
fonts = {
    "ShipporiMincho-Regular": "shippori-mincho/400Regular/ShipporiMincho_400Regular.ttf",
    "ShipporiMincho-SemiBold": "shippori-mincho/600SemiBold/ShipporiMincho_600SemiBold.ttf",
    "KleeOne-Regular": "klee-one/400Regular/KleeOne_400Regular.ttf",
}
# Klee One (textbook handwriting) is only used for the large kanji display: keep target kanji + parts + kana
K = json.load(open(os.path.join(ROOT, "src/data/kanji.json"), encoding="utf-8"))
klee = set(K) | {p["e"] for v in K.values() for p in v.get("parts", [])} | {p["o"] for v in K.values() for p in v.get("parts", []) if p["o"]}
for a, b in ranges:
    klee |= {chr(c) for c in range(a, b + 1)}
open(os.path.join(ROOT, "data/subset-klee.txt"), "w", encoding="utf-8").write("".join(sorted(klee)))
for name, src in fonts.items():
    out = os.path.join(ROOT, "assets/fonts", name + ".ttf")
    subprocess.run([sys.executable, "-m", "fontTools.subset", os.path.join(NM, src), "--text-file=" + os.path.join(ROOT, "data/subset-klee.txt" if name.startswith("Klee") else "data/subset-chars.txt"),
                    "--output-file=" + out, "--layout-features=*", "--no-hinting", "--desubroutinize"], check=True)
    print(name, os.path.getsize(out) // 1024, "KB")
print(len(text), "characters")
