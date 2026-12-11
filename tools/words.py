"""Tesseract's tables (tools/ocr.ps1) -> words/NNN.json, one per page picture.

    python tools/words.py C:/work/ocr

A page's file is {"lines": [[[word, x, y, w, h], ...], ...]}: its words line by line in reading order, each with its
box in ten-thousandths of the page's width (x, w) and height (y, h), so the boxes fit the picture at any size. The
search (tools/build.py writes search.json from these) finds words here; the reader draws a found word's box.

Left out:
- marks with no letter or digit in them (stray "|", "_" and the like that Tesseract reads out of rules and artwork);
- anything under three tenths of the height of the page's typical word: specks, and above all rows of dots, which
  Tesseract reads as words like "cece" and "ooo." (455 of them in the book, 383 on the contents pages).

The three contents pages (iii to v) are set right from the hand-typed list in tools/contents.py. Their thin type reads
badly ("Vehicles" as "VOHICIES", "Skills" as "SKINS") and their dotted lines fill the rows with junk, but their rows
are that list's entries, one for one and in order. So each row gets its known words and its printed page number,
placed where Tesseract found the row: a word it read right keeps its own box, the others are set along the row by
their length.
"""
import csv
import json
import os
import re
import statistics
import sys

from contents import CONTENTS_PICTURES, TOC, printed

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = sys.argv[1]
out = os.path.join(ROOT, "words")
os.makedirs(out, exist_ok=True)
HAS_TEXT = re.compile(r"[^\W_]")


def read(path):
    """The page's size and its lines of [word, x, y, w, h] in the picture's own pixels."""
    W = H = 0
    lines, key, marks = [], None, 0
    with open(path, encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            level = int(row["level"])
            if level == 1:
                W, H = int(row["width"]), int(row["height"])
            if level != 5:
                continue
            text = row["text"].strip()
            if not HAS_TEXT.search(text):
                marks += bool(text)
                continue
            k = (row["block_num"], row["par_num"], row["line_num"])
            if k != key:
                lines.append([])
                key = k
            lines[-1].append([text] + [int(row[c]) for c in ("left", "top", "width", "height")])
    return W, H, lines, marks


def without_specks(lines):
    heights = [w[4] for line in lines for w in line]
    if not heights:
        return lines, 0
    least = 0.3 * statistics.median(heights)
    kept = [[w for w in line if w[4] >= least] for line in lines]
    return [line for line in kept if line], len(heights) - sum(len(line) for line in kept)


def plain(word):
    return re.sub(r"[^\w]", "", word).lower()


def contents_page(W, lines, entries):
    """The rows of a contents page, top to bottom, rewritten as the entries they are."""
    # the rows start in the page's middle band; what Tesseract makes of the upright "TABLE OF CONTENTS" at the edge
    # starts outside it and is dropped
    rows = sorted((line for line in lines if 0.12 * W <= line[0][1] <= 0.6 * W), key=lambda line: line[0][2])
    assert len(rows) == len(entries), (len(rows), len(entries))
    # numbers end at one right edge down the page (a little further right towards its foot: the scan is not quite
    # square); a digit's width, since a number's box as read often takes in the dots before it
    digits = [w for row in rows for w in row if w[0].isdigit() and len(w[0]) > 1]
    edge = statistics.median(w[1] + w[3] for w in digits)
    digit = statistics.median(w[3] / len(w[0]) for w in digits)
    # a letter's width at each depth of the list (sections and chapters are set larger), from the rows whose first word
    # Tesseract read right
    right = [(e[0], row[0][3] / len(row[0][0])) for row, e in zip(rows, entries)
             if plain(row[0][0]) == plain(printed(*e)[0][0]) and len(row[0][0]) > 2]
    overall = statistics.median(v for _, v in right)
    letter = {d: statistics.median([v for dd, v in right if dd == d] or [overall]) for d in range(4)}
    done = []
    for row, entry in zip(rows, entries):
        words, number = printed(*entry)
        top, height, wide = row[0][2], row[0][4], letter[entry[0]]
        line, x, used = [], row[0][1], 0
        for word in words:
            # its own box if Tesseract read this word about where it should be and about as wide as it should be;
            # otherwise it is set down after the word before it, by its length
            found = next((i for i in range(used, len(row)) if plain(row[i][0]) == plain(word)
                          and x - 2 * wide <= row[i][1] <= x + 6 * wide
                          and 0.6 <= row[i][3] / (len(word) * wide) <= 1.6), None)
            if found is None:
                box = [round(x), top, round(len(word) * wide), height]
            else:
                box, used = row[found][1:], found + 1
            line.append([word] + box)
            x = box[0] + box[2] + 0.6 * wide
        if number:
            near = min(row, key=lambda w: abs(w[1] + w[3] - edge))
            end = near[1] + near[3] if abs(near[1] + near[3] - edge) <= 0.015 * W else edge
            width = len(number) * digit
            line.append([number, round(end - width), top, round(width), height])
        done.append(line)
    return done


pages = words = marks = specks = 0
entry = 0
for name in sorted(f for f in os.listdir(work) if f.endswith(".tsv")):
    W, H, lines, m = read(os.path.join(work, name))
    lines, s = without_specks(lines)
    marks += m
    specks += s
    if name[:-4] in CONTENTS_PICTURES:
        count = sum(1 for line in lines if 0.12 * W <= line[0][1] <= 0.6 * W)
        lines = contents_page(W, lines, TOC[entry:entry + count])
        entry += count
    lines = [[[w[0], round(w[1] * 10000 / W), round(w[2] * 10000 / H), round(w[3] * 10000 / W), round(w[4] * 10000 / H)]
              for w in line] for line in lines]
    with open(os.path.join(out, name[:-4] + ".json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"lines": lines}, f, ensure_ascii=False, separators=(",", ":"))
    pages += 1
    words += sum(len(line) for line in lines)
assert entry == len(TOC), f"the contents pages have {entry} rows, the list has {len(TOC)} entries"
print(f"words/: {pages} pages, {words} words ({marks} stray marks and {specks} specks left out; "
      f"the contents pages set from the list's {entry} entries)")
