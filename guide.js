// The reader. The page itself is plain pictures and links and works without this; this keeps the bar's page box, the
// address (#p29) and the marked line of the contents in step with the page on screen, moves from page to page, and
// searches the book's text (read from the scan by OCR), marking the words it finds on the pages.
(() => {
  const pages = [...document.querySelectorAll('.page')];
  const bar = document.querySelector('.bar'), box = document.getElementById('goto');
  const toc = document.getElementById('toc'), tocBtn = document.getElementById('toc-btn');
  const contents = document.getElementById('contents'), results = document.getElementById('results');
  const sbox = document.getElementById('search'), found = document.getElementById('found');
  const prev = document.getElementById('prev'), next = document.getElementById('next');
  const links = [...contents.querySelectorAll('a')].map(a => ({ a, i: pages.findIndex(p => '#' + p.id === a.getAttribute('href')) }));
  const wide = matchMedia('(min-width: 900px)');
  let current = -1, place = null, find = () => {};
  // after the layout has changed under the reader (the window resized, the sidebar shown or hidden), bring back the
  // page that was on screen, at the same point down it
  const keepPlace = () => {
    if (place) { const r = pages[place.i].getBoundingClientRect(); scrollBy(0, r.top - (innerHeight * 0.3 - place.part * r.height)); }
    find();
  };

  // the bar can be one or two lines tall; the pages and the contents start below it
  const setBar = () => document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 'px');
  new ResizeObserver(setBar).observe(bar);
  setBar();

  // the contents: open beside the pages on a wide screen, a drop-down that closes once it has been used on a narrow one.
  // As a drop-down it hangs from the bar's bottom edge, wherever the bar is: under the masthead at the top of the
  // page, at the top of the window after that
  const placeToc = () => {
    const drop = !wide.matches && document.body.dataset.toc === 'open', under = bar.getBoundingClientRect().bottom;
    toc.style.top = drop ? under + 'px' : '';
    toc.style.maxHeight = drop ? Math.max(160, Math.min(innerHeight * 0.7, innerHeight - under - 24)) + 'px' : '';
  };
  // the button says what a press will do: on a wide screen the panel is a sidebar, on a narrow one a list that drops down
  const nameToc = () => {
    const open = document.body.dataset.toc === 'open';
    tocBtn.title = wide.matches ? (open ? 'Hide sidebar' : 'Show sidebar') : (open ? 'Close contents' : 'Contents');
    tocBtn.setAttribute('aria-label', tocBtn.title);
  };
  const setToc = open => { document.body.dataset.toc = open ? 'open' : 'closed'; tocBtn.setAttribute('aria-expanded', String(open)); nameToc(); placeToc(); };
  setToc(document.body.dataset.toc ? document.body.dataset.toc === 'open' : wide.matches);
  // each layout starts its own way, also when a window is resized from one into the other: the wide one with the
  // sidebar shown, the narrow one with the drop-down closed. An open sidebar turning into a drop-down over the page
  // was confusing (owner, 11 Dec 2026)
  wide.addEventListener('change', () => { setToc(wide.matches); keepPlace(); });
  addEventListener('scroll', placeToc, { passive: true });
  addEventListener('resize', placeToc);
  tocBtn.addEventListener('click', () => { setToc(document.body.dataset.toc !== 'open'); keepPlace(); });
  toc.addEventListener('click', e => { if (e.target.closest('a') && !wide.matches) setToc(false); });

  const go = i => { if (i >= 0 && i < pages.length) pages[i].scrollIntoView(); };
  prev.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));

  // the page box shows the number the book prints on the page, and nothing on the two covers, which have none. It
  // takes the same: 29, iv; the covers can still be asked for by name ("front cover", "back cover", front, back, cover)
  const numberOf = i => pages[i].dataset.label.includes('cover') ? '' : pages[i].dataset.label;
  const byLabel = new Map(pages.map((p, i) => [p.dataset.label, i]));
  byLabel.set('front', 0).set('cover', 0).set('back', pages.length - 1);
  box.addEventListener('change', () => {
    const i = byLabel.get(box.value.trim().toLowerCase().replace(/^p(age)?\.?\s*/, ''));
    if (i === undefined) box.value = numberOf(Math.max(current, 0)); else { go(i); box.value = numberOf(i); box.blur(); }
  });
  box.addEventListener('focus', () => box.select());

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'Escape' && !wide.matches && document.body.dataset.toc === 'open') { setToc(false); tocBtn.focus(); return; }
    if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowLeft') { go(current - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(current + 1); e.preventDefault(); }
  });

  // ---- search ----
  // search.json holds each page's words line by line; words/NNN.json holds the same words with their boxes, in the
  // same order. A page's text here is its words joined by spaces, a word broken over a line end ("apti-" "tudes")
  // made whole, so a search finds it; starts[k] is where word k begins in that text, which is how a place found in
  // the text leads back to the boxes to draw.
  const fold = s => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');
  let book = null, loading = null, query = '', hits = new Map();   // hits: page -> [[from, to], ...] in its text
  const boxes = new Map();                                         // page -> its words' boxes, once asked for
  const load = () => loading || (loading = fetch('search.json').then(r => r.json()).then(data => {
    book = data.pages.map(lines => {
      let text = '', shown = '';
      const starts = [];
      lines.forEach((line, li) => {
        const words = line.split(' ');
        words.forEach((w, wi) => {
          const broken = wi === words.length - 1 && li < lines.length - 1 && w.length > 1 && w.endsWith('-');
          if (broken) w = w.slice(0, -1);
          let f = fold(w);
          if (f.length !== w.length) w = f;   // keep the two texts the same length, so a place in one is a place in the other
          starts.push(text.length);
          text += f + (broken ? '' : ' ');
          shown += w + (broken ? '' : ' ');
        });
      });
      return { text, shown, starts };
    });
  }));

  const clearHits = () => document.querySelectorAll('.hits').forEach(h => h.remove());
  // draw the found words on a page, once, when it is on screen or next to it
  const paint = async i => {
    if (i < 0 || i >= pages.length || !hits.has(i) || pages[i].querySelector('.hits')) return;
    const layer = document.createElement('div'), q = query;
    layer.className = 'hits';
    pages[i].append(layer);
    if (!boxes.has(i)) boxes.set(i, fetch(`words/${String(i + 1).padStart(3, '0')}.json`).then(r => r.json()).then(d => d.lines.flat()));
    const words = await boxes.get(i);
    if (q !== query) return;   // the search changed while the boxes were on their way
    const starts = book[i].starts;
    for (const [from, to] of hits.get(i)) {
      let k = starts.length - 1;
      while (k > 0 && starts[k] > from) k--;   // the word the match begins in, then every word it runs into
      for (; k < starts.length && starts[k] < to; k++) {
        const [, x, y, w, h] = words[k], hit = document.createElement('div');
        hit.className = 'hit';
        hit.style.cssText = `left:${x / 100 - 0.2}%;top:${y / 100 - 0.15}%;width:${w / 100 + 0.4}%;height:${h / 100 + 0.3}%`;
        layer.append(hit);
      }
    }
  };
  const paintNear = i => { paint(i - 1); paint(i); paint(i + 1); };

  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : word.endsWith('ch') ? 'es' : 's');
  const search = () => {
    const q = fold(sbox.value.trim()).replace(/\s+/g, ' ');
    if (q === query) return;
    query = q;
    hits = new Map();
    clearHits();
    // the address carries the search as well as the page, so a link can show a word found on a page
    history.replaceState(null, '', location.pathname + (q.length > 1 ? '?q=' + encodeURIComponent(sbox.value.trim()) : '') + location.hash);
    const on = q.length > 1;
    results.hidden = found.hidden = !on;
    contents.hidden = on;
    results.replaceChildren();
    if (!on) return;
    let total = 0;
    book.forEach((p, i) => {
      const list = [];
      for (let at = p.text.indexOf(q); at >= 0; at = p.text.indexOf(q, at + q.length)) list.push([at, at + q.length]);
      if (!list.length) return;
      hits.set(i, list);
      total += list.length;
      // the words around the first place found, cut at word ends
      const [from, to] = list[0], s = p.shown;
      let a = Math.max(0, from - 40), b = Math.min(s.length, to + 70);
      if (a > 0) a = s.indexOf(' ', a) + 1;
      if (b < s.length) b = Math.max(to, s.lastIndexOf(' ', b));
      const li = document.createElement('li'), link = document.createElement('a'), n = document.createElement('span');
      const snip = document.createElement('span'), mark = document.createElement('mark');
      link.href = '#' + pages[i].id;
      n.className = 'n';
      n.textContent = pages[i].dataset.label.replace(' cover', '');
      snip.className = 'snip';
      mark.textContent = s.slice(from, to);
      snip.append((a > 0 ? '…' : '') + s.slice(a, from), mark, s.slice(to, b).trimEnd() + (b < s.length ? '…' : ''));
      link.append(n, snip);
      if (list.length > 1) { const more = document.createElement('span'); more.className = 'more'; more.textContent = `+${list.length - 1} more on this page`; link.append(more); }
      li.append(link);
      results.append(li);
    });
    found.textContent = total ? `${plural(total, 'match')} on ${plural(hits.size, 'page')}` : 'No matches';
    toc.scrollTop = 0;
    markResult();
    paintNear(current);
  };
  const markResult = () => {
    if (results.hidden) return;
    for (const a of results.querySelectorAll('a')) a.toggleAttribute('aria-current', current >= 0 && a.getAttribute('href') === '#' + pages[current].id);
  };
  let typing = 0;
  sbox.addEventListener('focus', load, { once: true });
  sbox.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => load().then(search), 120); });
  // Enter goes to the next page the search was found on, Shift+Enter to the one before, round and round
  sbox.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !hits.size) return;
    const order = [...hits.keys()];
    const to = e.shiftKey ? order.filter(i => i < current).pop() ?? order[order.length - 1] : order.find(i => i > current) ?? order[0];
    go(to);
    if (!wide.matches) { setToc(false); sbox.blur(); }
  });
  document.getElementById('search-btn').addEventListener('click', () => { setToc(true); sbox.focus(); sbox.select(); });

  const show = i => {
    if (i === current) return;
    current = i;
    if (document.activeElement !== box) box.value = numberOf(i);
    prev.disabled = i === 0; next.disabled = i === pages.length - 1;
    // the address names the page on screen, so a copied link opens there; the front cover is just the section's address
    history.replaceState(null, '', i === 0 ? location.pathname + location.search : '#' + pages[i].id);
    // the contents mark the last heading at or before this page
    let at = null;
    for (const l of links) { if (l.i >= 0 && l.i <= i) at = l; l.a.removeAttribute('aria-current'); }
    if (at) {
      at.a.setAttribute('aria-current', 'true');
      if (!contents.hidden && document.body.dataset.toc === 'open') {
        const top = at.a.offsetTop, bottom = top + at.a.offsetHeight;
        if (top < toc.scrollTop + 48 || bottom > toc.scrollTop + toc.clientHeight) toc.scrollTop = top - toc.clientHeight / 3;
      }
    }
    markResult();
    paintNear(i);
  };

  // opening or closing the contents above moved the pages, so go to the address's page again before watching
  if (location.hash.length > 1) { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) el.scrollIntoView(); }
  // the page on screen is the last one whose top is above a line 30% of the way down the window: the front cover until
  // the next page gets there, and the back cover once the book is scrolled to its end (on a phone it never reaches the line)
  // (run straight from the scroll event, which browsers already send once a frame: a few position reads each time)
  find = () => {
    const line = innerHeight * 0.3;
    let lo = 0, hi = pages.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pages[mid].getBoundingClientRect().top <= line) lo = mid; else hi = mid - 1; }
    const r = pages[lo].getBoundingClientRect();
    place = { i: lo, part: (line - r.top) / r.height };   // which page is at the line, and how far down it
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) lo = pages.length - 1;
    show(lo);
  };
  addEventListener('scroll', find, { passive: true });
  // a window made wider or narrower changes every page's height, so the same scroll position is another page: put
  // the page that was at the line back there. (Only for a change of width: on a phone the height changes whenever
  // the browser's own bars slide in and out, and the page must not jump for that.)
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; keepPlace(); } else find(); });
  find();

  // an address that carries a search (?q=agility) opens with it made
  const asked = new URLSearchParams(location.search).get('q');
  if (asked) { sbox.value = asked; load().then(search); }
})();
