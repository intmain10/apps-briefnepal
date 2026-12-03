/* =========================================================================
   Cardly 2.0 — Contact Preview & Smart Save Hub Controller
   ========================================================================= */
(function () {
  'use strict';
  const root = document.querySelector('.cxc');
  if (!root) return;

  const D = root.dataset;
  const url = D.cardUrl || location.href;
  const qrUrl = D.qrUrl || (url + '?src=qr');
  const U = window.OmniUtil || {
    toast(m) { alert(m); },
    copy(t) { navigator.clipboard && navigator.clipboard.writeText(t); },
  };
  const $ = id => document.getElementById(id);

  let BOOT = {};
  try {
    BOOT = JSON.parse(D.boot || '{}');
    if (BOOT.contactB64 && BOOT.card) {
      BOOT.card.contact = Object.assign({}, BOOT.card.contact || {}, JSON.parse(atob(BOOT.contactB64)));
    }
  } catch (e) {}

  /* ---- Reveal protected contact rows ---- */
  document.querySelectorAll('[data-cx-to]').forEach(el => {
    try {
      const dest = atob(el.getAttribute('data-cx-to'));
      el.setAttribute('href', dest);
      if (/^https?:/i.test(dest)) { el.target = '_blank'; el.rel = 'noopener'; }
      el.removeAttribute('data-cx-to');
      const val = el.querySelector('b.is-masked');
      if (val && el.dataset.cxVal) {
        val.textContent = atob(el.dataset.cxVal);
        val.classList.remove('is-masked');
      }
      el.removeAttribute('data-cx-val');
    } catch (e) {}
  });

  /* ---- QR (?src=qr) ---- */
  const box = $('cxcQr');
  if (box && window.OmniLib && window.OmniLib.QR) {
    try {
      box.innerHTML = '';
      box.appendChild(window.OmniLib.qrToCanvas(window.OmniLib.QR.encode(qrUrl, 'MEDIUM'), 4, 2, '#0a0a0f', '#ffffff'));
    } catch (e) {}
  }

  /* ---- Mount Platform-Aware Smart Save Interface ---- */
  const smartSaveMount = $('cxcSmartSave');
  if (smartSaveMount && window.CardlySmartSave && BOOT.slug) {
    window.CardlySmartSave.mount(smartSaveMount, BOOT);
  }

  /* ---- Share / Copy ---- */
  $('cxcShare')?.addEventListener('click', async () => {
    if (navigator.share) {
      try { await navigator.share({ title: document.title, url }); return; } catch (e) {}
    }
    U.copy(url);
  });
  $('cxcCopy')?.addEventListener('click', () => U.copy(url));
})();
