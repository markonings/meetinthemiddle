// Uitleg bij grafieken: ieder element met data-tip krijgt een tekstvlak bij aanwijzen en bij focus.
(() => {
  let tip;
  const hide = () => { tip?.remove(); tip = null; };
  const show = (el, x, y) => {
    hide();
    tip = Object.assign(document.createElement('div'), { className: 'mitm-tip', textContent: el.dataset.tip });
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
    const r = el.getBoundingClientRect();
    x ??= r.left + r.width / 2; y ??= r.top;
    tip.style.left = Math.max(8, Math.min(x - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = (y - tip.offsetHeight - 12 < 8 ? y + 18 : y - tip.offsetHeight - 12) + 'px';
  };
  document.addEventListener('pointermove', e => { const el = e.target.closest?.('[data-tip]'); if (el) show(el, e.clientX, e.clientY); else hide(); });
  document.addEventListener('focusin', e => { if (e.target.dataset.tip) show(e.target); });
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
})();
