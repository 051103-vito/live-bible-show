// Moves the glass glider under the active tab of the top navigation and of the Studio/Direct switch.
(() => {
  function glide(box) {
    let g = box.querySelector('.glider'); if (!g) { g = document.createElement('i'); g.className = 'glider'; box.prepend(g); }
    const on = box.querySelector('button.on'); if (!on) { g.style.width = '0'; return; }
    g.style.width = on.offsetWidth + 'px'; g.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  }
  ['nav', 'modeSeg'].forEach((id) => {
    const box = document.getElementById(id); if (!box) return; const run = () => glide(box);
    if (window.MutationObserver) new MutationObserver(run).observe(box, { attributes: true, subtree: true, attributeFilter: ['class'] });
    if (window.ResizeObserver) new ResizeObserver(run).observe(box);
    addEventListener('resize', run); run();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));      // no sliding on the first draw
})();
