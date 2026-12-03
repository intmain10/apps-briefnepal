/* =========================================================================
   Cardly 2.0 — Platform-Aware Smart Save to Contacts & Mutual Exchange UI
   Respects browser security boundaries:
   - Feature-first platform detection (Native bridges, PWA, iOS Safari,
     Android Chrome, Desktop)
   - Never simulates saves or claims a .vcf download is a confirmed save
   - Google People API OAuth 2.0 (COOP-safe BroadcastChannel + redirect)
   - Authenticated Cardly Contacts save + 1-tap Mutual Card Exchange
   ========================================================================= */
(function () {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /** Feature-first platform & capability detector. */
  function detectPlatform() {
    const nav = window.navigator || {};
    const ua = nav.userAgent || '';
    const uad = nav.userAgentData || null;

    // 1. Native application bridge detection (WKWebView, Android WebView, Capacitor)
    let nativeBridge = null;
    if (window.CardlyNative && typeof window.CardlyNative.saveContact === 'function') {
      nativeBridge = 'cardly-native';
    } else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cardlyContacts) {
      nativeBridge = 'ios-wkwebview';
    } else if (window.AndroidCardly && typeof window.AndroidCardly.insertContact === 'function') {
      nativeBridge = 'android-webview';
    } else if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Contacts) {
      nativeBridge = 'capacitor';
    }

    // 2. PWA standalone mode
    const isPWA = Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      nav.standalone === true
    );

    // 3. OS & browser environment
    const platStr = (uad && uad.platform ? uad.platform : (nav.platform || '')).toLowerCase();
    const isTouch = (nav.maxTouchPoints || 0) > 0;
    const isIOS = /iphone|ipad|ipod/i.test(ua) || (platStr.includes('mac') && isTouch && (nav.maxTouchPoints || 0) > 1);
    const isAndroid = platStr.includes('android') || /android/i.test(ua);
    const isMobile = (uad && typeof uad.mobile === 'boolean') ? uad.mobile : (isIOS || isAndroid);

    const isInApp = /FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|TikTok/i.test(ua);
    const isCriOS = /CriOS/i.test(ua);
    const isFxiOS = /FxiOS/i.test(ua);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);

    return {
      nativeBridge,
      isPWA,
      isIOS,
      isAndroid,
      isMobile,
      isInApp,
      isIOSSafari: isIOS && isSafari && !isInApp && !isCriOS && !isFxiOS,
      isAndroidChrome: isAndroid && /Chrome/i.test(ua) && !isInApp,
      canShare: typeof nav.share === 'function',
    };
  }

  /** Invoke native iOS/Android bridge if running inside an authorized native app wrapper. */
  async function invokeNativeBridge(env, contactData) {
    if (env.nativeBridge === 'cardly-native') {
      return await window.CardlyNative.saveContact(contactData);
    }
    if (env.nativeBridge === 'capacitor') {
      const perm = await window.Capacitor.Plugins.Contacts.requestPermissions();
      if (!perm || (perm.contacts !== 'granted' && perm.contacts !== 'limited')) {
        return { ok: false, denied: true, error: 'Contacts permission was denied on your device.' };
      }
      await window.Capacitor.Plugins.Contacts.createContact({ contact: contactData });
      return { ok: true, confirmed: true };
    }
    if (env.nativeBridge === 'android-webview') {
      const ok = window.AndroidCardly.insertContact(JSON.stringify(contactData));
      return ok ? { ok: true, openedNativeUi: true } : { ok: false, error: 'Could not open Android Contacts.' };
    }
    if (env.nativeBridge === 'ios-wkwebview') {
      return await new Promise(resolve => {
        const cbName = '__cardlyIosContactCb_' + Date.now();
        window[cbName] = res => { delete window[cbName]; resolve(res || { ok: false }); };
        window.webkit.messageHandlers.cardlyContacts.postMessage({ contact: contactData, callback: cbName });
        setTimeout(() => {
          if (window[cbName]) { delete window[cbName]; resolve({ ok: false, error: 'Native Contacts timed out.' }); }
        }, 15000);
      });
    }
    return { ok: false };
  }

  function trackBeacon(base, slug, type, sub) {
    if (!slug) return;
    const u = `${base}/api/track.php?p=/${encodeURIComponent(slug)}&cs=${encodeURIComponent(slug)}&ct=${encodeURIComponent(type)}&csub=${encodeURIComponent(sub || '')}`;
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(u);
      else fetch(u, { method: 'POST', keepalive: true }).catch(() => {});
    } catch (e) {}
  }

  async function postForm(url, csrf, params) {
    const body = new URLSearchParams();
    body.set('csrf_token', csrf);
    Object.entries(params).forEach(([k, v]) => body.set(k, v));
    const r = await fetch(url, { method: 'POST', body });
    return r.json();
  }

  /**
   * Mount Smart Save Contact interactive UI into `container` (inline or modal).
   * @param {HTMLElement} container
   * @param {object} cfg {
   *   base, cardlyBase, csrf, slug, k, vcfUrl, card,
   *   googleEnabled, googleAuthorized,
   *   accountsEnabled, isLoggedIn, alreadyInCardly, mySharedCards: [{slug,name}],
   *   isModal, onClose
   * }
   */
  function mount(container, cfg) {
    if (!container) return;
    const env = detectPlatform();
    const base = cfg.base || window.OMNITOOLS_BASE || '';
    const cb = cfg.cardlyBase || (base + '/cardly');
    const card = cfg.card || {};
    const firstName = (card.name || cfg.slug || 'Contact').trim().split(/\s+/)[0];

    let statusState = null; // { kind: 'ok'|'warn'|'err', html: '' }
    let busyAction = '';
    let googleAuthed = !!cfg.googleAuthorized;
    let savedInCardly = !!cfg.alreadyInCardly;
    let showNoteBox = false;
    let showExchangeBox = false;

    // Handle redirect return from Google OAuth (`?gc=authorized` or `?gc=denied`)
    const params = new URLSearchParams(location.search);
    if (params.get('gc') === 'denied') {
      statusState = {
        kind: 'err',
        html: `${esc(params.get('gc_err') || 'Google Contacts authorization was cancelled.')} You can retry or download the contact file below.`,
      };
    }

    function setStatus(kind, html) {
      statusState = kind ? { kind, html } : null;
      draw();
    }

    function phoneSaveMeta() {
      if (env.nativeBridge) {
        return {
          show: true,
          title: 'Save to Phone Contacts',
          sub: 'Opens your native Contacts store with all fields prepopulated',
          mode: 'native_bridge',
        };
      }
      if (env.isIOS) {
        return {
          show: true,
          title: env.isIOSSafari ? 'Save to Apple Contacts' : 'Open in iPhone Contacts',
          sub: env.isIOSSafari
            ? 'Opens the native iOS Contacts card in one tap — tap Save to confirm'
            : 'Opens a compatible vCard for Apple Contacts (with file fallback)',
          mode: 'ios_vcf',
        };
      }
      if (env.isAndroid) {
        return {
          show: true,
          title: 'Save to Phone Contacts',
          sub: 'Hands a rich vCard to your Android Contacts app to confirm & save',
          mode: 'android_vcf',
        };
      }
      return { show: false };
    }

    async function doPhoneSave() {
      const meta = phoneSaveMeta();
      if (meta.mode === 'native_bridge') {
        busyAction = 'phone';
        draw();
        trackBeacon(base, cfg.slug, 'save_attempt', 'native_bridge');
        try {
          const res = await invokeNativeBridge(env, card);
          busyAction = '';
          if (res && res.ok) {
            if (res.confirmed) {
              trackBeacon(base, cfg.slug, 'save_confirmed', 'native_bridge');
              setStatus('ok', `<b>Saved to Contacts ✓</b><br>${esc(card.name || firstName)} was added to your device contacts.`);
            } else {
              setStatus('ok', `<b>Contacts App Opened</b><br>Confirm saving ${esc(firstName)} in your Contacts screen.`);
            }
          } else {
            setStatus('err', `${esc((res && res.error) || 'Could not access native Contacts.')} Use Download Contact File (.vcf) below instead.`);
          }
        } catch (e) {
          busyAction = '';
          setStatus('err', 'Permission denied or native Contacts unavailable. Use Download Contact File (.vcf) below.');
        }
        return;
      }

      if (meta.mode === 'ios_vcf') {
        trackBeacon(base, cfg.slug, 'save_attempt', 'phone_ios_inline');
        const target = cfg.vcfUrl + '&inline=1';
        setStatus('ok', `<b>Opening Apple Contacts…</b><br>Tap <b>Create New Contact</b> or <b>Save</b> in the Contacts sheet. Having trouble in an in-app browser? <a href="${esc(cfg.vcfUrl)}" download style="text-decoration:underline;font-weight:700">Download .vcf file</a>.`);
        window.location.href = target;
        return;
      }

      if (meta.mode === 'android_vcf') {
        trackBeacon(base, cfg.slug, 'save_attempt', 'phone_android_vcf');
        const target = cfg.vcfUrl + '&inline=1&mime=xvcard';
        setStatus('ok', `<b>Contact Ready for Android Contacts</b><br>Tap <b>Open</b> on the prompt to import ${esc(firstName)} into your Phone Contacts.`);
        window.location.href = target;
      }
    }

    async function doGoogleSave(forceDuplicate) {
      if (!cfg.googleEnabled) return;
      busyAction = 'google';
      draw();
      try {
        const res = await postForm(base + '/api/google-contacts.php', cfg.csrf, {
          action: 'save',
          slug: cfg.slug,
          k: cfg.k || '',
          force: forceDuplicate ? '1' : '0',
        });

        if (res && res.ok && res.confirmed) {
          busyAction = '';
          googleAuthed = true;
          setStatus('ok', `<b>Saved to Google Contacts ✓</b><br>${esc(card.name || firstName)} has been confirmed saved to your Google Contacts.`);
          return;
        }

        if (res && res.duplicate) {
          busyAction = '';
          googleAuthed = true;
          statusState = {
            kind: 'warn',
            html: `<b>Already in your Google Contacts</b><br>We found an existing contact for ${esc(card.name || firstName)} so we didn’t create a duplicate. <button type="button" class="c2-inline-act" id="c2ForceGoogle">Save a new copy anyway</button>`,
          };
          draw();
          return;
        }

        if (res && res.needsAuth) {
          startGoogleOAuth();
          return;
        }

        busyAction = '';
        setStatus('err', `${esc((res && res.error) || 'Could not save to Google Contacts.')} <button type="button" class="c2-inline-act" id="c2RetryGoogle">Retry</button>`);
      } catch (e) {
        busyAction = '';
        setStatus('err', `Network error while contacting Google Contacts. <button type="button" class="c2-inline-act" id="c2RetryGoogle">Retry</button>`);
      }
    }

    function startGoogleOAuth() {
      trackBeacon(base, cfg.slug, 'save_attempt', 'google_contacts');
      // Mobile or in-app browsers use full-page redirect to avoid popup blockers
      if (env.isMobile || env.isInApp) {
        const redirUrl = `${base}/api/google-contacts.php?action=auth&mode=redirect&slug=${encodeURIComponent(cfg.slug)}${cfg.k ? '&k=' + encodeURIComponent(cfg.k) : ''}`;
        window.location.href = redirUrl;
        return;
      }

      const popupUrl = `${base}/api/google-contacts.php?action=auth&mode=popup&slug=${encodeURIComponent(cfg.slug)}${cfg.k ? '&k=' + encodeURIComponent(cfg.k) : ''}`;
      const w = 520, h = 640;
      const left = Math.round(window.screenX + (window.outerWidth - w) / 2);
      const top = Math.round(window.screenY + (window.outerHeight - h) / 2);
      const popup = window.open(popupUrl, 'cardlyGoogleContacts', `width=${w},height=${h},left=${left},top=${top}`);

      if (!popup) {
        // Popup blocked → fall back smoothly to redirect flow!
        window.location.href = popupUrl.replace('mode=popup', 'mode=redirect');
        return;
      }

      busyAction = 'google_auth';
      setStatus('warn', '<b>Waiting for Google authorization…</b><br>Approve Contacts access in the Google window to finish saving.');

      let settled = false;
      let bc = null;
      const cleanup = () => {
        settled = true;
        if (bc) { try { bc.close(); } catch (e) {} }
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('message', onMsg);
        clearInterval(pollTimer);
      };

      const handleResult = data => {
        if (settled || !data || data.type !== 'cardly-gc-auth') return;
        cleanup();
        if (data.ok) {
          googleAuthed = true;
          doGoogleSave(false);
        } else {
          busyAction = '';
          setStatus('err', `${esc(data.error || 'Google Contacts authorization was cancelled.')} <button type="button" class="c2-inline-act" id="c2RetryGoogle">Try Again</button>`);
        }
      };

      function onMsg(e) {
        if (e.origin === window.location.origin) handleResult(e.data);
      }
      function onStorage(e) {
        if (e.key === 'cardly_gc_event' && e.newValue) {
          try { handleResult(JSON.parse(e.newValue)); } catch (_) {}
        }
      }

      if (window.BroadcastChannel) {
        bc = new BroadcastChannel('cardly_gc_channel');
        bc.onmessage = e => handleResult(e.data);
      }
      window.addEventListener('message', onMsg);
      window.addEventListener('storage', onStorage);

      const pollTimer = setInterval(() => {
        try {
          if (popup.closed && !settled) {
            setTimeout(() => {
              if (!settled) {
                cleanup();
                busyAction = '';
                setStatus('warn', 'Authorization window closed before finishing. <button type="button" class="c2-inline-act" id="c2RetryGoogle">Authorize Again</button>');
              }
            }, 500);
          }
        } catch (e) {}
      }, 700);
    }

    async function doCardlySave(notes, metContext) {
      if (!cfg.isLoggedIn) {
        const nextPath = `/cardly/${cfg.slug}/contact?autosave_cardly=1`;
        window.location.href = `${cb}/login?next=${encodeURIComponent(nextPath)}`;
        return;
      }
      busyAction = 'cardly';
      draw();
      try {
        const res = await postForm(base + '/api/cardly-contacts.php', cfg.csrf, {
          action: 'save',
          slug: cfg.slug,
          notes: notes || '',
          metContext: metContext || '',
        });
        busyAction = '';
        if (res && res.ok) {
          savedInCardly = true;
          showNoteBox = false;
          const hasMyCards = Array.isArray(cfg.mySharedCards) && cfg.mySharedCards.length > 0;
          setStatus(
            'ok',
            `<b>${res.alreadySaved ? 'Already in your Cardly Contacts ✓' : 'Saved to Cardly Contacts ✓'}</b><br>`
            + `<a href="${esc(cb + '/contacts')}" style="text-decoration:underline;font-weight:700">Open Cardly Contacts Dashboard →</a>`
            + (hasMyCards ? ` · <button type="button" class="c2-inline-act" id="c2OpenExchange">Exchange your card back</button>` : '')
          );
        } else {
          setStatus('err', esc((res && res.error) || 'Could not save to Cardly Contacts.'));
        }
      } catch (e) {
        busyAction = '';
        setStatus('err', 'Network error while saving to Cardly Contacts.');
      }
    }

    async function doSendExchange(senderSlug, msg) {
      busyAction = 'exchange';
      draw();
      try {
        const res = await postForm(base + '/api/cardly-contacts.php', cfg.csrf, {
          action: 'exchange_send',
          senderSlug,
          recipientSlug: cfg.slug,
          message: msg || '',
        });
        busyAction = '';
        if (res && res.ok) {
          showExchangeBox = false;
          savedInCardly = true;
          setStatus('ok', `<b>Card Exchanged ✓</b><br>${esc(res.message || 'Your card was sent and recipient saved to your contacts.')}`);
        } else {
          setStatus('err', esc((res && res.error) || 'Could not exchange card.'));
        }
      } catch (e) {
        busyAction = '';
        setStatus('err', 'Network error while sending card exchange.');
      }
    }

    function draw() {
      const phoneMeta = phoneSaveMeta();
      const myCards = Array.isArray(cfg.mySharedCards) ? cfg.mySharedCards : [];

      const innerHtml = `
        ${statusState ? `<div class="c2-status-banner c2-status-banner--${statusState.kind}" role="status">${statusState.html}</div>` : ''}

        <div class="c2-save-list">
          ${phoneMeta.show ? `
            <button type="button" class="c2-save-opt c2-save-opt--primary" id="c2ActPhone" ${busyAction ? 'disabled' : ''}>
              <span class="c2-save-ic">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></svg>
              </span>
              <span class="c2-save-tx">
                <b>${busyAction === 'phone' ? 'Opening Contacts…' : esc(phoneMeta.title)}</b>
                <small>${esc(phoneMeta.sub)}</small>
              </span>
            </button>` : ''}

          ${cfg.googleEnabled ? `
            <button type="button" class="c2-save-opt ${!phoneMeta.show ? 'c2-save-opt--primary' : ''}" id="c2ActGoogle" ${busyAction ? 'disabled' : ''}>
              <span class="c2-save-ic">
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
              </span>
              <span class="c2-save-tx">
                <b>${busyAction === 'google' || busyAction === 'google_auth' ? 'Connecting to Google Contacts…' : 'Save to Google Contacts'}</b>
                <small>${googleAuthed ? 'Connected · Saves directly to your Google Contacts cloud' : 'Syncs across Android, Gmail &amp; web (asks permission once)'}</small>
              </span>
            </button>` : ''}

          ${cfg.accountsEnabled ? `
            <button type="button" class="c2-save-opt" id="c2ActCardly" ${busyAction ? 'disabled' : ''}>
              <span class="c2-save-ic">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>
              </span>
              <span class="c2-save-tx">
                <b>${busyAction === 'cardly' ? 'Saving to Cardly…' : (savedInCardly ? 'Saved in Cardly Contacts ✓' : 'Save to Cardly Contacts')}</b>
                <small>${cfg.isLoggedIn ? 'Keep in your Cardly dashboard with private notes &amp; groups' : 'Sign in to save to your Cardly network &amp; exchange cards'}</small>
              </span>
            </button>` : ''}

          ${(cfg.isLoggedIn && myCards.length > 0) ? `
            <button type="button" class="c2-save-opt" id="c2ToggleExchange" ${busyAction ? 'disabled' : ''}>
              <span class="c2-save-ic">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2.1l4 4-4 4"/><path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4"/><path d="M21 11.8v2a4 4 0 0 1-4 4H4.2"/></svg>
              </span>
              <span class="c2-save-tx">
                <b>Exchange Digital Business Card</b>
                <small>Share your Cardly profile back with ${esc(firstName)} in one tap</small>
              </span>
            </button>` : ''}

          <a class="c2-save-opt" id="c2ActVcf" href="${esc(cfg.vcfUrl)}" download>
            <span class="c2-save-ic">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>
            </span>
            <span class="c2-save-tx">
              <b>Download Contact File (.vcf)</b>
              <small>Universal vCard 3.0 file · No account required</small>
            </span>
          </a>
        </div>

        ${showNoteBox ? `
          <div style="margin-top:12px;padding:14px;border-radius:14px;background:rgba(148,163,184,0.08);border:1px solid rgba(148,163,184,0.2)">
            <label class="c2-label">Optional Private Note &amp; Context</label>
            <input id="c2MetInp" class="input" placeholder="Where we met (e.g. Product Summit)" maxlength="140" style="margin-bottom:8px;width:100%">
            <textarea id="c2NoteInp" class="textarea" placeholder="Private note (only visible to you)…" maxlength="800" style="min-height:64px;width:100%;margin-bottom:8px"></textarea>
            <button type="button" class="c2-btn-primary" id="c2ConfirmCardlySave">Confirm Save to Cardly Contacts</button>
          </div>` : ''}

        ${showExchangeBox ? `
          <div style="margin-top:12px;padding:14px;border-radius:14px;background:rgba(148,163,184,0.08);border:1px solid rgba(148,163,184,0.2)">
            <label class="c2-label">Send Your Card to ${esc(firstName)}</label>
            <select id="c2MyCardSel" class="input" style="width:100%;margin-bottom:8px">
              ${myCards.map(mc => `<option value="${esc(mc.slug)}">${esc(mc.name || mc.slug)} (/${esc(mc.slug)})</option>`).join('')}
            </select>
            <input id="c2ExMsg" class="input" placeholder="Short note (e.g. Great connecting today!)" maxlength="240" style="width:100%;margin-bottom:8px">
            <button type="button" class="c2-btn-primary" id="c2ConfirmExchange">${busyAction === 'exchange' ? 'Sending…' : 'Send Card &amp; Save Contact'}</button>
          </div>` : ''}`;

      if (cfg.isModal) {
        container.innerHTML = `
          <div class="c2-modal">
            <div class="c2-modal__head">
              <div>
                <h3>Save ${esc(card.name || firstName)}</h3>
                <p class="c2-modal__sub">Choose the fastest way to add to your contacts</p>
              </div>
              <button type="button" class="c2-modal__close" data-close aria-label="Close">✕</button>
            </div>
            ${innerHtml}
          </div>`;
        container.querySelector('[data-close]')?.addEventListener('click', () => cfg.onClose && cfg.onClose());
      } else {
        container.innerHTML = innerHtml;
      }

      // Bind handlers
      container.querySelector('#c2ActPhone')?.addEventListener('click', doPhoneSave);
      container.querySelector('#c2ActGoogle')?.addEventListener('click', () => {
        if (googleAuthed) doGoogleSave(false);
        else startGoogleOAuth();
      });
      container.querySelector('#c2RetryGoogle')?.addEventListener('click', () => startGoogleOAuth());
      container.querySelector('#c2ForceGoogle')?.addEventListener('click', () => doGoogleSave(true));

      container.querySelector('#c2ActCardly')?.addEventListener('click', () => {
        if (!cfg.isLoggedIn) {
          doCardlySave('', '');
        } else if (!savedInCardly && !showNoteBox) {
          showNoteBox = true;
          showExchangeBox = false;
          draw();
        } else {
          doCardlySave('', '');
        }
      });

      container.querySelector('#c2ConfirmCardlySave')?.addEventListener('click', () => {
        const met = container.querySelector('#c2MetInp')?.value || '';
        const note = container.querySelector('#c2NoteInp')?.value || '';
        doCardlySave(note, met);
      });

      const openEx = () => { showExchangeBox = !showExchangeBox; showNoteBox = false; draw(); };
      container.querySelector('#c2ToggleExchange')?.addEventListener('click', openEx);
      container.querySelector('#c2OpenExchange')?.addEventListener('click', openEx);
      container.querySelector('#c2ConfirmExchange')?.addEventListener('click', () => {
        const sel = container.querySelector('#c2MyCardSel')?.value || (myCards[0] && myCards[0].slug);
        const msg = container.querySelector('#c2ExMsg')?.value || '';
        if (sel) doSendExchange(sel, msg);
      });

      container.querySelector('#c2ActVcf')?.addEventListener('click', () => {
        trackBeacon(base, cfg.slug, 'save_attempt', 'vcf_download');
        setTimeout(() => {
          setStatus('ok', `<b>Contact File Downloaded (.vcf)</b><br>Open the downloaded file to import ${esc(firstName)} into your address book.`);
        }, 250);
      });
    }

    draw();

    // Auto-complete post-redirect actions if requested
    if (params.get('gc') === 'authorized') {
      history.replaceState(null, '', location.pathname);
      googleAuthed = true;
      doGoogleSave(false);
    } else if (params.get('autosave_cardly') === '1' && cfg.isLoggedIn) {
      history.replaceState(null, '', location.pathname);
      doCardlySave('', '');
    }
  }

  /** Open Smart Save Contact as a modal overlay on the Public Card Page. */
  function openSheet(cfg) {
    const existing = document.getElementById('cardlySmartSaveModal');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'cardlySmartSaveModal';
    backdrop.className = 'c2-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Save Contact');

    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onKey);

    mount(backdrop, Object.assign({}, cfg, { isModal: true, onClose: close }));
    document.body.appendChild(backdrop);
    const firstBtn = backdrop.querySelector('button, a');
    if (firstBtn) firstBtn.focus();
  }

  window.CardlySmartSave = {
    detectPlatform,
    mount,
    openSheet,
  };
})();
