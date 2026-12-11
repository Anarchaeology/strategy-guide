# Strategy Guide

The Strategy Guide section of [Anarchaeology](https://anarchaeology.github.io/): Sybex's official Anarchy Online
strategy guide from 2001 (Chris W. McCubbin, ISBN 0-7821-2993-5), read as page pictures and searched.

- `index.html` and `search.json` are written by `python tools/build.py` from the pictures in `pages/`, the words in
  `words/` and the contents list in `tools/contents.py`. Don't edit them by hand.
- `guide.css` and `guide.js` are the look and the reader (page box, previous and next, the address following the page
  on screen, search).
- `pages/001.jpg` to `258.jpg` are the scan in order, at 200 DPI: greyscale, the two covers in colour.
- `words/001.json` to `258.json` are each page's words as OCR read them, with every word's place on the page.

There is no PDF here (owner, 11 Dec 2026): the book is read on the page. The original scan is not kept here either.

## Page addresses

Links use the numbers the book prints: `#p29` is the page numbered 29 (picture 030), `#piv` is page iv, and the covers
are `#front-cover` and `#back-cover`. Any reference to a page of the book is its address. `?q=agility#p29` opens page
29 with a search for "agility" made and the word marked on the page.

## Search

The text comes from OCR, so it has mistakes: prose reads almost perfectly; in tables some names on shaded rows are
garbled and a decimal point is sometimes lost ("2.1 s" read as "21s"); words that are part of a picture (map labels)
are mostly not read. A search finds a word or a phrase as typed, ignoring capitals, on every page, and the reader
draws a box over each word found. Nothing is laid over the pages otherwise, and the text can't be selected.

Two things are tidied when the word files are made (`tools/words.py`). Specks far shorter than a page's words are left
out: mostly rows of dots, which OCR reads as words like "cece". And the book's own contents pages (iii to v), which read
badly, are set right from the contents list typed by hand in `tools/contents.py`: each row gets its known words and its
printed page number, placed where OCR found the row.

## Making it again from the original scan

The original is a 300 DPI scan, about 425 MB, one JPEG per page.

    python -I tools/extract_pages.py "C:/.../Guide book.pdf" C:/work/originals
    powershell -File tools\pages.ps1 -Originals C:\work\originals
    powershell -File tools\ocr.ps1 -Originals C:\work\originals -Work C:\work\ocr
    python tools/words.py C:/work/ocr
    python tools/build.py

`tools/pages.ps1` makes the pictures in `pages/`. `tools/ocr.ps1` reads the text from the originals, never from the
smaller pictures; it needs Tesseract 5 (`winget install UB-Mannheim.TesseractOCR`) and says at its top how it cleans
each page first and why. Both need Windows. A word's place is kept as a fraction of the page, so the words fit the
pictures at any size.

## The book

The book is out of print. It belongs to its publisher (Sybex, now part of Wiley) and to Funcom. To ask for its removal,
open an issue on this repository.
