{
  const root = document.body.dataset.root || '';
  const q = document.getElementById('q'), res = document.getElementById('res');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const run = () => {
    const v = q.value.trim().toLowerCase();
    if (!v || !window.SEARCH) { res.classList.remove('on'); res.innerHTML = ''; return; }
    const words = v.split(/\s+/);
    const hits = window.SEARCH.filter(x => words.every(w => x.t.toLowerCase().includes(w))).slice(0, 12);
    res.innerHTML = hits.length ? hits.map(x => `<a href="${esc(root + x.u)}">${esc(x.t)}<small>${esc(x.p)}</small></a>`).join('') : '<a>No pages match yet</a>';
    res.classList.add('on');
  };
  if (q) {
    q.addEventListener('input', run);
    q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; run(); } if (e.key === 'Enter') { const a = res.querySelector('a[href]'); if (a) location.href = a.href; } });
    document.addEventListener('click', e => { if (!e.target.closest('.search')) res.classList.remove('on'); });
  }
  const label = () => {
    for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
      let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      const head = c.closest('table').querySelector('thead tr');
      c.dataset.l = head ? (head.cells[i]?.textContent || '') : '';
    }
  };
  label();
  // tables without a header row (brief tables) keep their th labels
}
