/* =========================================================================
   Cardly 2.0 — Multi-Dimensional Card Builder & Customization Studio
   Features:
   - Single Source of Truth Profile Editor
   - 6 Cardly Dimensions with visual aspect-ratio previews
   - 5 Architectural Themes + Custom Gradients, Fonts, Borders & Spacing
   - Per-Dimension Layout Customization + Drag-and-Drop + Keyboard Controls
   - Mobile & Desktop Preview Modes + 3D Dual-Sided Flip Preview
   - Automatic Local + Server Draft Saving & One-Click Reset
   - Built-in Card Analytics & Multi-Format Export
   ========================================================================= */
(function () {
  'use strict';
  const root = document.getElementById('cardlyRoot');
  if (!root) return;

  const BOOT = JSON.parse(root.dataset.boot);
  const BASE = BOOT.base || window.OMNITOOLS_BASE || '';
  const CB = BOOT.cardlyBase || (BASE + '/cardly');
  const U = window.OmniUtil || { toast(m) { alert(m); }, copy(t) { navigator.clipboard && navigator.clipboard.writeText(t); }, debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TPL = BOOT.templates || {};
  const CD = window.CardlyDimensions;

  /* ---------------------------------------------------------- Pro locks */
  // No entitlements in the boot data (older server) → everything unlocked.
  const ENT = BOOT.entitlements || null;
  const Upsell = window.CardlyUpsell || null;
  if (Upsell) Upsell.configure({ base: BASE, cardlyBase: CB });
  const tplLocked = k => !!(ENT && Array.isArray(ENT.templates) && !ENT.templates.includes(k));
  const brandingLocked = () => !!(ENT && !ENT.hideBranding);
  const lockHtml = () => (Upsell ? ' ' + Upsell.lockBadge() : '');
  const upsell = f => { if (Upsell) Upsell.open(f); else U.toast('This is part of Cardly Pro.'); };

  /* ---------------------------------------------------------- API helpers */
  async function post(params) {
    const body = new URLSearchParams();
    body.set('csrf_token', BOOT.csrf);
    Object.entries(params).forEach(([k, v]) => body.set(k, v));
    const r = await fetch(BASE + '/api/cardly.php', { method: 'POST', body });
    return r.json();
  }

  async function uploadImage(file, kind) {
    const fd = new FormData();
    fd.set('action', 'upload');
    fd.set('csrf_token', BOOT.csrf);
    fd.set('slug', BOOT.slug);
    fd.set('token', BOOT.token);
    fd.set('kind', kind);
    fd.set('file', file);
    const r = await fetch(BASE + '/api/cardly.php', { method: 'POST', body: fd });
    return r.json();
  }

  if (BOOT.mode === 'new') renderClaim();
  else renderBuilder();

  /* =======================================================================
     NEW: Claim a card link & choose initial style
     ==================================================================== */
  function renderClaim() {
    const tplChips = Object.entries(TPL).filter(([, t]) => !t.legacy)
      .map(([k, t]) => `<button type="button" class="cardly-chip${tplLocked(k) ? ' is-locked' : ''}" data-tpl="${k}" style="--c1:${t.accent[0]};--c2:${t.accent[1]}"><span class="cardly-chip__dot"></span>${esc(t.name)}${tplLocked(k) ? lockHtml() : ''}</button>`).join('');
    root.innerHTML = `
      <div class="cardly-claim">
        <h1>Create your digital identity</h1>
        <p class="muted">Your identity. One card. Infinite connections.</p>
        <label class="field__label mt-6" for="cName">Your full name</label>
        <input id="cName" class="input" placeholder="e.g. Shushant Singh" maxlength="80" autofocus>
        <label class="field__label mt-4" for="cUser">Your public link</label>
        <div class="cardly-claim__url">
          <span>${esc(CB.replace(/^https?:\/\//, ''))}/</span>
          <input id="cUser" class="input" placeholder="yourname" autocomplete="off" spellcheck="false" maxlength="24">
          <span id="cSuffix" class="cardly-claim__suffix">-••••</span>
        </div>
        <div id="cUserMsg" class="cardly-claim__msg">A short unique code keeps your link clean and unguessable.</div>
        <label class="field__label mt-4">Choose a card template</label>
        <div class="cardly-chips" id="cTpls">${tplChips}</div>
        <button class="btn btn--primary btn--block mt-6" id="cCreate" type="button">Create my card →</button>
        <div id="cCreateMsg" class="mt-4"></div>
      </div>`;

    let template = BOOT.preTemplate && TPL[BOOT.preTemplate] && !tplLocked(BOOT.preTemplate) ? BOOT.preTemplate : 'glass';
    const chips = root.querySelectorAll('[data-tpl]');
    const selectChip = k => { template = k; chips.forEach(c => c.classList.toggle('is-active', c.dataset.tpl === k)); };
    chips.forEach(c => c.addEventListener('click', () => (tplLocked(c.dataset.tpl) ? upsell('template') : selectChip(c.dataset.tpl))));
    if (TPL[template] && !TPL[template].legacy) selectChip(template);
    else selectChip('executive');

    const user = root.querySelector('#cUser');
    const name = root.querySelector('#cName');
    let linkTouched = false;
    const slugify = v => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
    // While typing, keep a trailing hyphen so "my-studio" can be typed; trim it on create.
    const slugifyTyping = v => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 24);
    user.addEventListener('input', () => { user.value = slugifyTyping(user.value); linkTouched = user.value !== ''; });
    // The suggested link is selected on focus, so typing replaces it instead of appending.
    user.addEventListener('focus', () => { if (!linkTouched) user.select(); });
    name.addEventListener('input', () => { if (!linkTouched) user.value = slugify(name.value); });

    root.querySelector('#cCreate').addEventListener('click', async () => {
      user.value = slugify(user.value);
      const nameV = name.value.trim(), username = user.value.trim();
      const msg = root.querySelector('#cCreateMsg');
      msg.innerHTML = '<div class="row"><div class="spinner"></div><span>Creating your card…</span></div>';
      const r = await post({ action: 'create', username, name: nameV, template });
      if (!r.ok) {
        msg.innerHTML = errHtml(r.error || 'Could not create card.');
        if (r.upgrade) upsell(r.upgrade);
        return;
      }
      window.location.href = r.editUrl;
    });
  }

  /* =======================================================================
     EDIT: Full Cardly 2.0 Studio
     ==================================================================== */
  function renderBuilder() {
    let state = normalizeCardState(BOOT.card);
    let layout = CD.normalizeLayout(BOOT.layout);
    let activeDim = layout.defaultDimension || 'mobile_9_16';
    let activeTab = 'profile';
    let previewViewport = 'desktop'; // 'desktop' | 'mobile'
    let dualFlipped = false;

    const viewUrl = CB + '/' + BOOT.slug;
    const editUrl = viewUrl + '/edit' + (BOOT.token ? '?k=' + BOOT.token : '');
    const localDraftKey = 'cardly_v2_draft_' + BOOT.slug;

    // Check for recoverable server or local draft
    let pendingDraft = BOOT.draft || null;
    if (!pendingDraft) {
      try {
        const rawLocal = localStorage.getItem(localDraftKey);
        if (rawLocal) {
          const parsed = JSON.parse(rawLocal);
          const cardTime = BOOT.card && BOOT.card.updatedAt ? Date.parse(BOOT.card.updatedAt) : 0;
          if (parsed && parsed.savedAt && Date.parse(parsed.savedAt) > cardTime + 2000) {
            pendingDraft = parsed;
          }
        }
      } catch (e) {}
    }

    root.innerHTML = `
      <div class="cardly-topbar">
        <div class="c2-ed-head-left">
          <div class="c2-ed-url-row">
            <strong>Public URL:</strong>
            <a href="${esc(viewUrl)}" target="_blank" rel="noopener">${esc(viewUrl.replace(/^https?:\/\//, ''))}</a>
            <span class="cardly-badge ${state.shared ? 'cardly-badge--ok' : 'cardly-badge--private'}" id="cShareBadge">${state.shared ? 'Public' : 'Private'}</span>
          </div>
          <div class="c2-draft-pill" id="cDraftStatus" aria-live="polite">All changes saved</div>
        </div>
        <div class="cardly-topbar__actions">
          ${!BOOT.isOwner && BOOT.token ? `<button class="btn btn--ghost btn--sm" id="cCopyEdit" type="button">Copy edit link</button>` : ''}
          <button class="btn btn--ghost btn--sm" id="cOpenExport" type="button">Export &amp; Share</button>
          <a class="btn btn--ghost btn--sm" href="${esc(viewUrl)}" target="_blank" rel="noopener">View Live</a>
          <button class="btn btn--primary btn--sm" id="cSave" type="button">Save &amp; Publish</button>
        </div>
      </div>

      ${!BOOT.isOwner && BOOT.token ? `
      <div class="notice notice--info" id="cEditNote">
        Bookmark your private edit link to return anytime, or <a href="${esc(CB + '/signup')}">create an account</a> to manage all your cards.
        <button class="btn btn--ghost btn--sm" id="cCopyEdit2" type="button">Copy edit link</button>
      </div>` : ''}

      <div id="cDraftBanner" ${pendingDraft ? '' : 'hidden'} class="c2-draft-banner">
        <span>Unpublished draft found from a previous session.</span>
        <div class="c2-draft-banner__btns">
          <button type="button" class="btn btn--primary btn--sm" id="cRestoreDraft">Restore Draft</button>
          <button type="button" class="btn btn--ghost btn--sm" id="cDiscardDraft">Discard</button>
        </div>
      </div>

      <!-- Cardly Dimensions Visual Selector Strip -->
      <section class="c2-dimbar" aria-label="Cardly Dimensions selector">
        <div class="c2-dimbar__head">
          <div>
            <span class="c2-kicker">CARDLY DIMENSIONS</span>
            <h2>Select Card Dimension</h2>
          </div>
          <span class="muted" style="font-size:12.5px">One profile · 6 tailored aspect-ratio compositions</span>
        </div>
        <div class="c2-dimcards" id="cDimCards" role="tablist"></div>
      </section>

      <div id="cSaveMsg"></div>

      <div class="cardly-editor c2-studio">
        <!-- Left Column: Tabbed Controls -->
        <div class="cardly-form">
          <nav class="c2-tabs" role="tablist" aria-label="Editor sections">
            <button type="button" role="tab" class="c2-tab is-active" data-tab="profile" aria-selected="true">1. Profile Data</button>
            <button type="button" role="tab" class="c2-tab" data-tab="style" aria-selected="false">2. Theme &amp; Style</button>
            <button type="button" role="tab" class="c2-tab" data-tab="layout" aria-selected="false">3. Dimension Layout</button>
            <button type="button" role="tab" class="c2-tab" data-tab="analytics" aria-selected="false">4. Analytics</button>
          </nav>
          <div id="cTabPane"></div>
        </div>

        <!-- Right Column: Sticky Live Multi-Dimensional Preview -->
        <div class="cardly-previewcol c2-preview-panel">
          <div class="c2-preview-toolbar">
            <div class="c2-seg c2-seg--compact" role="group" aria-label="Preview viewport mode">
              <button type="button" class="is-active" data-vp="desktop">Desktop Stage</button>
              <button type="button" data-vp="mobile">Mobile Frame</button>
            </div>
            <span class="c2-preview-res" id="cPreviewRes"></span>
          </div>
          <div class="c2-preview-stage" id="cPreviewStage" data-viewport="desktop">
            <div id="cPreviewMount"></div>
          </div>
          <p class="c2-preview-hint">Tip: Drag blocks directly on the card to fine-tune position, or use Layout controls.</p>
        </div>
      </div>`;

    /* ---- Auto-Draft Saving Engine ---- */
    const draftStatusEl = root.querySelector('#cDraftStatus');
    const saveServerDraft = U.debounce(async () => {
      try {
        if (draftStatusEl) draftStatusEl.textContent = 'Saving draft…';
        const r = await post({
          action: 'save_draft',
          slug: BOOT.slug,
          token: BOOT.token,
          card: JSON.stringify(state),
          layout: JSON.stringify(layout),
        });
        if (r && r.ok && draftStatusEl) {
          const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          draftStatusEl.textContent = 'Draft auto-saved · ' + t;
        }
      } catch (e) {
        if (draftStatusEl) draftStatusEl.textContent = 'Draft saved locally';
      }
    }, 1200);

    function markDirty() {
      state.cardUrl = viewUrl;
      state.qrUrl = viewUrl + '?src=qr';
      try {
        localStorage.setItem(localDraftKey, JSON.stringify({
          savedAt: new Date().toISOString(),
          card: state,
          layout,
        }));
      } catch (e) {}
      if (draftStatusEl) draftStatusEl.textContent = 'Unsaved edits…';
      saveServerDraft();
    }

    /* ---- Draft Restore / Discard ---- */
    const draftBanner = root.querySelector('#cDraftBanner');
    root.querySelector('#cRestoreDraft')?.addEventListener('click', () => {
      if (pendingDraft) {
        if (pendingDraft.card) state = normalizeCardState(pendingDraft.card);
        if (pendingDraft.layout) layout = CD.normalizeLayout(pendingDraft.layout);
        activeDim = layout.defaultDimension || activeDim;
        draftBanner.hidden = true;
        renderDimStrip();
        renderActiveTab();
        renderLivePreview();
        U.toast('Draft restored');
      }
    });
    root.querySelector('#cDiscardDraft')?.addEventListener('click', async () => {
      pendingDraft = null;
      draftBanner.hidden = true;
      try { localStorage.removeItem(localDraftKey); } catch (e) {}
      await post({ action: 'discard_draft', slug: BOOT.slug, token: BOOT.token });
      U.toast('Draft discarded');
    });

    /* ---- Render Dimension Strip ---- */
    function renderDimStrip() {
      const wrap = root.querySelector('#cDimCards');
      wrap.innerHTML = Object.values(CD.DIMENSIONS).map(d => {
        const isDefault = layout.defaultDimension === d.id;
        const isActive = activeDim === d.id;
        return `
          <button type="button" role="tab" aria-selected="${isActive}"
                  class="c2-dimcard ${isActive ? 'is-active' : ''}" data-select-dim="${d.id}">
            <div class="c2-dimcard__wire c2-dimcard__wire--${d.id}">
              <span>${esc(d.ratio)}</span>
            </div>
            <div class="c2-dimcard__meta">
              <b>${esc(d.short)} ${isDefault ? '<span class="c2-star" title="Default public view">★</span>' : ''}</b>
              <small>${d.width}×${d.height}${d.dual ? ' · 2-Sided' : ''}</small>
            </div>
          </button>`;
      }).join('');

      wrap.querySelectorAll('[data-select-dim]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeDim = btn.getAttribute('data-select-dim');
          renderDimStrip();
          if (activeTab === 'layout') renderActiveTab();
          renderLivePreview();
        });
      });
    }

    /* ---- Render Live Multi-Dimensional Preview ---- */
    function renderLivePreview() {
      const mount = root.querySelector('#cPreviewMount');
      const resLabel = root.querySelector('#cPreviewRes');
      const dimMeta = CD.DIMENSIONS[activeDim] || CD.DIMENSIONS.mobile_9_16;
      if (resLabel) {
        resLabel.textContent = `${dimMeta.name} (${dimMeta.ratio} · ${dimMeta.width}×${dimMeta.height})`;
      }
      state.slug = BOOT.slug;
      state.cardUrl = viewUrl;
      state.qrUrl = viewUrl + '?src=qr';

      CD.render(mount, state, layout, {
        dimension: activeDim,
        flipped: dualFlipped,
        editable: true,
        cardUrl: viewUrl,
        onFlip(f) { dualFlipped = f; },
        onOffsetChange(dimKey, blockKey, xy) {
          if (!layout.dimensions[dimKey].offsets) layout.dimensions[dimKey].offsets = {};
          layout.dimensions[dimKey].offsets[blockKey] = xy;
          markDirty();
          if (activeTab === 'layout') renderActiveTab();
        },
      });
    }

    /* ---- Viewport Mode Switch ---- */
    root.querySelectorAll('[data-vp]').forEach(btn => {
      btn.addEventListener('click', () => {
        previewViewport = btn.getAttribute('data-vp');
        root.querySelectorAll('[data-vp]').forEach(b => b.classList.toggle('is-active', b === btn));
        root.querySelector('#cPreviewStage').setAttribute('data-viewport', previewViewport);
      });
    });

    /* ---- Tab Navigation ---- */
    root.querySelectorAll('.c2-tab[data-tab]').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => {
        activeTab = tabBtn.getAttribute('data-tab');
        root.querySelectorAll('.c2-tab[data-tab]').forEach(b => {
          const on = b === tabBtn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
        });
        renderActiveTab();
      });
    });

    function renderActiveTab() {
      const pane = root.querySelector('#cTabPane');
      if (activeTab === 'profile') renderProfileTab(pane);
      else if (activeTab === 'style') renderStyleTab(pane);
      else if (activeTab === 'layout') renderLayoutTab(pane);
      else if (activeTab === 'analytics') renderAnalyticsTab(pane);
    }

    /* ===================================================================
       TAB 1: Shared Profile Data (Single Source of Truth)
       ================================================================ */
    function renderProfileTab(pane) {
      const social = (k, label) => `<div class="field"><label class="field__label">${label}</label><input class="input" data-bind="socials.${k}" value="${esc(state.socials[k] || '')}" placeholder="https://…"></div>`;
      const toggle = (k, label) => `<label class="cardly-toggle"><input type="checkbox" data-sec="${k}" ${state.sections[k] ? 'checked' : ''}> ${label}</label>`;
      const imgCtrl = (kind, label) => `
        <div>
          <label class="field__label">${label}</label>
          <div class="cardly-imgrow">
            <button type="button" class="cardly-upload" data-up="${kind}">
              <img class="cardly-upimg ${state[kind] ? '' : 'hidden'}" data-img="${kind}" src="${esc(state[kind] || '')}" alt="">
              <span class="cardly-upbtn">${state[kind] ? 'Change' : 'Upload'}</span>
            </button>
            <button type="button" class="cardly-imgrm ${state[kind] ? '' : 'hidden'}" data-rmimg="${kind}" aria-label="Remove ${label}" title="Remove">✕</button>
          </div>
        </div>`;

      pane.innerHTML = `
        <div class="cardly-grp">
          <h3>Brand &amp; Profile Media</h3>
          <p class="muted" style="font-size:12.5px;margin:-6px 0 12px">Automatically synced across all 6 Cardly Dimensions.</p>
          <div class="c2-media-grid">
            ${imgCtrl('photo', 'Profile Photo')}
            ${imgCtrl('logo', 'Company Logo')}
            ${imgCtrl('cover', 'Cover / Background')}
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Identity &amp; Role</h3>
          <div class="field"><label class="field__label">Full Name</label><input class="input" data-bind="name" value="${esc(state.name)}" maxlength="80" placeholder="e.g. Alex Morgan"></div>
          <div class="row">
            <div class="field"><label class="field__label">Designation / Job Title</label><input class="input" data-bind="designation" value="${esc(state.designation)}" maxlength="100" placeholder="e.g. Principal Architect"></div>
            <div class="field"><label class="field__label">Company / Organization</label><input class="input" data-bind="company" value="${esc(state.company)}" maxlength="100" placeholder="e.g. BriefNepal"></div>
          </div>
          <div class="field"><label class="field__label">Headline / Tagline <span class="muted" style="font-weight:400">(optional custom subtitle)</span></label><input class="input" data-bind="tagline" value="${esc(state.tagline)}" maxlength="140" placeholder="e.g. Principal Architect @ BriefNepal | Speaker"></div>
          <div class="field"><label class="field__label">Biography</label><textarea class="textarea" data-bind="about" maxlength="1200" style="min-height:88px" placeholder="A concise summary of who you are and what you build…">${esc(state.about)}</textarea></div>
        </div>

        <div class="cardly-grp">
          <h3>Contact &amp; Web Presence</h3>
          <div class="row">
            <div class="field"><label class="field__label">Primary Phone</label><input class="input" data-bind="contact.phone" value="${esc(state.contact.phone)}" placeholder="+1 555 0100"></div>
            <div class="field"><label class="field__label">Secondary / Work Phone</label><input class="input" data-bind="contact.phone2" value="${esc(state.contact.phone2)}" placeholder="+1 555 0199"></div>
          </div>
          <div class="row">
            <div class="field"><label class="field__label">WhatsApp Number</label><input class="input" data-bind="contact.whatsapp" value="${esc(state.contact.whatsapp)}" placeholder="+1 555 0100"></div>
            <div class="field"><label class="field__label">Email Address</label><input class="input" type="email" data-bind="contact.email" value="${esc(state.contact.email)}" placeholder="you@company.com"></div>
          </div>
          <div class="row">
            <div class="field"><label class="field__label">Website</label><input class="input" data-bind="contact.website" value="${esc(state.contact.website)}" placeholder="https://yourdomain.com"></div>
            <div class="field"><label class="field__label">Portfolio URL</label><input class="input" data-bind="portfolio" value="${esc(state.portfolio)}" placeholder="https://portfolio.com"></div>
          </div>
          <div class="field"><label class="field__label">Office / Location Address</label><input class="input" data-bind="contact.address" value="${esc(state.contact.address)}" placeholder="San Francisco, CA"></div>
        </div>

        <div class="cardly-grp">
          <h3>Social Media Profiles</h3>
          <div class="c2-two-col">
            ${social('linkedin', 'LinkedIn')}${social('instagram', 'Instagram')}
            ${social('x', 'X (Twitter)')}${social('github', 'GitHub')}
            ${social('youtube', 'YouTube')}${social('tiktok', 'TikTok')}
            ${social('facebook', 'Facebook')}${social('spotify', 'Spotify')}
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Skills &amp; Expertise</h3>
          <div class="field"><input class="input" id="cSkillInput" placeholder="Type a skill and press Enter"></div>
          <div class="chips" id="cSkills"></div>
        </div>

        <div class="cardly-grp">
          <h3>Custom Action Buttons / Links</h3>
          <div id="cLinks"></div>
          <button type="button" class="btn btn--ghost btn--sm mt-2" id="cAddLink">+ Add custom link</button>
        </div>

        <div class="cardly-grp">
          <h3>Portfolio Gallery</h3>
          <div class="cardly-gallery-edit" id="cGallery"></div>
          <button type="button" class="cardly-upload cardly-upload--wide mt-2" data-up="gallery"><span class="cardly-upbtn">+ Upload gallery image</span></button>
        </div>

        <div class="cardly-grp">
          <h3>Global Sections Enabled</h3>
          <div class="cardly-toggles">
            ${toggle('about', 'Biography')}${toggle('contact', 'Contact Details')}${toggle('socials', 'Social Profiles')}
            ${toggle('portfolio', 'Portfolio Link')}${toggle('skills', 'Skills')}${toggle('links', 'Custom Links')}
            ${toggle('gallery', 'Gallery')}${toggle('map', 'Location Map')}${toggle('qr', 'QR Code')}
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Privacy &amp; Search Visibility</h3>
          <label class="cardly-toggle"><input type="checkbox" data-pref="shared" ${state.shared ? 'checked' : ''}> Share my card publicly</label>
          <p class="muted" style="font-size:13px;margin:8px 0 14px">Off: strictly private (404 to everyone else). On: anyone with your link or QR can view it.</p>
          <label class="cardly-toggle" data-needs-share ${state.shared ? '' : 'style="opacity:.5"'}><input type="checkbox" data-pref="discoverable" ${state.discoverable ? 'checked' : ''} ${state.shared ? '' : 'disabled'}> Allow indexing in Google, Discover &amp; AI Search</label>
        </div>`;

      pane.querySelectorAll('[data-bind]').forEach(inp => {
        inp.addEventListener('input', () => {
          setPath(state, inp.dataset.bind, inp.value);
          markDirty();
          renderLivePreview();
        });
      });

      pane.querySelectorAll('[data-sec]').forEach(t => {
        t.addEventListener('change', () => {
          state.sections[t.dataset.sec] = t.checked;
          markDirty();
          renderLivePreview();
        });
      });

      pane.querySelectorAll('[data-pref]').forEach(t => {
        t.addEventListener('change', () => {
          state[t.dataset.pref] = t.checked;
          if (t.dataset.pref === 'shared') {
            const row = pane.querySelector('[data-needs-share]');
            const box = row.querySelector('input');
            box.disabled = !t.checked;
            row.style.opacity = t.checked ? '' : '.5';
            if (!t.checked) { box.checked = false; state.discoverable = false; }
            const badge = root.querySelector('#cShareBadge');
            if (badge) {
              badge.textContent = state.shared ? 'Public' : 'Private';
              badge.className = 'cardly-badge ' + (state.shared ? 'cardly-badge--ok' : 'cardly-badge--private');
            }
          }
          markDirty();
        });
      });

      pane.querySelectorAll('[data-up]').forEach(u => u.addEventListener('click', () => pickImage(u.dataset.up)));
      pane.querySelectorAll('[data-rmimg]').forEach(btn => btn.addEventListener('click', () => {
        const kind = btn.dataset.rmimg;
        state[kind] = '';
        markDirty();
        renderProfileTab(pane);
        renderLivePreview();
      }));

      renderSkills(pane);
      const si = pane.querySelector('#cSkillInput');
      si.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          const v = si.value.trim().replace(/,$/, '');
          if (v && !state.skills.includes(v) && state.skills.length < 30) {
            state.skills.push(v); si.value = '';
            markDirty(); renderSkills(pane); renderLivePreview();
          }
        }
      });

      renderLinks(pane);
      pane.querySelector('#cAddLink').addEventListener('click', () => {
        state.links.push({ label: '', url: '' });
        renderLinks(pane);
      });
      renderGallery(pane);
    }

    function renderSkills(pane) {
      const wrap = pane.querySelector('#cSkills');
      if (!wrap) return;
      wrap.innerHTML = state.skills.map((sk, i) => `<span class="chip">${esc(sk)} <button type="button" data-rm="${i}" aria-label="Remove ${esc(sk)}" style="border:none;background:none;cursor:pointer">✕</button></span>`).join('');
      wrap.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
        state.skills.splice(+b.dataset.rm, 1);
        markDirty(); renderSkills(pane); renderLivePreview();
      }));
    }

    function renderLinks(pane) {
      const wrap = pane.querySelector('#cLinks');
      if (!wrap) return;
      wrap.innerHTML = state.links.map((l, i) => `<div class="row cardly-linkrow" style="margin-bottom:8px">
        <input class="input" placeholder="Button label" data-lk="label" data-i="${i}" value="${esc(l.label)}">
        <input class="input" placeholder="https://…" data-lk="url" data-i="${i}" value="${esc(l.url)}">
        <button type="button" class="btn btn--ghost btn--sm" data-lkrm="${i}" aria-label="Remove link" style="flex:none">✕</button></div>`).join('');
      wrap.querySelectorAll('[data-lk]').forEach(inp => inp.addEventListener('input', () => {
        state.links[+inp.dataset.i][inp.dataset.lk] = inp.value;
        markDirty(); renderLivePreview();
      }));
      wrap.querySelectorAll('[data-lkrm]').forEach(b => b.addEventListener('click', () => {
        state.links.splice(+b.dataset.lkrm, 1);
        markDirty(); renderLinks(pane); renderLivePreview();
      }));
    }

    function renderGallery(pane) {
      const wrap = pane.querySelector('#cGallery');
      if (!wrap) return;
      wrap.innerHTML = state.gallery.map((g, i) => `<div class="cardly-gthumb"><img src="${esc(g)}" alt=""><button type="button" data-grm="${i}" aria-label="Remove gallery photo">✕</button></div>`).join('');
      wrap.querySelectorAll('[data-grm]').forEach(b => b.addEventListener('click', () => {
        state.gallery.splice(+b.dataset.grm, 1);
        markDirty(); renderGallery(pane); renderLivePreview();
      }));
    }

    function pickImage(kind) {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async () => {
        if (!inp.files[0]) return;
        U.toast('Uploading image…');
        const r = await uploadImage(inp.files[0], kind);
        if (!r.ok) { U.toast(r.error || 'Upload failed'); return; }
        if (kind === 'gallery') {
          if (state.gallery.length < 24) state.gallery.push(r.url);
        } else {
          state[kind] = r.url;
        }
        markDirty();
        renderActiveTab();
        renderLivePreview();
        U.toast('Image uploaded');
      };
      inp.click();
    }

    /* ===================================================================
       TAB 2: Theme & Global Visual Styling
       ================================================================ */
    function renderStyleTab(pane) {
      const g = layout.globalStyle;
      const tplEntries = Object.entries(TPL).filter(([k, t]) => !t.legacy || state.template === k);
      const tplChips = tplEntries.map(([k, t]) =>
        `<button type="button" class="cardly-chip ${state.template === k ? 'is-active' : ''}${tplLocked(k) && state.template !== k ? ' is-locked' : ''}" data-tpl="${k}" title="${esc(t.desc || t.name)}" style="--c1:${t.accent[0]};--c2:${t.accent[1]}"><span class="cardly-chip__dot"></span>${esc(t.name)}${tplLocked(k) && state.template !== k ? lockHtml() : ''}</button>`).join('');

      const themeCards = Object.entries(CD.THEMES).map(([k, th]) => `
        <button type="button" class="c2-theme-card ${layout.themePreset === k ? 'is-active' : ''}" data-theme-pick="${k}">
          <b>${esc(th.name)}</b>
          <span>${esc(th.desc)}</span>
        </button>`).join('');

      const [resolvedA1, resolvedA2] = CD.resolveColors(state, layout);

      pane.innerHTML = `
        <div class="cardly-grp">
          <h3>Card Template Identity</h3>
          <p class="muted" style="font-size:12.5px;margin:-6px 0 12px">Each template provides a distinct structural layout, typography pairing, and color palette.</p>
          <div class="cardly-chips">${tplChips}</div>
        </div>

        <div class="cardly-grp">
          <h3>Layout Archetype Override</h3>
          <div class="c2-theme-grid">${themeCards}</div>
        </div>

        <div class="cardly-grp">
          <h3>Background &amp; Surface</h3>
          <div class="row">
            <div class="field">
              <label class="field__label">Surface Contrast</label>
              <select class="input" data-gstyle="surfaceMode">
                <option value="auto" ${g.surfaceMode === 'auto' ? 'selected' : ''}>Auto (Theme Adaptive)</option>
                <option value="dark" ${g.surfaceMode === 'dark' ? 'selected' : ''}>Dark Surface</option>
                <option value="light" ${g.surfaceMode === 'light' ? 'selected' : ''}>Light Surface</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label">Background Fill Mode</label>
              <select class="input" data-gstyle="bgMode">
                <option value="theme" ${g.bgMode === 'theme' ? 'selected' : ''}>Theme Ambient Glow</option>
                <option value="gradient" ${g.bgMode === 'gradient' ? 'selected' : ''}>Custom Gradient</option>
                <option value="solid" ${g.bgMode === 'solid' ? 'selected' : ''}>Solid Color</option>
                <option value="image" ${g.bgMode === 'image' ? 'selected' : ''}>Cover / Photo Backdrop</option>
              </select>
            </div>
          </div>

          ${g.bgMode === 'solid' ? `
          <div class="field mt-2">
            <label class="field__label">Solid Background Color</label>
            <input type="color" class="c2-color-inp" data-gstyle="bgSolid" value="${esc(g.bgSolid || '#0b1220')}">
          </div>` : ''}

          ${g.bgMode === 'gradient' ? `
          <div class="row mt-2">
            <div class="field"><label class="field__label">Gradient Start</label><input type="color" class="c2-color-inp" data-gstyle="bgGradFrom" value="${esc(g.bgGradFrom || resolvedA1)}"></div>
            <div class="field"><label class="field__label">Gradient End</label><input type="color" class="c2-color-inp" data-gstyle="bgGradTo" value="${esc(g.bgGradTo || resolvedA2)}"></div>
            <div class="field"><label class="field__label">Angle (${g.bgGradAngle}°)</label><input type="range" min="0" max="360" step="15" data-gstyle="bgGradAngle" value="${Number(g.bgGradAngle || 135)}"></div>
          </div>` : ''}

          ${g.bgMode === 'image' ? `
          <div class="field mt-2">
            <label class="field__label">Backdrop Scrim Darkness (${g.bgImageOpacity}%)</label>
            <input type="range" min="15" max="88" step="5" data-gstyle="bgImageOpacity" value="${Number(g.bgImageOpacity ?? 45)}">
          </div>` : ''}
        </div>

        <div class="cardly-grp">
          <h3>Typography, Colors &amp; Geometry</h3>
          <div class="row">
            <div class="field">
              <label class="field__label">Font Family</label>
              <select class="input" data-gstyle="fontFamily">
                ${Object.entries(CD.FONTS).map(([k, f]) => `<option value="${k}" ${g.fontFamily === k ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field__label">Avatar Shape</label>
              <select class="input" data-gstyle="avatarShape">
                <option value="auto" ${g.avatarShape === 'auto' ? 'selected' : ''}>Template Default</option>
                <option value="circle" ${g.avatarShape === 'circle' ? 'selected' : ''}>Circle</option>
                <option value="squircle" ${g.avatarShape === 'squircle' ? 'selected' : ''}>Squircle</option>
                <option value="rounded" ${g.avatarShape === 'rounded' ? 'selected' : ''}>Rounded Square</option>
              </select>
            </div>
          </div>

          <div class="row mt-2">
            <div class="field">
              <label class="field__label">Custom Accent Color</label>
              <div class="row" style="align-items:center">
                <input type="color" class="c2-color-inp" data-gstyle="accentColor" value="${esc(g.accentColor || resolvedA1)}">
                ${g.accentColor ? `<button type="button" class="btn btn--ghost btn--sm" id="cClearAccent">Reset</button>` : ''}
              </div>
            </div>
            <div class="field">
              <label class="field__label">Custom Text Color</label>
              <div class="row" style="align-items:center">
                <input type="color" class="c2-color-inp" data-gstyle="textColor" value="${esc(g.textColor || '#f8fafc')}">
                ${g.textColor ? `<button type="button" class="btn btn--ghost btn--sm" id="cClearText">Auto</button>` : ''}
              </div>
            </div>
          </div>

          <div class="row mt-2">
            <div class="field">
              <label class="field__label">Border Style</label>
              <select class="input" data-gstyle="borderStyle">
                <option value="subtle" ${g.borderStyle === 'subtle' ? 'selected' : ''}>Subtle Hairline</option>
                <option value="crisp" ${g.borderStyle === 'crisp' ? 'selected' : ''}>Crisp Frame</option>
                <option value="double" ${g.borderStyle === 'double' ? 'selected' : ''}>Double Executive</option>
                <option value="glow" ${g.borderStyle === 'glow' ? 'selected' : ''}>Accent Glow</option>
                <option value="none" ${g.borderStyle === 'none' ? 'selected' : ''}>Borderless</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label">Spacing Density</label>
              <select class="input" data-gstyle="spacing">
                <option value="compact" ${g.spacing === 'compact' ? 'selected' : ''}>Compact</option>
                <option value="comfortable" ${g.spacing === 'comfortable' ? 'selected' : ''}>Comfortable</option>
                <option value="spacious" ${g.spacing === 'spacious' ? 'selected' : ''}>Spacious</option>
              </select>
            </div>
          </div>

          <div class="field mt-2">
            <label class="field__label">Corner Radius (${g.borderRadius}px)</label>
            <input type="range" min="0" max="40" step="2" data-gstyle="borderRadius" value="${Number(g.borderRadius ?? 24)}">
          </div>

          <label class="c2-toggle mt-4" style="display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer">
            <input type="checkbox" id="cHideBranding" ${g.hideBranding && !brandingLocked() ? 'checked' : ''}>
            <span>Hide “Powered by Cardly”${brandingLocked() ? lockHtml() : ''}</span>
          </label>
        </div>`;

      pane.querySelectorAll('[data-theme-pick]').forEach(btn => {
        btn.addEventListener('click', () => {
          layout.themePreset = btn.getAttribute('data-theme-pick');
          markDirty();
          renderStyleTab(pane);
          renderLivePreview();
        });
      });

      pane.querySelector('#cHideBranding')?.addEventListener('change', (e) => {
        if (brandingLocked()) { e.target.checked = false; upsell('branding'); return; }
        layout.globalStyle.hideBranding = e.target.checked;
        markDirty();
        renderLivePreview();
      });

      pane.querySelectorAll('[data-tpl]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-tpl');
          if (k !== state.template && tplLocked(k)) { upsell('template'); return; }
          state.template = k;
          layout.themePreset = 'auto';
          markDirty();
          renderStyleTab(pane);
          renderLivePreview();
        });
      });

      pane.querySelectorAll('[data-gstyle]').forEach(el => {
        const key = el.getAttribute('data-gstyle');
        const evt = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(evt, () => {
          const val = el.type === 'range' ? Number(el.value) : el.value;
          layout.globalStyle[key] = val;
          markDirty();
          if (key === 'bgMode' || el.type === 'range') renderStyleTab(pane);
          renderLivePreview();
        });
      });

      pane.querySelector('#cClearAccent')?.addEventListener('click', () => {
        layout.globalStyle.accentColor = '';
        markDirty(); renderStyleTab(pane); renderLivePreview();
      });
      pane.querySelector('#cClearText')?.addEventListener('click', () => {
        layout.globalStyle.textColor = '';
        markDirty(); renderStyleTab(pane); renderLivePreview();
      });
    }

    /* ===================================================================
       TAB 3: Per-Dimension Layout, Positioning & Drag-and-Drop
       ================================================================ */
    function renderLayoutTab(pane) {
      const dimMeta = CD.DIMENSIONS[activeDim];
      const dc = layout.dimensions[activeDim];
      const isDefault = layout.defaultDimension === activeDim;
      const blockLabels = {
        identity: 'Identity Header (Avatar, Name, Role)',
        branding: 'Brand Footer',
        bio: 'Biography Quote',
        cta: 'Primary Save / Action Button',
        contact: 'Contact Info Pills',
        portfolio: 'Portfolio Link',
        links: 'Custom Action Links',
        socials: 'Social Media Row',
        skills: 'Skill Chips',
        gallery: 'Gallery Strip',
        qr: 'Scannable QR Tile',
      };

      const showLabels = [
        ['qr', 'QR Code'],
        ['badge', 'Verified Badge'],
        ['logo', 'Company Logo'],
        ['bio', 'Biography'],
        ['contact', 'Contact Details'],
        ['links', 'Custom Links'],
        ['socials', 'Social Icons'],
        ['skills', 'Skill Tags'],
        ['gallery', 'Photo Gallery'],
        ['portfolio', 'Portfolio'],
      ];

      pane.innerHTML = `
        <div class="cardly-grp">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px">
            <div>
              <h3 style="margin:0">${esc(dimMeta.name)} (${esc(dimMeta.ratio)})</h3>
              <p class="muted" style="font-size:12.5px;margin:2px 0 0">Customizations below apply specifically to this dimension.</p>
            </div>
            <button type="button" class="btn ${isDefault ? 'btn--ghost' : 'btn--primary'} btn--sm" id="cSetDefaultDim" ${isDefault ? 'disabled' : ''}>
              ${isDefault ? '★ Default Public View' : 'Set as Default View'}
            </button>
          </div>

          <div class="row mt-4">
            <div class="field">
              <label class="field__label">Composition Alignment</label>
              <select class="input" data-dstyle="align">
                <option value="left" ${dc.align === 'left' ? 'selected' : ''}>Left Aligned</option>
                <option value="center" ${dc.align === 'center' ? 'selected' : ''}>Centered</option>
                <option value="split" ${dc.align === 'split' ? 'selected' : ''}>Executive Split</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label">Typography Scale (${Math.round((dc.typeScale || 1) * 100)}%)</label>
              <input type="range" min="0.85" max="1.20" step="0.05" data-dstyle="typeScale" value="${Number(dc.typeScale || 1)}">
            </div>
          </div>

          <div class="row mt-2">
            <div class="field">
              <label class="field__label">Profile Photo Position</label>
              <select class="input" data-dstyle="photoPos">
                <option value="left" ${dc.photoPos === 'left' ? 'selected' : ''}>Left</option>
                <option value="center" ${dc.photoPos === 'center' ? 'selected' : ''}>Top / Center</option>
                <option value="right" ${dc.photoPos === 'right' ? 'selected' : ''}>Right</option>
                <option value="hidden" ${dc.photoPos === 'hidden' ? 'selected' : ''}>Hidden in this dimension</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label">Company Logo Position</label>
              <select class="input" data-dstyle="logoPos">
                <option value="top-right" ${dc.logoPos === 'top-right' ? 'selected' : ''}>Top Right</option>
                <option value="top-left" ${dc.logoPos === 'top-left' ? 'selected' : ''}>Top Left</option>
                <option value="inline" ${dc.logoPos === 'inline' ? 'selected' : ''}>Inline with Company</option>
                <option value="bottom-left" ${dc.logoPos === 'bottom-left' ? 'selected' : ''}>Bottom Left</option>
                <option value="hidden" ${dc.logoPos === 'hidden' ? 'selected' : ''}>Hidden</option>
              </select>
            </div>
          </div>
          <div class="field mt-2">
            <label class="field__label">Company Logo Scale (${Math.round((dc.logoScale || 1) * 100)}%)</label>
            <input type="range" min="0.7" max="1.4" step="0.05" data-dstyle="logoScale" value="${Number(dc.logoScale || 1)}">
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Elements Shown in ${esc(dimMeta.short)}</h3>
          <div class="cardly-toggles">
            ${showLabels.map(([k, lbl]) => `
              <label class="cardly-toggle">
                <input type="checkbox" data-dshow="${k}" ${dc.show[k] !== false ? 'checked' : ''}> ${lbl}
              </label>`).join('')}
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Block Order &amp; Positioning</h3>
          <p class="muted" style="font-size:12.5px;margin:-6px 0 12px">Drag rows to reorder, use Up/Down keyboard buttons, or drag elements directly on the preview canvas.</p>
          <ul class="c2-block-list" id="cBlockList">
            ${dc.blocks.map((bk, idx) => {
              const hasOffset = dc.offsets && dc.offsets[bk] && (dc.offsets[bk].x || dc.offsets[bk].y);
              return `
                <li class="c2-block-item" draggable="true" data-bidx="${idx}" data-bkey="${bk}">
                  <span class="c2-block-grip" aria-hidden="true">⋮⋮</span>
                  <span class="c2-block-name">${esc(blockLabels[bk] || bk)}</span>
                  <div class="c2-block-btns">
                    ${hasOffset ? `<button type="button" class="btn btn--ghost btn--sm" data-reset-offset="${bk}" title="Reset dragged offset" aria-label="Reset position of ${esc(blockLabels[bk] || bk)}">⟲</button>` : ''}
                    <button type="button" class="btn btn--ghost btn--sm" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move ${esc(blockLabels[bk] || bk)} up">↑</button>
                    <button type="button" class="btn btn--ghost btn--sm" data-move-down="${idx}" ${idx === dc.blocks.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(blockLabels[bk] || bk)} down">↓</button>
                  </div>
                </li>`;
            }).join('')}
          </ul>
        </div>

        <div class="cardly-grp" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center">
          <div>
            <h3 style="margin:0">Reset Layout</h3>
            <p class="muted" style="font-size:12.5px;margin:2px 0 0">Restore default composition without affecting your profile data.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn--ghost btn--sm" id="cResetCurrentDim">Reset ${esc(dimMeta.short)}</button>
            <button type="button" class="btn btn--ghost btn--sm" id="cResetAllDims">Reset All Dimensions</button>
          </div>
        </div>`;

      pane.querySelector('#cSetDefaultDim')?.addEventListener('click', () => {
        layout.defaultDimension = activeDim;
        markDirty();
        renderDimStrip();
        renderLayoutTab(pane);
        U.toast(`${dimMeta.name} set as default view`);
      });

      pane.querySelectorAll('[data-dstyle]').forEach(el => {
        const key = el.getAttribute('data-dstyle');
        const evt = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(evt, () => {
          dc[key] = el.type === 'range' ? Number(el.value) : el.value;
          if (activeDim === 'dual_16_10' && key === 'align') dc.frontAlign = dc.align;
          markDirty();
          if (el.type === 'range') renderLayoutTab(pane);
          renderLivePreview();
        });
      });

      pane.querySelectorAll('[data-dshow]').forEach(chk => {
        chk.addEventListener('change', () => {
          dc.show[chk.getAttribute('data-dshow')] = chk.checked;
          markDirty();
          renderLivePreview();
        });
      });

      // Accessible Up / Down / Reset Offset controls (WCAG 2.2 AA Dragging Alternative)
      const moveBlock = (from, to) => {
        if (to < 0 || to >= dc.blocks.length) return;
        const [item] = dc.blocks.splice(from, 1);
        dc.blocks.splice(to, 0, item);
        markDirty();
        renderLayoutTab(pane);
        renderLivePreview();
      };
      pane.querySelectorAll('[data-move-up]').forEach(b => b.addEventListener('click', () => moveBlock(+b.dataset.moveUp, +b.dataset.moveUp - 1)));
      pane.querySelectorAll('[data-move-down]').forEach(b => b.addEventListener('click', () => moveBlock(+b.dataset.moveDown, +b.dataset.moveDown + 1)));
      pane.querySelectorAll('[data-reset-offset]').forEach(b => b.addEventListener('click', () => {
        delete dc.offsets[b.dataset.resetOffset];
        markDirty();
        renderLayoutTab(pane);
        renderLivePreview();
      }));

      // HTML5 Drag-and-Drop reordering on the block list
      let dragIdx = null;
      pane.querySelectorAll('.c2-block-item').forEach(item => {
        item.addEventListener('dragstart', e => {
          dragIdx = +item.dataset.bidx;
          e.dataTransfer.effectAllowed = 'move';
        });
        item.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
        item.addEventListener('drop', e => {
          e.preventDefault();
          const targetIdx = +item.dataset.bidx;
          if (dragIdx !== null && dragIdx !== targetIdx) moveBlock(dragIdx, targetIdx);
          dragIdx = null;
        });
      });

      pane.querySelector('#cResetCurrentDim')?.addEventListener('click', async () => {
        const r = await post({ action: 'reset_layout', slug: BOOT.slug, token: BOOT.token, dimension: activeDim });
        if (r && r.ok && r.layout) layout = CD.normalizeLayout(r.layout);
        else layout.dimensions[activeDim] = CD.defaultDimConfig(activeDim);
        renderLayoutTab(pane);
        renderLivePreview();
        U.toast(`Reset ${dimMeta.short} layout`);
      });

      pane.querySelector('#cResetAllDims')?.addEventListener('click', async () => {
        if (!confirm('Reset all 6 dimensions and theme styling back to default? Your profile data will not be changed.')) return;
        const r = await post({ action: 'reset_layout', slug: BOOT.slug, token: BOOT.token });
        layout = (r && r.ok && r.layout) ? CD.normalizeLayout(r.layout) : CD.defaultLayout();
        renderDimStrip();
        renderLayoutTab(pane);
        renderLivePreview();
        U.toast('All dimension layouts reset');
      });
    }

    /* ===================================================================
       TAB 4: Card Analytics (Attempted vs Confirmed Saves, Dimensions, QR)
       ================================================================ */
    async function renderAnalyticsTab(pane) {
      pane.innerHTML = `<div class="cardly-grp"><div class="row"><div class="spinner"></div><span>Loading 30-day card analytics…</span></div></div>`;
      const r = await post({ action: 'card_analytics', slug: BOOT.slug, token: BOOT.token, days: '30' });
      if (!r || !r.ok || !r.analytics) {
        pane.innerHTML = `<div class="cardly-grp"><p class="muted">Analytics could not be loaded right now.</p></div>`;
        return;
      }
      const a = r.analytics;
      const dimEntries = Object.entries(a.dimensions || {});
      const saveAttemptEntries = Object.entries((a.save_attempts && a.save_attempts.by_method) || {});
      const saveConfEntries = Object.entries((a.save_confirmed && a.save_confirmed.by_method) || {});

      pane.innerHTML = `
        <div class="cardly-grp">
          <h3>30-Day Card Performance</h3>
          <p class="muted" style="font-size:12.5px;margin:-6px 0 14px">Privacy-first metrics. Attempted vs confirmed contact saves are tracked separately; zero visitor PII is logged.</p>
          <div class="c2-kpi-grid">
            <div class="c2-kpi"><b>${a.impressions}</b><span>Card Impressions</span></div>
            <div class="c2-kpi"><b>${a.qr_scans}</b><span>QR Code Scans</span></div>
            <div class="c2-kpi"><b>${a.save_attempts.total}</b><span>Save Attempts</span></div>
            <div class="c2-kpi c2-kpi--hi"><b>${a.save_confirmed.total}</b><span>Confirmed Saves</span></div>
            <div class="c2-kpi"><b>${a.vcf_downloads}</b><span>VCF Downloads</span></div>
            <div class="c2-kpi"><b>${a.social_clicks.total}</b><span>Link &amp; Social Clicks</span></div>
            <div class="c2-kpi"><b>${a.exports.total}</b><span>Card Exports</span></div>
            <div class="c2-kpi"><b>${a.shares.total}</b><span>Share Actions</span></div>
          </div>
        </div>

        <div class="cardly-grp">
          <h3>Views by Dimension</h3>
          ${dimEntries.length ? `<div class="c2-stat-rows">${dimEntries.map(([d, n]) => `
            <div class="c2-stat-row"><span>${esc((CD.DIMENSIONS[d] && CD.DIMENSIONS[d].name) || d)}</span><b>${n}</b></div>`).join('')}</div>`
            : `<p class="muted" style="font-size:13px">No dimension-specific views recorded yet.</p>`}
        </div>

        <div class="cardly-grp">
          <h3>Contact Saves Breakdown</h3>
          <div class="row" style="align-items:flex-start">
            <div style="flex:1">
              <strong style="font-size:13px">Save Attempts</strong>
              ${saveAttemptEntries.length ? `<div class="c2-stat-rows mt-2">${saveAttemptEntries.map(([m, n]) => `<div class="c2-stat-row"><span>${esc(m)}</span><b>${n}</b></div>`).join('')}</div>` : `<p class="muted" style="font-size:12.5px;margin-top:6px">None yet</p>`}
            </div>
            <div style="flex:1">
              <strong style="font-size:13px">Confirmed Saves (API/DB Verified)</strong>
              ${saveConfEntries.length ? `<div class="c2-stat-rows mt-2">${saveConfEntries.map(([m, n]) => `<div class="c2-stat-row"><span>${esc(m)}</span><b>${n}</b></div>`).join('')}</div>` : `<p class="muted" style="font-size:12.5px;margin-top:6px">None yet</p>`}
            </div>
          </div>
        </div>`;
    }

    /* ---- Top Bar Actions ---- */
    const copyEdit = () => U.copy(editUrl);
    root.querySelector('#cCopyEdit')?.addEventListener('click', copyEdit);
    root.querySelector('#cCopyEdit2')?.addEventListener('click', copyEdit);

    root.querySelector('#cOpenExport')?.addEventListener('click', () => {
      if (window.CardlyExport) {
        window.CardlyExport.openModal(state, layout, {
          dimension: activeDim,
          cardUrl: viewUrl,
          entitlements: ENT,
          onLocked: upsell,
          onTrack(type, sub) {
            fetch(`${BASE}/api/track.php?p=/${encodeURIComponent(BOOT.slug)}&cs=${encodeURIComponent(BOOT.slug)}&ct=${encodeURIComponent(type)}&csub=${encodeURIComponent(sub)}`, { method: 'POST', keepalive: true }).catch(() => {});
          },
        });
      }
    });

    root.querySelector('#cSave').addEventListener('click', async () => {
      const msg = root.querySelector('#cSaveMsg');
      msg.innerHTML = '<div class="row" style="margin-bottom:14px"><div class="spinner"></div><span>Saving &amp; publishing…</span></div>';
      const r = await post({
        action: 'save',
        slug: BOOT.slug,
        token: BOOT.token,
        card: JSON.stringify(state),
        layout: JSON.stringify(layout),
      });
      if (!r.ok) {
        msg.innerHTML = errHtml(r.error || 'Save failed.');
        if (r.upgrade) upsell(r.upgrade);
        return;
      }
      if (r.blocked) upsell(r.blocked);
      try { localStorage.removeItem(localDraftKey); } catch (e) {}
      if (draftStatusEl) draftStatusEl.textContent = 'Published ✓';
      if (draftBanner) draftBanner.hidden = true;
      msg.innerHTML = r.shared
        ? okHtml('Published! Your multi-dimensional card is live and shared.')
        : okHtml('Saved privately. Turn on “Share my card publicly” in Profile → Privacy when ready.');
      U.toast('Card published');
    });

    if (BOOT.editable === false) {
      const note = document.createElement('div');
      note.className = 'alert alert--warn';
      note.setAttribute('role', 'status');
      note.style.cssText = 'margin:0 0 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
      note.innerHTML = '<span>This card is read-only on the Free plan. Free includes 1 card. Pro gives you up to 5.</span> <button type="button" class="btn btn--sm btn--primary" id="cReadOnlyPro">See Pro</button>';
      root.prepend(note);
      note.querySelector('#cReadOnlyPro').addEventListener('click', () => upsell('card_limit'));
    }

    // Initial mount
    renderDimStrip();
    renderActiveTab();
    renderLivePreview();
  }

  /* ------------------------------------------------------------- Helpers */
  function normalizeCardState(c) {
    c = c || {};
    const baseSec = { about: true, contact: true, socials: true, skills: true, links: true, portfolio: true, gallery: true, map: true, qr: true };
    const baseCon = { phone: '', phone2: '', email: '', whatsapp: '', website: '', address: '' };
    const baseSoc = { linkedin: '', instagram: '', x: '', github: '', youtube: '', tiktok: '', facebook: '', spotify: '' };
    return {
      slug: c.slug || BOOT.slug || '',
      template: c.template || 'default',
      name: c.name || '',
      designation: c.designation || '',
      company: c.company || '',
      tagline: c.tagline || '',
      about: c.about || '',
      photo: c.photo || '',
      cover: c.cover || '',
      logo: c.logo || '',
      portfolio: c.portfolio || '',
      verified: !!c.verified,
      hideBranding: !!c.hideBranding,
      contact: Object.assign(baseCon, c.contact || {}),
      socials: Object.assign(baseSoc, c.socials || {}),
      skills: Array.isArray(c.skills) ? c.skills.slice() : [],
      links: Array.isArray(c.links) ? c.links.map(l => ({ label: l.label || '', url: l.url || '' })) : [],
      gallery: Array.isArray(c.gallery) ? c.gallery.slice() : [],
      sections: Object.assign(baseSec, c.sections || {}),
      shared: c.shared !== false,
      discoverable: c.discoverable !== false,
    };
  }

  function setPath(o, path, v) {
    const p = path.split('.');
    let x = o;
    while (p.length > 1) x = x[p.shift()];
    x[p[0]] = v;
  }

  function errHtml(m) { return `<div class="notice notice--error" style="margin-bottom:14px">${esc(m)}</div>`; }
  function okHtml(m) { return `<div class="notice notice--success" style="margin-bottom:14px">${esc(m)}</div>`; }
})();
