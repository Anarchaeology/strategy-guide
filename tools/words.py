"""Tesseract's tables (tools/ocr.ps1) -> words/NNN.json, one per page picture.

    python tools/words.py C:/work/ocr

A page's file is {"lines": [[[word, x, y, w, h], ...], ...]}: its words line by line in reading order, each with its
box in ten-thousandths of the page's width (x, w) and height (y, h), so the boxes fit the picture at any size. The
search (tools/build.py writes search.json from these) finds words here; the reader draws a found word's box.

Left out: marks with no letter or digit in them (stray "|", "_" and the like that Tesseract reads out of rules and
artwork).
"""
import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = sys.argv[1]
out = os.path.join(ROOT, "words")
os.makedirs(out, exist_ok=True)
HAS_TEXT = re.compile(r"[^\W_]")

pages = words = dropped = 0
for name in sorted(f for f in os.listdir(work) if f.endswith(".tsv")):
    W = H = 0
    lines, key = [], None
    with open(os.path.join(work, name), encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            level = int(row["level"])
            if level == 1:
                W, H = int(row["width"]), int(row["height"])
            if level != 5:
                continue
            text = row["text"].strip()
            if not HAS_TEXT.search(text):
                dropped += bool(text)
                continue
            k = (row["block_num"], row["par_num"], row["line_num"])
            if k != key:
                lines.append([])
                key = k
            x, y, w, h = (int(row[c]) for c in ("left", "top", "width", "height"))
            lines[-1].append([text, round(x * 10000 / W), round(y * 10000 / H), round(w * 10000 / W), round(h * 10000 / H)])
    with open(os.path.join(out, name[:-4] + ".json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"lines": lines}, f, ensure_ascii=False, separators=(",", ":"))
    pages += 1
    words += sum(len(l) for l in lines)
print(f"words/: {pages} pages, {words} words ({dropped} stray marks left out)")
