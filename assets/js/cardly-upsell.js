/**
 * Cardly Pro upgrade sheet and lock badges.
 *
 * CardlyUpsell.open(feature)  — bottom sheet explaining what Pro unlocks.
 *   feature: 'template' | 'branding' | 'export' | 'card_limit'
 * CardlyUpsell.lockBadge()    — small lock icon HTML labelled "Pro".
 * CardlyUpsell.configure({ base, cardlyBase }) — URLs for tracking and /upgrade.
 */
(function () {
  'use strict';

  const COPY = {
    template:   'This template is part of Pro.',
    branding:   'Hiding “Powered by Cardly” is part of Pro.',
    export:     'Print PDF, SVG and other sizes are part of Pro.',
    card_limit: 'Free includes 1 card. Pro gives you up to 5.',
  };
  const PRICE = 'Rs 299 for a month · Rs 2,499 for a year';

  const cfg = { base: '', cardlyBase: '' };
  let sheet = null;
  let lastFocus = null;

  const LOCK_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  function lockBadge() {
    return '<span class="cu-lock" role="img" aria-label="Pro">' + LOCK_SVG + '<span aria-hidden="true">Pro</span></span>';
  }

  function injectStyles() {
    if (document.getElementById('cu-styles')) return;
    const s = document.createElement('style');
    s.id = 'cu-styles';
    s.textContent = `
.cu-lock{display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:999px;font:700 10px/1.2 system-ui,sans-serif;letter-spacing:.02em;color:#fff;background:linear-gradient(135deg,#6366f1,#a855f7);vertical-align:middle}
.cu-backdrop{position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s ease}
.cu-backdrop.is-open{opacity:1}
.cu-sheet{width:min(520px,100%);background:#fff;color:#0f172a;border-radius:20px 20px 0 0;padding:22px 22px calc(22px + env(safe-area-inset-bottom));box-shadow:0 -12px 40px rgba(15,23,42,.25);transform:translateY(24px);transition:transform .25s cubic-bezier(.2,.8,.2,1);font-family:system-ui,-apple-system,sans-serif}
.cu-backdrop.is-open .cu-sheet{transform:none}
.cu-sheet h2{margin:8px 0 6px;font-size:19px;line-height:1.3}
.cu-sheet p{margin:0 0 16px;color:#475569;font-size:15px;line-height:1.5}
.cu-price{font-weight:700;color:#0f172a}
.cu-actions{display:flex;gap:10px;flex-wrap:wrap}
.cu-actions a,.cu-actions button{flex:1 1 140px;min-height:46px;border-radius:12px;font:600 15px/1 system-ui,sans-serif;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;cursor:pointer}
.cu-go{background:linear-gradient(135deg,#6366f1,#a855f7);color:#fff;border:0}
.cu-no{background:#f1f5f9;color:#0f172a;border:1px solid #e2e8f0}
.cu-actions a:focus-visible,.cu-actions button:focus-visible{outline:3px solid #a5b4fc;outline-offset:2px}
@media (min-width:640px){.cu-backdrop{align-items:center}.cu-sheet{border-radius:20px}}
@media (prefers-reduced-motion:reduce){.cu-backdrop,.cu-sheet{transition:none}}
`;
    document.head.appendChild(s);
  }

  function track(feature) {
    try {
      fetch(cfg.base + '/api/track.php?p=/upgrade&e=' + encodeURIComponent('upsell:' + feature), { method: 'POST', keepalive: true }).catch(() => {});
    } catch (e) { /* offline or blocked */ }
  }

  function close() {
    if (!sheet) return;
    const el = sheet;
    sheet = null;
    document.removeEventListener('keydown', onKey, true);
    el.classList.remove('is-open');
    el.hidden = true;
    el.remove();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (!sheet) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = sheet.querySelectorAll('a[href],button');
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function open(feature) {
    if (!COPY[feature]) feature = 'template';
    close();
    injectStyles();
    lastFocus = document.activeElement;
    const href = cfg.cardlyBase + '/upgrade?f=' + encodeURIComponent(feature);
    const wrap = document.createElement('div');
    wrap.className = 'cu-backdrop';
    wrap.innerHTML =
      '<div class="cu-sheet" role="dialog" aria-modal="true" aria-labelledby="cu-title" aria-describedby="cu-desc">' +
        lockBadge() +
        '<h2 id="cu-title">' + COPY[feature] + '</h2>' +
        '<p id="cu-desc"><span class="cu-price">' + PRICE + '</span>. Pay with eSewa, Khalti or bank transfer.</p>' +
        '<div class="cu-actions">' +
          '<a class="cu-go" href="' + href + '">See Pro</a>' +
          '<button type="button" class="cu-no">Not now</button>' +
        '</div>' +
      '</div>';
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('.cu-no').addEventListener('click', close);
    document.body.appendChild(wrap);
    sheet = wrap;
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(() => wrap.classList.add('is-open'));
    wrap.querySelector('.cu-go').focus();
    track(feature);
  }

  function configure(o) {
    if (o && typeof o.base === 'string') cfg.base = o.base.replace(/\/$/, '');
    if (o && typeof o.cardlyBase === 'string') cfg.cardlyBase = o.cardlyBase.replace(/\/$/, '');
  }

  window.CardlyUpsell = { open, close, lockBadge, configure, COPY };
})();
