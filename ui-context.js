// A small right-click menu used by the Media tab (and ready for other lists).
(() => {
  const CP = window.CP, el = CP.el; let cur = null, off = [];
  function close() { if (cur) { cur.remove(); cur = null; } off.forEach((f) => f()); off = []; }
  CP.closeContextMenu = close;
  CP.contextMenu = (x, y, items) => {
    close(); const m = el('div', 'menu ctx'); m.setAttribute('role', 'menu'); document.body.append(m); cur = m;
    function show(list, title) {
      m.textContent = '';
      if (title) { const b = el('button', '', '\u2039 ' + title); b.onclick = () => show(items); m.append(b, el('hr')); }
      list.forEach((it) => {
        if (it.sep) { m.append(el('hr')); return; }
        const b = el('button', it.checked ? 'on' : '', (it.checked ? '\u2713 ' : '') + it.label + (it.items ? '   \u203a' : '')); b.disabled = !!it.disabled; b.setAttribute('role', 'menuitem');
        b.onclick = () => { if (it.items) { show(it.items, it.label); return; } close(); if (it.onClick) it.onClick(); }; m.append(b);
      });
      m.style.left = Math.max(4, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
    }
    show(items);
    const down = (e) => { if (!m.contains(e.target)) close(); }, key = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('mousedown', down, true); addEventListener('keydown', key, true); addEventListener('blur', close); addEventListener('wheel', close, { passive: true });
    off = [() => removeEventListener('mousedown', down, true), () => removeEventListener('keydown', key, true), () => removeEventListener('blur', close), () => removeEventListener('wheel', close)];
  };
})();
