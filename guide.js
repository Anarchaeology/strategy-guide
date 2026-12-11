// The reader. The page itself is plain pictures and links and works without this; this keeps the bar's page box, the
// address (#p29) and the marked line of the contents in step with the page on screen, moves from page to page, and
// searches the book's text (read from the scan by OCR), marking the words it finds on the pages.
(() => {
  const pages = [...document.querySelectorAll('.page')];
  const bar = document.querySelector('.bar'), box = document.getElementById('goto'), masthead = document.querySelector('.top');
  const toc = document.getElementById('toc'), tocBtn = document.getElementById('toc-btn');
  const contents = document.getElementById('contents'), results = document.getElementById('results');
  const sbox = document.getElementById('search'), found = document.getElementById('found'), clear = document.getElementById('clear');
  const prev = document.getElementById('prev'), next = document.getElementById('next');
  const links = [...contents.querySelectorAll('a')].map(a => ({ a, i: pages.findIndex(p => '#' + p.id === a.getAttribute('href')) }));
  const wide = matchMedia('(min-width: 900px)');
  let current = -1, place = null, held = null, find = () => {};
  // after the layout has changed under the reader (the window resized, the sidebar shown or hidden), bring back the
  // page that was on screen, at the same point down it
  const keepPlace = () => {
    const was = held;
    if (place) { const r = pages[place.i].getBoundingClientRect(); scrollBy(0, r.top - (innerHeight * 0.3 - place.part * r.height)); }
    if (was) held = { i: was.i, y: scrollY };   // a page gone to by name stays the page shown: the window moved, the reader didn't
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

  // going to a page by name (the arrows, the page box, a link, a search step) makes it the page shown for as long as
  // the window stays where that put it. Without this the last pages could not be reached in a tall window: the book
  // can scroll no further, the rule below calls the page at its end the back cover, and Previous went nowhere.
  const hold = i => { pages[i].scrollIntoView(); held = { i, y: scrollY }; find(); };
  const go = i => { if (i >= 0 && i < pages.length) hold(i); };
  const fromHash = hash => pages.findIndex(p => '#' + p.id === hash);
  addEventListener('hashchange', e => { const i = fromHash(new URL(e.newURL).hash); if (i >= 0) hold(i); });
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

  // the address names the page on screen and the search, so a copied link opens the same way; the front cover is just
  // the section's address. Written a quarter of a second after things settle, not on every page scrolled past: Safari
  // refuses more than 100 of these in 30 seconds, and its refusal must not stop anything else
  let addressing = 0;
  const setAddress = () => {
    clearTimeout(addressing);
    addressing = setTimeout(() => {
      // only the search and the page are set; anything else an incoming link carried after "?" stays as it came
      const q = sbox.value.trim(), url = new URL(location.href);
      if (fold(q).length > 1) url.searchParams.set('q', q); else url.searchParams.delete('q');
      url.hash = current > 0 ? pages[current].id : '';
      try { history.replaceState(null, '', url.pathname + url.search + url.hash); } catch (e) { /* the next change tries again */ }
    }, 250);
  };

  // ---- search ----
  // search.json holds each page's words line by line; words/NNN.json holds the same words with their boxes, in the
  // same order. A page's text here is its words joined by spaces; starts[k] is where word k begins in it, which is how
  // a place found in the text leads back to the words, and so to the boxes to draw.
  // Hyphens between letters are left out of the text and of what is searched for, so "meta-physicist" finds the word
  // however it is printed: whole, or broken over a line end ("Meta-" "Physicist"), where nothing tells a real hyphen
  // from one the typesetter added ("apti-" "tudes"). Between digits they stay ("1-20"). A long dash is a break between
  // words, so it counts as a space: "Newland—West" is found as "newland west", "each breed—its pros" as "breed its".
  const fold = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' ').replace(/(\p{L})-(?=\p{L})/gu, '$1').replace(/ +/g, ' ').trim();
  let book = null, loading = null, query = '', hits = new Map();   // hits: page -> [[from, to], ...] in its text
  const boxes = new Map();                                         // page -> its words' boxes, once asked for
  const getJson = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); });
  const wordAt = (starts, at) => { let k = starts.length - 1; while (k > 0 && starts[k] > at) k--; return k; };
  // a download that fails is forgotten, so the next keystroke tries again
  const load = () => loading || (loading = getJson('search.json').then(data => {
    book = data.pages.map(lines => {
      // text is what is searched; shown is the same words as printed, for the results list (from[k] to to[k] is word k)
      let text = '', shown = '';
      const starts = [], from = [], to = [];
      lines.forEach((line, li) => {
        const words = line.split(' ');
        words.forEach((w, wi) => {
          const broken = wi === words.length - 1 && li < lines.length - 1 && w.length > 1 && w.endsWith('-');
          starts.push(text.length);
          text += fold(broken ? w.slice(0, -1) : w) + (broken ? '' : ' ');
          // shown keeps a line-end hyphen before a capital or a digit ("Meta-Physicist") and drops it before a small
          // letter ("aptitudes"): a guess, and only for how the result reads
          from.push(shown.length);
          shown += broken && /^\p{Ll}/u.test(lines[li + 1]) ? w.slice(0, -1) : w;
          to.push(shown.length);
          if (!broken) shown += ' ';
        });
      });
      return { text, shown, starts, from, to };
    });
  }).catch(e => { loading = null; throw e; }));

  const clearHits = () => document.querySelectorAll('.hits').forEach(h => h.remove());
  // draw the found words on a page, once, when it is on screen or next to it
  const paint = async i => {
    if (i < 0 || i >= pages.length || !hits.has(i) || pages[i].querySelector('.hits')) return;
    const layer = document.createElement('div'), q = query;
    layer.className = 'hits';
    pages[i].append(layer);
    if (!boxes.has(i)) boxes.set(i, getJson(`words/${String(i + 1).padStart(3, '0')}.json`).then(d => d.lines.flat()));
    let words;
    try { words = await boxes.get(i); } catch (e) { boxes.delete(i); layer.remove(); return; }   // tried again next time the page comes near
    if (q !== query) return;   // the search changed while the boxes were on their way
    const starts = book[i].starts;
    for (const [from, to] of hits.get(i)) {
      // the word the match begins in, then every word it runs into
      for (let k = wordAt(starts, from); k < starts.length && starts[k] < to; k++) {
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
    // (a hyphen just typed after a letter, "meta-", waits for the letter that follows it)
    const q = fold(sbox.value.trim()).replace(/\s+/g, ' ').replace(/(\p{L})-$/u, '$1');
    setAddress();   // also when the search comes to the same thing ("metaphysicist" after "meta-physicist"): the address shows what is typed
    if (q === query) return;
    query = q;
    hits = new Map();
    clearHits();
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
      // the first place found, as the whole words it touches, with the words around them, cut at word ends
      const k = wordAt(p.starts, list[0][0]);
      let last = k;
      while (last + 1 < p.starts.length && p.starts[last + 1] < list[0][1]) last++;
      const from = p.from[k], to = p.to[last], s = p.shown;
      let a = Math.max(0, from - 40), b = Math.min(s.length, to + 70);
      if (a > 0) a = Math.min(from, s.indexOf(' ', a) + 1);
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
  // the search is made from the box as it stands. If the book's text can't be had, the address still follows the box,
  // so a search cleared then is gone from the address too and a reload doesn't bring it back
  const seek = () => load().then(search, setAddress);
  // the cross is there while the box holds something. (A page kept from before the cross has none: browsers and the
  // host keep the page and this script apart, each for a few minutes, so a new script can meet an old page.)
  const cross = () => { if (clear) clear.hidden = !sbox.value; };
  sbox.addEventListener('focus', () => load().catch(() => {}));
  sbox.addEventListener('input', () => {
    cross();
    clearTimeout(typing);
    typing = setTimeout(seek, 120);
  });
  // the cross empties the box at once and leaves the cursor in it, ready for the next search
  clear?.addEventListener('click', () => {
    sbox.value = '';
    cross();
    clearTimeout(typing);
    seek();
    sbox.focus();
  });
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
    setAddress();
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

  // an address that carries a search (?q=agility) opens with it made; its words go into the box now, before anything
  // writes the address again
  const asked = new URLSearchParams(location.search).get('q');
  if (asked) { sbox.value = asked; cross(); }
  // opening or closing the contents above moved the pages, so go to the address's page again before watching. (The
  // fragment is compared as it stands: page ids need no decoding, and decoding a broken one, "#p2%", throws.)
  const first = fromHash(location.hash);
  if (first >= 0) { pages[first].scrollIntoView(); held = { i: first, y: scrollY }; }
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
    if (held) { if (Math.abs(scrollY - held.y) < 2) lo = held.i; else held = null; }   // see hold()
    // with the masthead out of sight, the bar shows the logo that leads to the front page
    document.body.toggleAttribute('data-away', masthead.getBoundingClientRect().bottom <= 1);
    show(lo);
  };
  addEventListener('scroll', find, { passive: true });
  // a window made wider or narrower changes every page's height, so the same scroll position is another page: put
  // the page that was at the line back there. (Only for a change of width: on a phone the height changes whenever
  // the browser's own bars slide in and out, and the page must not jump for that.)
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; keepPlace(); } else find(); });
  find();

  if (asked) seek();
})();
