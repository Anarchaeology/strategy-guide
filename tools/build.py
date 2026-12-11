"""Write index.html: the contents list and one entry per page picture in pages/.

    python tools/build.py

The pictures are named by their place in the scan (001.jpg is the front cover). The book prints its own numbers: the six
pages after the cover are i to vi, and from there page N is picture N + 1, to 256; the last picture is the back cover.
Links use the printed numbers (#p29, #piv, #front-cover, #back-cover), so a page reference in the book is its address.
"""
import hashlib
import html
import json
import os
import struct

from contents import TOC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROMAN = ["i", "ii", "iii", "iv", "v", "vi"]


def stamped(name):
    """A file's address with a mark of its contents (guide.js?v=1a2b3c4d), so a changed file is fetched afresh.

    Browsers and the host keep each file for some minutes; without the mark, a new page could come with the old
    stylesheet or script.
    """
    with open(os.path.join(ROOT, name), "rb") as f:
        return f"{name}?v={hashlib.sha256(f.read()).hexdigest()[:8]}"


def jpeg_size(path):
    with open(path, "rb") as f:
        b = f.read(65536)
    i = 2
    while i < len(b):
        marker = b[i + 1]
        (seg,) = struct.unpack(">H", b[i + 2:i + 4])
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            h, w = struct.unpack(">HH", b[i + 5:i + 9])
            return w, h
        i += 2 + seg
    raise ValueError(path)


def label(n, count):
    """What the book calls picture n (1-based)."""
    if n == 1:
        return "front cover"
    if n == count:
        return "back cover"
    return ROMAN[n - 2] if n <= 7 else str(n - 1)


def anchor(lab):
    return lab.replace(" ", "-") if "cover" in lab else "p" + lab


files = sorted(f for f in os.listdir(os.path.join(ROOT, "pages")) if f.endswith(".jpg"))
count = len(files)
labels = [label(n, count) for n in range(1, count + 1)]
last_numbered = labels[-2]

pages = []
for n, (f, lab) in enumerate(zip(files, labels), 1):
    w, h = jpeg_size(os.path.join(ROOT, "pages", f))
    alt = lab.capitalize() if "cover" in lab else f"Page {lab}"
    lazy = "" if n <= 2 else ' loading="lazy"'
    pages.append(f'    <figure class="page" id="{anchor(lab)}" data-label="{lab}"><img src="pages/{f}" width="{w}" '
                 f'height="{h}"{lazy} decoding="async" alt="{alt}"></figure>')

toc = []
for depth, title, page in TOC:
    lab = str(page)
    assert lab in labels, (title, page)
    toc.append(f'      <li class="l{depth}"><a href="#{anchor(lab)}"><span>{html.escape(title)}</span>'
               f'<span class="n">{lab}</span></a></li>')

# search.json: every page's words as read by OCR (words/NNN.json, from tools/ocr.ps1 and tools/words.py), a list of
# lines per page picture, in the same order as the word boxes, so the reader can find a word here and draw its box.
book = []
for f in files:
    with open(os.path.join(ROOT, "words", f[:-4] + ".json"), encoding="utf-8") as src:
        book.append([" ".join(w[0] for w in line) for line in json.load(src)["lines"]])
with open(os.path.join(ROOT, "search.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump({"pages": book}, f, ensure_ascii=False, separators=(",", ":"))
word_count = sum(len(line.split(" ")) for lines in book for line in lines)

LEDE = "Sybex's official strategy guide from 2001, written by Chris W. McCubbin."

page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Strategy Guide - Anarchaeology</title>
<meta name="description" content="{LEDE}">
<link rel="icon" type="image/png" href="https://anarchaeology.github.io/favicon.png">
<link rel="apple-touch-icon" href="https://anarchaeology.github.io/logo.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Anarchaeology">
<meta property="og:title" content="Strategy Guide">
<meta property="og:description" content="{LEDE}">
<meta property="og:image" content="https://anarchaeology.github.io/logo.png">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#c46a2c">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;600&display=swap">
<link rel="stylesheet" href="{stamped('guide.css')}">
<link rel="alternate" type="text/plain" href="llms.txt" title="For AI agents: how to read and cite the book">
</head>
<body>
<script>document.body.dataset.toc = matchMedia('(min-width: 900px)').matches ? 'open' : 'closed';</script>
<header class="top">
  <div class="wrap masthead">
    <a class="mark" href="/" aria-label="Anarchaeology, the front page"><img src="/logo.png" alt="" width="64" height="64"></a>
    <h1><span class="trail"><a href="/">Anarchaeology</a> <span class="sep">/</span></span> Strategy Guide</h1>
    <p class="lede">{LEDE}</p>
  </div>
</header>

<div class="bar">
  <div class="wrap">
    <a class="home" href="/" aria-label="Anarchaeology, the front page" title="Anarchaeology, the front page"><img src="/logo.png" alt="" width="30" height="30"></a>
    <button class="btn icon" id="toc-btn" type="button" aria-controls="toc" aria-expanded="true" aria-label="Hide sidebar" title="Hide sidebar">
      <svg class="i-side" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="2.25" y="3.25" width="15.5" height="13.5" rx="2.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7.75 3.25v13.5" stroke="currentColor" stroke-width="1.5"/><rect class="pane" x="3.9" y="4.9" width="2.6" height="10.2" rx="0.9" fill="currentColor"/></svg>
      <svg class="i-list" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 5.5h1.2M7.2 5.5H17M3 10h1.2M7.2 10H17M3 14.5h1.2M7.2 14.5H17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
    <button class="btn icon" id="search-btn" type="button" aria-controls="toc" aria-label="Search the book" title="Search the book">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12.5 12.5 17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
    <label class="goto"><span class="word">Page</span>
      <input id="goto" type="text" value="" autocomplete="off" spellcheck="false" aria-label="Page">
      <span class="of">of {last_numbered}</span></label>
    <button class="btn" id="prev" type="button" aria-label="Previous page">&lsaquo;</button>
    <button class="btn" id="next" type="button" aria-label="Next page">&rsaquo;</button>
  </div>
</div>

<div class="wrap reader">
  <nav class="toc" id="toc" aria-label="Contents and search">
    <div class="find">
      <div class="field">
        <input id="search" type="search" placeholder="Search the book" autocomplete="off" spellcheck="false" aria-label="Search the book">
        <button id="clear" type="button" aria-label="Clear the search" title="Clear the search" hidden>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        </button>
      </div>
      <p id="found" class="found" aria-live="polite" hidden></p>
    </div>
    <ol id="results" class="results" hidden></ol>
    <ol id="contents">
{chr(10).join(toc)}
    </ol>
  </nav>
  <main class="pages">
{chr(10).join(pages)}
  </main>
</div>

<footer class="wrap foot">
  <p>Thanks go to Spinnerite for providing scans of the Sybex strategy guide.</p>
  <p>Anarchy Online: Sybex Official Strategies &amp; Secrets by Chris W. McCubbin, Sybex, 2001. The book is out of print and belongs to its publisher and Funcom, who can ask for its removal on <a href="https://github.com/Anarchaeology/strategy-guide">GitHub<span aria-hidden="true">&nbsp;↗</span></a>.</p>
</footer>

<script src="{stamped('guide.js')}" defer></script>
</body>
</html>
"""

with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8", newline="\n") as f:
    f.write(page)
print(f"index.html: {count} pages (front cover, i to vi, 7 to {last_numbered}, back cover), {len(TOC)} contents lines")
print(f"search.json: {word_count} words, {os.path.getsize(os.path.join(ROOT, 'search.json')) / 1024:.0f} KB")
