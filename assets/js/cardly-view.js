/* =========================================================================
   Cardly 2.0 — Public Card Page Controller
   Wires Cardly Dimensions switcher, 3D Dual-Sided flip, Smart Save Contact,
   Multi-Format Export & Sharing, Story export, and privacy-safe analytics.
   ========================================================================= */
(function () {
  'use strict';
  const wrap = document.querySelector('.cx');
  if (!wrap) return;

  const U = window.OmniUtil || {
    toast(m) { alert(m); },
    copy(t) { navigator.clipboard && navigator.clipboard.writeText(t); },
    download() {},
  };
  const $ = id => document.getElementById(id);

  let BOOT = {};
  try {
    BOOT = JSON.parse(wrap.dataset.boot || '{}');
    if (BOOT.contactB64 && BOOT.card) {
      BOOT.card.contact = Object.assign({}, BOOT.card.contact || {}, JSON.parse(atob(BOOT.contactB64)));
    }
  } catch (e) {}

  const BASE = BOOT.base || window.OMNITOOLS_BASE || '';
  const slug = BOOT.slug || '';
  const url = BOOT.cardUrl || wrap.dataset.cardUrl || location.href;
  const qrUrl = BOOT.qrUrl || wrap.dataset.qrUrl || (url + '?src=qr');
  const layout = (window.CardlyDimensions && window.CardlyDimensions.normalizeLayout(BOOT.layout)) || {};
  let activeDim = BOOT.initialDimension || layout.defaultDimension || 'mobile_9_16';
  let dualFlipped = false;

  function track(type, sub) {
    if (!slug) return;
    const u = `${BASE}/api/track.php?p=/${encodeURIComponent(slug)}&cs=${encodeURIComponent(slug)}&ct=${encodeURIComponent(type)}&csub=${encodeURIComponent(sub || '')}`;
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(u);
      else fetch(u, { method: 'POST', keepalive: true }).catch(() => {});
    } catch (e) {}
  }

  /* ---- 1. Reveal protected contact links (phone/email/WhatsApp) ---- */
  document.querySelectorAll('a[data-cx-to]').forEach(a => {
    try {
      const dest = atob(a.getAttribute('data-cx-to'));
      a.setAttribute('href', dest);
      if (/^https?:/i.test(dest)) { a.target = '_blank'; a.rel = 'noopener'; }
      a.removeAttribute('data-cx-to');
    } catch (e) {}
  });

  /* ---- 2. Social & Link Click Analytics (non-PII channel only) ---- */
  document.querySelectorAll('[data-social-net]').forEach(el => {
    el.addEventListener('click', () => track('social_click', el.getAttribute('data-social-net')));
  });

  /* ---- 3. Inline QR (encodes ?src=qr for scan attribution) ---- */
  (function mountInlineQr() {
    const box = $('cardlyQr');
    if (box && window.OmniLib && window.OmniLib.QR) {
      try {
        box.innerHTML = '';
        box.appendChild(window.OmniLib.qrToCanvas(window.OmniLib.QR.encode(qrUrl, 'MEDIUM'), 6, 2, '#0a0a0f', '#ffffff'));
      } catch (e) {}
    }
  })();

  /* ---- 4. Smart Save Contact Sheet ---- */
  function openSmartSave() {
    if (!window.CardlySmartSave || !BOOT.slug) {
      window.location.href = (BOOT.cardlyBase || '') + '/' + slug + '/contact';
      return;
    }
    closeSheet();
    window.CardlySmartSave.openSheet(BOOT);
  }

  document.querySelectorAll('[data-smart-save]').forEach(el => {
    el.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      openSmartSave();
    });
  });

  /* ---- 5. Multi-Dimensional Card Switcher & Stage ---- */
  const dimBar = $('cxDimSwitcher');
  const dimStage = $('cxDimStage');
  const heroMobile = $('cxTop');

  function syncDimensionStage(dimKey, userSwitched) {
    activeDim = dimKey;
    const useCustomStage = (dimKey !== 'mobile_9_16') || ((layout.themePreset || 'glassmorphism') !== 'glassmorphism');
    wrap.classList.toggle('cx--wide-dim', dimKey !== 'mobile_9_16');

    if (heroMobile) heroMobile.hidden = useCustomStage;
    if (dimStage) {
      dimStage.hidden = !useCustomStage;
      if (useCustomStage && window.CardlyDimensions) {
        window.CardlyDimensions.render(dimStage, BOOT.card, layout, {
          dimension: dimKey,
          flipped: dualFlipped,
          cardUrl: url,
          keepGenericLabel: true,
          onFlip(f) {
            dualFlipped = f;
            track('dim_view', 'dual_flip');
          },
          onSocialClick(net) {
            track('social_click', net);
          },
          onSaveContact() {
            openSmartSave();
          },
        });
      }
    }
    if (userSwitched) {
      track('dim_view', dimKey);
    }
  }

  if (dimBar && window.CardlyDimensions) {
    window.CardlyDimensions.renderSwitcher(dimBar, activeDim, nextDim => {
      syncDimensionStage(nextDim, true);
    });
    syncDimensionStage(activeDim, false);
  }

  /* ---- 6. Export & Share Modal ---- */
  function openExportModal() {
    closeSheet();
    if (window.CardlyExport && BOOT.card) {
      window.CardlyExport.openModal(BOOT.card, layout, {
        dimension: activeDim,
        cardUrl: url,
        onTrack: track,
      });
      return;
    }
    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
      track('share', 'native');
    } else {
      U.copy(url);
      track('share', 'copy_link');
    }
  }

  $('cardlyExportBtn')?.addEventListener('click', openExportModal);
  $('cardlyMenuExport')?.addEventListener('click', openExportModal);
  $('cardlyCopy')?.addEventListener('click', () => {
    U.copy(url);
    track('share', 'copy_link');
    closeSheet();
  });

  /* ---- 7. Menu Sheet ---- */
  const sheet = $('cardlySheet');
  const openSheet = () => { if (sheet) sheet.hidden = false; };
  function closeSheet() { if (sheet) sheet.hidden = true; }
  $('cardlyMenu')?.addEventListener('click', openSheet);
  $('cardlySheetClose')?.addEventListener('click', closeSheet);
  sheet?.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

  /* ---- 8. Bottom Nav Smooth Scroll ---- */
  const navBtns = Array.from(document.querySelectorAll('.cx__navbtn[data-go]'));
  navBtns.forEach(b => b.addEventListener('click', () => {
    const targetId = b.dataset.go === 'cxTop' && dimStage && !dimStage.hidden ? 'cxDimStage' : b.dataset.go;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      navBtns.forEach(x => x.classList.toggle('is-active', x === b));
    }
  }));

  /* ---- 9. Instagram Story (9:16) Quick Export ---- */
  const storyBtn = $('cardlyStory');
  if (storyBtn) {
    storyBtn.addEventListener('click', async () => {
      closeSheet();
      storyBtn.disabled = true;
      try {
        if (window.CardlyExport && BOOT.card) {
          await window.CardlyExport.exportCard(BOOT.card, layout, {
            dimension: 'mobile_9_16',
            format: 'png',
            shareFile: true,
            onTrack: track,
          });
          track('share', 'story');
          U.toast('Story image ready (1080×1920)');
        }
      } catch (e) {
        U.toast('Could not generate story image.');
      } finally {
        storyBtn.disabled = false;
      }
    });
  }
})();
