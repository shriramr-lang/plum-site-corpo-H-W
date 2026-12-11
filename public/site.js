/*
 * Page behaviour: the section strip's scrollspy, "Search the guide", share,
 * the dock ("Summarise with AI", back to top) and the dataLayer events.
 * Every event carries `page` (the page's path under the mount, 'guide' for
 * the main guide) and `detail` (its one event-specific value), so GTM needs
 * only two Data Layer Variables: share_click, ai_summary_click, cta_click,
 * search_select.
 */
(function () {
  var dl = (window.dataLayer = window.dataLayer || []);
  var html = document.documentElement;
  var base = document.body.getAttribute('data-base') || '';
  var pagePath = location.pathname.replace(base, '').replace(/^\/|\/$/g, '') || 'guide';
  var push = function (event, detail, extra) {
    var o = { event: event, detail: detail, page: pagePath, page_path: location.pathname };
    for (var k in extra || {}) o[k] = extra[k];
    dl.push(o);
  };

  // ── Section strip scrollspy ──────────────────────────────────────────────
  // A fixed probe just under the docked bar and strip: the current section
  // is the last one whose top has passed it.
  var list = document.querySelector('.section-nav-list');
  if (list) {
    var links = Array.prototype.slice.call(list.querySelectorAll('a[href^="#"]'));
    var targets = links.map(function (a) { return document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); });
    // A Part's label sits above its heading: spy on the label so the strip
    // switches as the section starts.
    targets = targets.map(function (t) {
      if (!t) return t;
      var prev = t.previousElementSibling;
      return prev && prev.classList.contains('section-label') ? (prev.previousElementSibling && prev.previousElementSibling.classList.contains('rule-section') ? prev.previousElementSibling : prev) : t;
    });
    var active = null;
    var setActive = function (i) {
      if (i === active) return;
      active = i;
      links.forEach(function (a, j) {
        if (j === i) {
          a.setAttribute('aria-current', 'true');
          list.scrollTo({ left: a.offsetLeft - list.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
        } else a.removeAttribute('aria-current');
      });
    };
    var hold = 0;
    links.forEach(function (a, i) {
      a.addEventListener('click', function () { hold = Date.now() + 1000; setActive(i); });
    });
    var strip = list.closest('.section-nav') || list;
    var spy = function () {
      if (Date.now() < hold) return;
      var probe = strip.getBoundingClientRect().bottom + 48;
      var idx = -1;
      for (var i = 0; i < targets.length; i++) if (targets[i] && targets[i].getBoundingClientRect().top <= probe) idx = i;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && idx >= 0) idx = targets.length - 1;
      if (idx < 0) { active = null; links.forEach(function (a) { a.removeAttribute('aria-current'); }); return; }
      setActive(idx);
    };
    var queued = false;
    addEventListener('scroll', function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; spy(); }); }, { passive: true });
    addEventListener('resize', spy, { passive: true });
    spy();
  }

  // ── Search the guide ─────────────────────────────────────────────────────
  // The index (titles, paths, sections) loads the first time a box gets
  // focus. Matching is by words, in any order; titles that start with the
  // query come first.
  var index = null, loading = null;
  var load = function () {
    if (index || loading) return loading;
    loading = fetch(document.body.getAttribute('data-search')).then(function (r) { return r.json(); }).then(function (j) { index = j; return j; }).catch(function () { index = []; });
    return loading;
  };
  var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ''); };
  var escapeHtml = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-gsearch]'), function (box) {
    var input = box.querySelector('input'), out = box.querySelector('.gsearch-results');
    var sel = -1;
    var close = function () { out.hidden = true; input.setAttribute('aria-expanded', 'false'); sel = -1; };
    var show = function () {
      var q = norm(input.value.trim());
      if (q.length < 2 || !index) { close(); return; }
      var words = q.split(/\s+/);
      var hits = index.filter(function (x) { var t = norm(x.t + ' ' + x.p); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
      hits.sort(function (a, b) { return (norm(b.t).indexOf(q) === 0) - (norm(a.t).indexOf(q) === 0) || (a.s === 'outline') - (b.s === 'outline'); });
      hits = hits.slice(0, 8);
      out.innerHTML = hits.length ? hits.map(function (x, i) {
        var url = (base + '/' + x.u).replace(/\/#/, '#');
        return '<li role="option" id="' + input.id + '-o' + i + '"><a href="' + url + '"><span class="gsearch-t">' + escapeHtml(x.t) + '</span><span class="gsearch-p">' + escapeHtml(x.p) + (x.s === 'outline' ? '<span class="tag tag--outline">Outline</span>' : '') + '</span></a></li>';
      }).join('') : '<li class="gsearch-empty">No pages match “' + escapeHtml(input.value.trim()) + '”.</li>';
      out.hidden = false; input.setAttribute('aria-expanded', 'true'); sel = -1;
    };
    var mark = function () {
      Array.prototype.forEach.call(out.querySelectorAll('[role="option"]'), function (li, i) { li.setAttribute('aria-selected', String(i === sel)); });
      if (sel >= 0) input.setAttribute('aria-activedescendant', input.id + '-o' + sel); else input.removeAttribute('aria-activedescendant');
    };
    input.addEventListener('focus', function () { var p = load(); if (p) p.then(show); });
    input.addEventListener('input', function () { if (index) show(); else { var p = load(); if (p) p.then(show); } });
    input.addEventListener('keydown', function (e) {
      var opts = out.querySelectorAll('[role="option"]');
      if (e.key === 'ArrowDown' && opts.length) { e.preventDefault(); sel = (sel + 1) % opts.length; mark(); }
      else if (e.key === 'ArrowUp' && opts.length) { e.preventDefault(); sel = (sel - 1 + opts.length) % opts.length; mark(); }
      else if (e.key === 'Enter') { var a = opts[sel >= 0 ? sel : 0] && opts[sel >= 0 ? sel : 0].querySelector('a'); if (a) { e.preventDefault(); push('search_select', input.value.trim()); location.href = a.href; } }
      else if (e.key === 'Escape') { close(); }
    });
    out.addEventListener('click', function (e) { if (e.target.closest('a')) push('search_select', input.value.trim()); });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) close(); });
  });

  // ── Share ────────────────────────────────────────────────────────────────
  Array.prototype.forEach.call(document.querySelectorAll('.sharebar'), function (bar) {
    var url = bar.getAttribute('data-share-url') || location.href;
    var title = bar.getAttribute('data-share-title') || document.title;
    var toast = bar.querySelector('.share-toast');
    var say = function (m) { if (!toast) return; toast.textContent = m; toast.classList.add('show'); setTimeout(function () { toast.classList.remove('show'); }, 1800); };
    bar.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-share]');
      if (!el) return;
      var method = el.getAttribute('data-share');
      push('share_click', method, { share_method: method });
      if (method === 'copy') {
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { say('Link copied'); }, function () { say(url); });
        else say(url);
      } else if (method === 'native') {
        e.preventDefault();
        navigator.share({ title: title, url: url }).catch(function () {});
      }
    });
    var nat = bar.querySelector('[data-share="native"]');
    if (nat && navigator.share) nat.hidden = false;
  });

  // ── Summarise with AI: point the prompt at the page being read ───────────
  // The links name the production URL. Anywhere else (a preview, a staging
  // mount) that page may not exist yet, so swap in this host.
  if (location.hostname !== 'www.plumhq.com') {
    var prod = encodeURIComponent('https://www.plumhq.com');
    var here = encodeURIComponent(location.origin);
    Array.prototype.forEach.call(document.querySelectorAll('a[data-ai]'), function (a) { a.href = a.href.split(prod).join(here); });
  }

  // ── Summarise with AI, calls to action ───────────────────────────────────
  document.addEventListener('click', function (e) {
    var ai = e.target.closest && e.target.closest('[data-ai]');
    if (ai) push('ai_summary_click', ai.getAttribute('data-ai'), { ai_tool: ai.getAttribute('data-ai') });
    var cta = e.target.closest && e.target.closest('[data-cta]');
    if (cta) push('cta_click', cta.getAttribute('data-cta'), { cta_name: cta.getAttribute('data-cta') });
  });

  // ── Dock ─────────────────────────────────────────────────────────────────
  // Full strength over the hero; a quieter card once the page starts
  // (.is-past); steps aside over the call to action and the site footer.
  var dock = document.querySelector('[data-dock]');
  if (dock) {
    var mainEl = document.querySelector('main');
    var topBtn = dock.querySelector('[data-dock-top]');
    var past = null;
    var onDockScroll = function () {
      var now = mainEl ? mainEl.getBoundingClientRect().top < innerHeight * 0.5 : scrollY > innerHeight;
      if (now === past) return;
      past = now;
      dock.classList.toggle('is-past', past);
      if (topBtn) topBtn.setAttribute('aria-label', past ? 'Back to top' : 'Start reading');
    };
    var dq = false;
    addEventListener('scroll', function () { if (dq) return; dq = true; requestAnimationFrame(function () { dq = false; onDockScroll(); }); }, { passive: true });
    addEventListener('resize', onDockScroll, { passive: true });
    onDockScroll();
    if ('IntersectionObserver' in window) {
      var quiet = new Map();
      var qio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { quiet.set(e.target, e.isIntersecting); });
        dock.classList.toggle('is-quiet', Array.from(quiet.values()).some(Boolean));
      });
      [document.getElementById('talk'), document.querySelector('.footer-section')].forEach(function (el) { if (el) qio.observe(el); });
    }
    if (topBtn) topBtn.addEventListener('click', function () {
      var behavior = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      if (!past && mainEl) {
        var navH = parseFloat(getComputedStyle(html).getPropertyValue('--chrome-nav-h')) || 70;
        scrollTo({ top: mainEl.getBoundingClientRect().top + scrollY - navH, behavior: behavior });
        return;
      }
      scrollTo({ top: 0, behavior: behavior });
      var skip = document.querySelector('.skip-link');
      if (skip) skip.focus({ preventScroll: true });
    });
  }

  // Checklists (.chk) can be ticked off while reading; nothing is stored.
  document.querySelectorAll('.chk').forEach(function (li) {
    li.setAttribute('role', 'checkbox');
    li.setAttribute('aria-checked', 'false');
    li.tabIndex = 0;
    function toggle() {
      var on = li.classList.toggle('is-done');
      li.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    li.addEventListener('click', function (e) { if (!e.target.closest('a')) toggle(); });
    li.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  });
})();
