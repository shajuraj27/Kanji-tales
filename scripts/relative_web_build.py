#!/usr/bin/env python3
"""Make the exported web build (dist/) work from any sub-path by rewriting absolute URLs to relative ones.
Usage: python3 scripts/relative_web_build.py dist OUT_DIR"""
import os, re, shutil, sys
src, out = sys.argv[1], sys.argv[2]
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out, ignore=shutil.ignore_patterns("node_modules", "metadata.json"))
for root, _, files in os.walk(out):
    for f in files:
        p = os.path.join(root, f)
        if f.endswith((".js", ".html")):
            s = open(p, encoding="utf-8").read()
            s = s.replace('"/assets/', '"./assets/').replace('"/_expo/', '"./js/').replace('href="/favicon.ico"', 'href="./favicon.ico"')
            if f == "index.html":
                s = s.replace("<title>Kanji Tales</title>", "<title>Kanji Tales</title>\n    <meta name=\"claude:search\" content=\"A Japanese kanji learning app that teaches the JLPT N5 to N3 kanji through an illustrated-feeling serial story. Readers tap words for meanings, on'yomi and kun'yomi readings, stroke-order animation and example words, then practise handwriting and spaced-repetition quizzes. Classic washi-paper look with Japanese serif type; similar to a graded reader combined with a kanji flashcard app.\" />")
            open(p, "w", encoding="utf-8").write(s)
# some static hosts reserve names starting with "_": move _expo/static/js/web -> js
os.rename(os.path.join(out, "_expo", "static", "js", "web"), os.path.join(out, "js"))
shutil.rmtree(os.path.join(out, "_expo"))
for f in os.listdir(os.path.join(out, "js")):
    p = os.path.join(out, "js", f)
    s = open(p, encoding="utf-8").read()
    open(p, "w", encoding="utf-8").write(s)
idx = os.path.join(out, "index.html")
s = open(idx, encoding="utf-8").read().replace('"./js/static/js/web/', '"./js/')
open(idx, "w", encoding="utf-8").write(s)
print("ok")
