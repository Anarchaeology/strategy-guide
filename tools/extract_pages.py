"""Copy every page's picture out of the original scan PDF, byte for byte, in page order.

    python -I tools/extract_pages.py "C:/.../Guide book.pdf" C:/some/work/originals

Writes page-001.jpg ... page-258.jpg (300 DPI colour JPEGs, as scanned). These are what tools/ocr.ps1 reads; they are
not kept in this folder. Standard library only. The scan PDF holds one JPEG per page and no object streams.
"""
import mmap
import os
import re
import sys

path, outdir = sys.argv[1], sys.argv[2]
with open(path, "rb") as f:
    data = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)

OBJ = re.compile(rb"(\d+)\s+(\d+)\s+obj\b")
objs = {}  # number -> (dictionary text, stream offset or None, stream length or None)
by_ref = {}  # stream object -> the object holding its length, where the dictionary says "/Length 12 0 R"
pos = 0
while True:
    m = OBJ.search(data, pos)
    if not m:
        break
    s = data.find(b"stream", m.end())
    e = data.find(b"endobj", m.end())
    if e < 0:
        break
    if 0 <= s < e:
        d = bytes(data[m.end():s])
        body = s + 6
        if data[body:body + 2] == b"\r\n":
            body += 2
        elif data[body:body + 1] in (b"\n", b"\r"):
            body += 1
        # A length is a number, or a pointer to an object holding the number ("/Length 123 0 R"). The (?!\d) keeps the
        # first pattern from reading a pointer's "123" as the number 12 by giving back a digit. A pointed-to length may
        # sit after the stream, so the stream is first taken up to "endstream" and its length set right after the pass.
        lm = re.search(rb"/Length\s+(\d+)(?!\d|\s+\d+\s+R)", d)
        ref = re.search(rb"/Length\s+(\d+)\s+\d+\s+R", d)
        length = int(lm.group(1)) if lm else data.find(b"endstream", body) - body
        if not lm and ref:
            by_ref[int(m.group(1))] = int(ref.group(1))
        objs[int(m.group(1))] = (d, body, length)
        pos = body + length
    else:
        objs[int(m.group(1))] = (bytes(data[m.end():e]), None, None)
        pos = e + 6

for num, holder in by_ref.items():
    held = re.fullmatch(rb"\s*(\d+)\s*", objs[holder][0]) if holder in objs else None
    if held:
        objs[num] = (objs[num][0], objs[num][1], int(held.group(1)))

REF = rb"\s+(\d+)\s+\d+\s+R"
root = int(re.findall(rb"/Root" + REF, data)[-1])
pages_root = int(re.search(rb"/Pages" + REF, objs[root][0]).group(1))


def resolve(d, key):
    """A dictionary entry's text: the object it points at, or the rest of d from the key on."""
    m = re.search(rb"/" + key + REF, d)
    if m:
        return objs[int(m.group(1))][0]
    m = re.search(rb"/" + key + rb"\s*<<", d)
    return d[m.start():] if m else None


order = []


def walk(num, inherited):
    d = objs[num][0]
    res = resolve(d, rb"Resources") or inherited
    if re.search(rb"/Type\s*/Pages\b", d):
        for k in re.findall(rb"(\d+)\s+\d+\s+R", re.search(rb"/Kids\s*\[([^\]]*)\]", d).group(1)):
            walk(int(k), res)
        return
    xo = resolve(res, rb"XObject")
    refs = [int(x) for x in re.findall(rb"/[^\s/<>\[\]]+" + REF, re.search(rb"<<(.*?)>>", xo, re.S).group(1))]
    imgs = [r for r in refs if re.search(rb"/Subtype\s*/Image", objs[r][0])]
    assert len(imgs) == 1, f"page object {num} has {len(imgs)} pictures"
    order.append(imgs[0])


walk(pages_root, None)
os.makedirs(outdir, exist_ok=True)
for n, img in enumerate(order, 1):
    _, off, ln = objs[img]
    blob = data[off:off + ln]
    assert blob[:2] == b"\xff\xd8", f"page {n} is not a JPEG"
    with open(os.path.join(outdir, f"page-{n:03d}.jpg"), "wb") as o:
        o.write(blob)
print(f"wrote {len(order)} pictures to {outdir}")
