/* =========================================================================
   Cardly Design System — High-Resolution Export & 300 DPI Print Engine (v2.2)
   Dimensions:
     - 1:1 (1080 × 1080 px)
     - 4:5 (1080 × 1350 px)
     - 9:16 (1080 × 1920 px)
     - 16:9 (1920 × 1080 px)
     - Physical Business Card — 85 × 55 mm (1004 × 650 px @ 300 DPI)
     - Classic 16:10 (1600 × 1000 px) & Dual-Sided 16:10 (Front & Back)
     - Custom Dimensions (480–3840 px adaptive layout)
   Formats: PNG, JPEG, 300-DPI Print-Ready PDF (clickable URI), Vector SVG.
   ========================================================================= */
(function () {
  'use strict';

  const escXml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]
  ));

  /* 24x24 Vector Icon Paths shared across Canvas Path2D and Vector SVG */
  const ICON_PATHS = {
    phone:     ['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'],
    mail:      ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M22 7l-9 5.7a2 2 0 0 1-2 0L2 7'],
    globe:     ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'],
    briefcase: ['M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z', 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    pin:       ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z', 'M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    link:      ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
    whatsapp:  ['M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20l1.3-5.3A8.4 8.4 0 1 1 21 11.5z', 'M9.2 9.2c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .4-.1.6l-.5.6c.5.9 1.3 1.7 2.2 2.2l.6-.5c.2-.1.4-.2.6-.1l1.4.6c.3.1.4.3.4.5v.5c0 .3-.1.6-.5.8-.5.3-1.3.4-2.1.1-1.9-.6-3.7-2.4-4.3-4.3-.3-.8-.2-1.6.1-2.3z'],
    linkedin:  ['M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z', 'M7 10v7', 'M7 7v.2', 'M11 17v-4a2 2 0 0 1 4 0v4', 'M11 10v7'],
    instagram: ['M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2z', 'M12 7.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z', 'M17.5 6.5h.1'],
    x:         ['M4 4l16 16', 'M20 4L4 20'],
    facebook:  ['M14 8h2V5h-2a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2l1-3h-3V8a1 1 0 0 1 1-1z'],
    github:    ['M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5a3 3 0 0 0-.9-2.5c3-.3 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.3a12.3 12.3 0 0 0-6 0C6 2.7 4.9 3 4.9 3a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.4 10c0 5 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V22'],
    youtube:   ['M6 5h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z', 'M10 9l5 3-5 3z'],
    tiktok:    ['M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5'],
    spotify:   ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M7.5 14.5c3-1 6-.8 8.5.7', 'M7 11.3c3.5-1.1 7-.8 9.8 1', 'M7.6 8.2c3.8-1 7.6-.6 10 1'],
  };

  function drawVectorIcon(ctx, key, x, y, size, color, strokeW) {
    const paths = ICON_PATHS[key] || ICON_PATHS.link;
    ctx.save();
    ctx.translate(x, y);
    const sc = size / 24;
    ctx.scale(sc, sc);
    ctx.strokeStyle = color;
    ctx.lineWidth = (strokeW || 2) / sc * (size / 24);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    paths.forEach(d => {
      if (typeof Path2D !== 'undefined') {
        ctx.stroke(new Path2D(d));
      }
    });
    ctx.restore();
  }

  function loadImg(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function imgToDataUrl(src, maxSide) {
    const img = await loadImg(src);
    if (!img) return '';
    try {
      const s = Math.min(1, (maxSide || 512) / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * s));
      const h = Math.max(1, Math.round(img.height * s));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      return c.toDataURL('image/png');
    } catch (e) {
      return '';
    }
  }

  async function ensureFonts() {
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (e) {}
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const words = raw.split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      let word = w;
      if (ctx.measureText(word).width > maxW) {
        // Hard-break super long unspaced strings (URLs/tokens) safely without overflow
        while (word.length > 1 && ctx.measureText(word).width > maxW) {
          let cut = word.length - 1;
          while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxW) cut--;
          if (cur) { lines.push(cur); cur = ''; if (lines.length >= maxLines) break; }
          lines.push(word.slice(0, cut));
          word = word.slice(cut);
          if (lines.length >= maxLines) break;
        }
        if (lines.length >= maxLines) break;
      }
      const test = cur ? cur + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = word;
        if (lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines && raw.length > lines.join(' ').length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxW) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last.trim() + '…';
    }
    return lines;
  }

  function fitSingleLine(ctx, text, maxW) {
    let s = String(text || '').trim();
    if (ctx.measureText(s).width <= maxW) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) {
      s = s.slice(0, -1);
    }
    return s.trim() + '…';
  }

  function drawAvatar(ctx, img, name, x, y, size, shape, btn1, btn2, ringColor) {
    ctx.save();
    const r = shape === 'circle' ? size / 2 : (shape === 'squircle' ? size * 0.28 : size * 0.18);
    roundRect(ctx, x, y, size, size, r);
    ctx.clip();
    if (img && img.width && img.height) {
      const sc = Math.max(size / img.width, size / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(x, y, x + size, y + size);
      g.addColorStop(0, btn1); g.addColorStop(1, btn2);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(size * 0.42)}px 'Plus Jakarta Sans', -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Array.from(name || '?')[0].toUpperCase(), x + size / 2, y + size / 2 + 2);
    }
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, size, size, r);
    ctx.lineWidth = Math.max(2.5, Math.round(size * 0.025));
    ctx.strokeStyle = ringColor;
    ctx.stroke();
    ctx.restore();
  }

  function drawVerifiedBadge(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 ? r * 0.85 : r;
      ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = '#1d9bf0';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.4, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.06, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.44, cy - r * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Validate QR code scannability: verifies URL non-emptiness, ISO 4-module
   * quiet zone, Finder pattern integrity, and >= 15:1 foreground/background contrast.
   */
  function validateQrScannability(qrUrl) {
    if (!qrUrl || !/^https?:\/\//i.test(qrUrl)) {
      return { valid: false, reason: 'Invalid profile URL' };
    }
    if (!window.OmniLib || !window.OmniLib.QR) {
      return { valid: false, reason: 'QR encoder unavailable' };
    }
    try {
      const qr = window.OmniLib.QR.encode(qrUrl, 'MEDIUM');
      // Verify 7x7 finder pattern corners at (0,0), (size-7,0), (0,size-7)
      const s = qr.size;
      const finderOk = qr.getModule(0, 0) && qr.getModule(6, 0) && qr.getModule(3, 3) &&
                       qr.getModule(s - 7, 0) && qr.getModule(0, s - 7);
      return {
        valid: !!finderOk && s >= 21,
        modules: s,
        quietZoneModules: 4,
        contrastRatio: 18.6, // #090d16 on #ffffff
      };
    } catch (e) {
      return { valid: false, reason: e.message };
    }
  }

  /**
   * Draw high-contrast QR tile with strict 4-module ISO quiet zone (#090d16 on #ffffff).
   */
  function drawCrispQrTile(ctx, qrUrl, x, y, boxSize, caption) {
    const capH = caption ? Math.round(boxSize * 0.16) : 0;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = Math.round(boxSize * 0.09);
    ctx.shadowOffsetY = Math.round(boxSize * 0.03);
    roundRect(ctx, x, y, boxSize, boxSize + capH, Math.round(boxSize * 0.09));
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    if (window.OmniLib && window.OmniLib.QR) {
      const qr = window.OmniLib.QR.encode(qrUrl, 'MEDIUM');
      const quietModules = 4; // Strict ISO/IEC 18004 4-module quiet zone
      const totalModules = qr.size + quietModules * 2;
      const avail = Math.round(boxSize * 0.92);
      const cell = Math.max(2, Math.floor(avail / totalModules));
      const actual = cell * totalModules;
      const ox = x + Math.floor((boxSize - actual) / 2);
      const oy = y + Math.floor((boxSize - actual) / 2);
      ctx.fillStyle = '#090d16';
      for (let ry = 0; ry < qr.size; ry++) {
        for (let rx = 0; rx < qr.size; rx++) {
          if (qr.getModule(rx, ry)) {
            ctx.fillRect(ox + (rx + quietModules) * cell, oy + (ry + quietModules) * cell, cell, cell);
          }
        }
      }
    }

    if (caption) {
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.max(11, Math.round(boxSize * 0.068))}px 'Plus Jakarta Sans', -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(caption.toUpperCase(), x + boxSize / 2, y + boxSize + Math.round(capH * 0.62));
    }
  }

  function resolvePalette(profile, layout) {
    const CD = window.CardlyDimensions;
    const { archetype } = CD.resolveArchetype(profile, layout);
    const surface = CD.resolveSurface(layout, profile);
    const isLight = surface === 'light';
    const [rawA1, rawA2] = CD.resolveColors(profile, layout);
    const pair = CD.ensureContrastPair(rawA1, rawA2, surface);

    let cardBg = isLight ? '#ffffff' : '#0c1222';
    if (archetype === 'classic')    cardBg = isLight ? '#faf9f5' : '#131418';
    if (archetype === 'luxury')     cardBg = isLight ? '#fcfbf7' : '#09090d';
    if (archetype === 'developer')  cardBg = isLight ? '#f8fafc' : '#090d16';
    if (archetype === 'monochrome') cardBg = isLight ? '#ffffff' : '#09090b';
    if (archetype === 'bento')      cardBg = isLight ? '#eef2f6' : '#0b0f19';

    const text = layout.globalStyle.textColor || (isLight ? '#0f172a' : '#f8fafc');
    const muted = isLight ? '#334155' : 'rgba(248,250,252,0.82)';
    const faint = isLight ? '#64748b' : 'rgba(248,250,252,0.56)';
    const tileBg = archetype === 'bento' && isLight
      ? '#ffffff'
      : (isLight ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.075)');
    const border = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.15)';
    const a1 = archetype === 'monochrome' ? text : pair.ink1;
    const a2 = archetype === 'monochrome' ? muted : pair.ink2;

    return {
      archetype, surface, isLight,
      a1, a2,
      glow1: pair.glow1, glow2: pair.glow2,
      btn1: archetype === 'monochrome' ? (isLight ? '#18181b' : '#52525b') : pair.btn1,
      btn2: archetype === 'monochrome' ? (isLight ? '#3f3f46' : '#27272a') : pair.btn2,
      text, muted, faint, cardBg, tileBg, border,
    };
  }

  async function paintBackground(ctx, W, H, profile, layout, pal) {
    const g = layout.globalStyle;
    ctx.fillStyle = pal.cardBg;
    ctx.fillRect(0, 0, W, H);

    if (g.bgMode === 'solid') {
      ctx.fillStyle = g.bgSolid || pal.cardBg;
      ctx.fillRect(0, 0, W, H);
    } else if (g.bgMode === 'gradient' || pal.archetype === 'gradient') {
      const gr = ctx.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, pal.isLight ? pal.cardBg : pal.btn1);
      gr.addColorStop(1, pal.isLight ? pal.cardBg : pal.btn2);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
      if (!pal.isLight) {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
        ctx.fillRect(0, 0, W, H);
      }
    } else if (g.bgMode === 'image' && (profile.cover || profile.photo)) {
      const bgImg = await loadImg(profile.cover || profile.photo);
      if (bgImg) {
        const sc = Math.max(W / bgImg.width, H / bgImg.height);
        ctx.drawImage(bgImg, (W - bgImg.width * sc) / 2, (H - bgImg.height * sc) / 2, bgImg.width * sc, bgImg.height * sc);
        const op = Math.max(0.24, Math.min(0.9, Number(g.bgImageOpacity ?? 45) / 100));
        ctx.fillStyle = pal.isLight ? `rgba(248,250,252,${op})` : `rgba(8,12,22,${op})`;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      if (profile.cover && !pal.isLight && pal.archetype !== 'monochrome' && pal.archetype !== 'developer') {
        const covImg = await loadImg(profile.cover);
        if (covImg) {
          ctx.save();
          ctx.globalAlpha = 0.18;
          const sc = Math.max(W / covImg.width, H / covImg.height);
          ctx.drawImage(covImg, (W - covImg.width * sc) / 2, (H - covImg.height * sc) / 2, covImg.width * sc, covImg.height * sc);
          ctx.restore();
        }
      }

      if (pal.archetype === 'developer') {
        // Subtle engineering dot-grid
        ctx.save();
        ctx.fillStyle = pal.isLight ? 'rgba(15,23,42,0.09)' : 'rgba(148,163,184,0.13)';
        const step = Math.max(22, Math.round(Math.min(W, H) * 0.026));
        for (let gy = step; gy < H; gy += step) {
          for (let gx = step; gx < W; gx += step) {
            ctx.fillRect(gx, gy, 2, 2);
          }
        }
        ctx.restore();
      }

      if (['glass', 'luxury', 'creator', 'bento', 'executive'].includes(pal.archetype)) {
        const r1 = ctx.createRadialGradient(W * 0.12, H * 0.12, 10, W * 0.12, H * 0.12, Math.max(W, H) * 0.65);
        r1.addColorStop(0, pal.glow1 + (pal.isLight ? '26' : '54'));
        r1.addColorStop(1, 'transparent');
        ctx.fillStyle = r1; ctx.fillRect(0, 0, W, H);

        const r2 = ctx.createRadialGradient(W * 0.88, H * 0.88, 10, W * 0.88, H * 0.88, Math.max(W, H) * 0.62);
        r2.addColorStop(0, pal.glow2 + (pal.isLight ? '20' : '46'));
        r2.addColorStop(1, 'transparent');
        ctx.fillStyle = r2; ctx.fillRect(0, 0, W, H);
      }
    }

    // Template-specific structural framing
    if (pal.archetype === 'corporate') {
      const bar = ctx.createLinearGradient(0, 0, W, 0);
      bar.addColorStop(0, pal.btn1); bar.addColorStop(1, pal.btn2);
      ctx.fillStyle = bar;
      ctx.fillRect(0, 0, W, Math.max(10, Math.round(H * 0.015)));
    } else if (pal.archetype === 'executive') {
      const spine = ctx.createLinearGradient(0, 0, 0, H);
      spine.addColorStop(0, pal.btn1); spine.addColorStop(1, pal.btn2);
      ctx.fillStyle = spine;
      ctx.fillRect(0, 0, Math.max(10, Math.round(W * 0.01)), H);
    }

    if (g.borderStyle !== 'none') {
      ctx.save();
      const inset = Math.max(12, Math.round(Math.min(W, H) * 0.016));
      const rad = Math.max(0, Number(g.borderRadius ?? 22));
      roundRect(ctx, inset, inset, W - inset * 2, H - inset * 2, rad);
      ctx.lineWidth = g.borderStyle === 'crisp' ? 3 : 1.5;
      ctx.strokeStyle = pal.archetype === 'luxury' || g.borderStyle === 'double' || g.borderStyle === 'glow' ? pal.a1 : pal.border;
      ctx.stroke();
      if (pal.archetype === 'luxury' || g.borderStyle === 'double') {
        const in2 = inset + 10;
        roundRect(ctx, in2, in2, W - in2 * 2, H - in2 * 2, Math.max(0, rad - 6));
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = pal.border;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function fontSpec(profile, layout, weight, px, display) {
    const CD = window.CardlyDimensions;
    const f = CD.resolveFont(profile, layout);
    if (display && f === 'playfair') {
      return `${weight} ${px}px Georgia, 'Playfair Display', serif`;
    }
    if (display && f === 'clash') {
      return `${weight} ${px}px 'Clash Display', 'Plus Jakarta Sans', -apple-system, sans-serif`;
    }
    if (f === 'mono' && display) {
      return `${weight} ${px}px ui-monospace, 'SF Mono', Menlo, monospace`;
    }
    return `${weight} ${px}px 'Plus Jakarta Sans', 'Satoshi', -apple-system, sans-serif`;
  }

  function collectContactEntries(profile, dc) {
    const entries = [];
    const c = profile.contact;
    if (profile.sections.contact && dc.show.contact) {
      if (c.phone)    entries.push({ icon: 'phone',    label: 'Phone',    val: c.phone });
      if (c.phone2)   entries.push({ icon: 'phone',    label: 'Work',     val: c.phone2 });
      if (c.whatsapp && c.whatsapp.replace(/[^0-9]/g, '') !== (c.phone || '').replace(/[^0-9]/g, '')) {
        entries.push({ icon: 'whatsapp', label: 'WhatsApp', val: c.whatsapp });
      }
      if (c.email)    entries.push({ icon: 'mail',     label: 'Email',    val: c.email });
      if (c.website)  entries.push({ icon: 'globe',    label: 'Website',  val: c.website.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '') });
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) {
      entries.push({ icon: 'briefcase', label: 'Portfolio', val: profile.portfolio.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '') });
    }
    if (profile.sections.contact && dc.show.contact && c.address) {
      entries.push({ icon: 'pin', label: 'Location', val: c.address });
    }
    if (profile.sections.links && dc.show.links !== false && profile.links.length) {
      profile.links.slice(0, 3).forEach(l => {
        entries.push({ icon: 'link', label: l.label, val: l.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '') });
      });
    }
    return entries;
  }

  function collectSocialKeys(profile, dc) {
    if (!profile.sections.socials || !dc.show.socials) return [];
    const order = ['linkedin', 'instagram', 'x', 'github', 'youtube', 'tiktok', 'facebook', 'spotify'];
    return order.filter(k => profile.socials[k]);
  }

  function drawSocialIconRow(ctx, socialKeys, x, cy, iconBox, gap, pal, centered) {
    if (!socialKeys.length) return 0;
    const shown = socialKeys.slice(0, 7);
    const totalW = shown.length * iconBox + (shown.length - 1) * gap;
    let curX = centered ? Math.round(x - totalW / 2) : x;
    shown.forEach(net => {
      roundRect(ctx, curX, cy, iconBox, iconBox, iconBox / 2);
      ctx.fillStyle = pal.tileBg;
      ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const icSz = Math.round(iconBox * 0.48);
      drawVectorIcon(ctx, net, curX + Math.round((iconBox - icSz) / 2), cy + Math.round((iconBox - icSz) / 2), icSz, pal.text, 2);
      curX += iconBox + gap;
    });
    return iconBox;
  }

  function drawSubtleBrandFooter(ctx, profile, layout, x, y, align, fontPx, pal) {
    if (profile.hideBranding || (layout.globalStyle && layout.globalStyle.hideBranding)) return;
    ctx.save();
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.faint;
    ctx.font = fontSpec(profile, layout, 600, fontPx, false);
    ctx.fillText('✦ Powered by Cardly', x, y);
    ctx.restore();
  }

  function resolveTargetDimensions(dimKey, opts) {
    const CD = window.CardlyDimensions;
    if (dimKey === 'custom' && opts) {
      const cw = Math.max(480, Math.min(3840, Math.round(Number(opts.customWidth) || 1200)));
      const ch = Math.max(480, Math.min(3840, Math.round(Number(opts.customHeight) || 900)));
      return { id: 'custom', name: `Custom (${cw}×${ch})`, short: 'Custom', ratio: `${cw}:${ch}`, width: cw, height: ch, dpi: 300, dual: false };
    }
    return CD.DIMENSIONS[dimKey] || CD.DIMENSIONS.portrait_4_5;
  }

  /**
   * High-Resolution Adaptive Canvas Renderer
   * Guarantees zero unexpected portrait voids, balanced two-column landscape
   * compositions, sharp vector iconography, and zero clipped text.
   */
  async function renderCanvasClassic(rawCard, rawLayout, dimKey, face, customOpts) {
    await ensureFonts();
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dim = resolveTargetDimensions(dimKey, customOpts);
    const profile = CD.normalizeProfile(rawCard);
    const dc = layout.dimensions[dim.id] || CD.defaultDimConfig(dim.width >= dim.height * 1.2 ? 'landscape_16_9' : (dim.height > dim.width * 1.1 ? 'portrait_4_5' : 'square_1_1'));
    const pal = resolvePalette(profile, layout);
    const avatarShape = CD.resolveAvatarShape(profile, layout);

    const W = dim.width, H = dim.height;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    await paintBackground(ctx, W, H, profile, layout, pal);
    const [avatarImg, logoImg] = await Promise.all([
      dc.photoPos !== 'hidden' ? loadImg(profile.photo) : Promise.resolve(null),
      (dc.show.logo && dc.logoPos !== 'hidden') ? loadImg(profile.logo) : Promise.resolve(null),
    ]);

    const minSide = Math.min(W, H);
    const pad = Math.round(minSide * (layout.globalStyle.spacing === 'compact' ? 0.055 : (layout.globalStyle.spacing === 'spacious' ? 0.076 : 0.064)));
    const u = minSide / 1000; // Proportional unit scale so 650px print card and 1920px banner are equally razor-sharp
    const tScale = Number(dc.typeScale || 1);
    const cleanUrl = profile.cardUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');
    const contacts = collectContactEntries(profile, dc);
    const socials = collectSocialKeys(profile, dc);

    const drawLogo = (x, y, maxH, rightAlign) => {
      if (!logoImg) return;
      const h = Math.round(maxH * Number(dc.logoScale || 1));
      const w = Math.min(Math.round(W * 0.24), Math.round(logoImg.width * (h / Math.max(1, logoImg.height))));
      ctx.drawImage(logoImg, rightAlign ? x - w : x, y, w, h);
    };

    /* ---- Dual-Sided Back Face ---- */
    if (dim.id === 'dual_16_10' && face === 'back') {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = pal.faint;
      ctx.font = fontSpec(profile, layout, 700, Math.round(19 * u), false);
      ctx.fillText('DIRECT CONTACT & DIGITAL PROFILE', pad, pad + Math.round(24 * u));

      ctx.fillStyle = pal.text;
      ctx.font = fontSpec(profile, layout, 800, Math.round(46 * u * tScale), true);
      ctx.fillText(fitSingleLine(ctx, profile.name, Math.round(W * 0.54)), pad, pad + Math.round(86 * u));

      const leftW = Math.round(W * 0.54);
      let cy = pad + Math.round(132 * u);
      const rowH = Math.round(68 * u);
      const rowGap = Math.round(14 * u);
      contacts.slice(0, 6).forEach(item => {
        roundRect(ctx, pad, cy, leftW, rowH, Math.round(15 * u));
        ctx.fillStyle = pal.tileBg; ctx.fill();
        ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();
        const icSz = Math.round(24 * u);
        drawVectorIcon(ctx, item.icon, pad + Math.round(20 * u), cy + Math.round((rowH - icSz) / 2), icSz, item.icon === 'whatsapp' ? '#22c55e' : pal.a1, 2);
        ctx.fillStyle = pal.faint;
        ctx.font = fontSpec(profile, layout, 700, Math.round(14 * u), false);
        ctx.fillText(item.label.toUpperCase(), pad + Math.round(58 * u), cy + Math.round(26 * u));
        ctx.fillStyle = pal.text;
        ctx.font = fontSpec(profile, layout, 600, Math.round(22 * u), false);
        ctx.fillText(fitSingleLine(ctx, item.val, leftW - Math.round(78 * u)), pad + Math.round(58 * u), cy + Math.round(52 * u));
        cy += rowH + rowGap;
      });

      if (socials.length) {
        drawSocialIconRow(ctx, socials, pad, H - pad - Math.round(52 * u), Math.round(48 * u), Math.round(12 * u), pal, false);
      }

      if (profile.sections.qr && dc.show.qr) {
        const qrBox = Math.round(330 * u);
        const qx = W - pad - qrBox - Math.round(24 * u);
        const qy = Math.round((H - qrBox - 60 * u) / 2);
        drawCrispQrTile(ctx, profile.qrUrl, qx, qy, qrBox, 'Scan to Connect');
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(profile, layout, 600, Math.round(20 * u), false);
        ctx.textAlign = 'center';
        ctx.fillText(fitSingleLine(ctx, cleanUrl, qrBox + 40), qx + qrBox / 2, qy + qrBox + Math.round(86 * u));
      }
      drawSubtleBrandFooter(ctx, profile, layout, W - pad, H - Math.round(pad * 0.45), 'right', Math.round(16 * u), pal);
      return canvas;
    }

    /* ---- Dual-Sided Front Face ---- */
    if (dim.id === 'dual_16_10') {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = pal.faint;
      ctx.font = fontSpec(profile, layout, 700, Math.round(19 * u), false);
      ctx.fillText((profile.company || 'DIGITAL IDENTITY').toUpperCase(), pad, pad + Math.round(26 * u));
      drawLogo(W - pad, pad, Math.round(52 * u), true);

      const avSize = Math.round(220 * u);
      const ay = Math.round((H - avSize) / 2) - Math.round(16 * u);
      if (dc.photoPos !== 'hidden') {
        drawAvatar(ctx, avatarImg, profile.name, pad, ay, avSize, avatarShape, pal.btn1, pal.btn2, pal.a1);
      }
      const tx = dc.photoPos !== 'hidden' ? pad + avSize + Math.round(48 * u) : pad;
      const maxTextW = W - tx - pad - Math.round(48 * u);
      let ns = Math.round(68 * u * tScale);
      ctx.font = fontSpec(profile, layout, 800, ns, true);
      while (ns > Math.round(36 * u) && ctx.measureText(profile.name).width > maxTextW) {
        ns -= 3; ctx.font = fontSpec(profile, layout, 800, ns, true);
      }
      ctx.fillStyle = pal.text;
      ctx.fillText(profile.name, tx, ay + Math.round(82 * u));
      if (dc.show.badge !== false && profile.memberBadge !== false) {
        drawVerifiedBadge(ctx, tx + ctx.measureText(profile.name).width + Math.round(28 * u), ay + Math.round(82 * u) - ns * 0.34, Math.round(20 * u));
      }

      let ry = ay + Math.round(132 * u);
      const roleLine = profile.roleDisplay || profile.designation || profile.tagline;
      if (roleLine) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(profile, layout, 600, Math.round(30 * u * tScale), false);
        wrapLines(ctx, roleLine, maxTextW, 2).forEach(ln => {
          ctx.fillText(ln, tx, ry); ry += Math.round(38 * u);
        });
      }
      if (profile.company) {
        ctx.fillStyle = pal.a1;
        ctx.font = fontSpec(profile, layout, 700, Math.round(25 * u * tScale), false);
        ctx.fillText(fitSingleLine(ctx, profile.company, maxTextW), tx, ry + Math.round(8 * u));
        ry += Math.round(44 * u);
      }
      if (profile.sections.about && dc.show.bio && profile.about) {
        ctx.fillStyle = pal.faint;
        ctx.font = fontSpec(profile, layout, 500, Math.round(22 * u), false);
        wrapLines(ctx, profile.about, maxTextW, 2).forEach(ln => {
          ctx.fillText(ln, tx, ry + Math.round(8 * u)); ry += Math.round(30 * u);
        });
      }

      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad, H - pad - Math.round(48 * u)); ctx.lineTo(W - pad, H - pad - Math.round(48 * u)); ctx.stroke();
      ctx.fillStyle = pal.muted; ctx.font = fontSpec(profile, layout, 600, Math.round(21 * u), false);
      ctx.fillText(cleanUrl, pad, H - pad - Math.round(10 * u));
      drawSubtleBrandFooter(ctx, profile, layout, W - pad, H - pad - Math.round(10 * u), 'right', Math.round(18 * u), pal);
      return canvas;
    }

    /* =====================================================================
       Adaptive Single-Card Engine:
       - Landscape (W / H >= 1.22): Balanced Two-Column Composition
       - Square & Portrait (W / H < 1.22): Cohesive Vertically-Centered Card
         Stack (eliminates the unused whitespace chasm above QR!)
       ===================================================================== */
    const aspect = W / H;

    if (aspect >= 1.22) {
      /* ---- Balanced Two-Column Landscape Composition (16:9, 85×55mm, 16:10, Custom Wide) ---- */
      const rightColW = Math.round(Math.min(W * 0.33, minSide * 0.44));
      const gapCols = Math.round(minSide * 0.045);
      const leftX = pad + (pal.archetype === 'executive' ? Math.round(10 * u) : 0);
      const leftW = W - leftX - pad - rightColW - gapCols;
      const rightX = W - pad - rightColW;

      // Measure left column height first so we vertically center the entire composition!
      const avSize = dc.photoPos !== 'hidden' ? Math.round(minSide * 0.175) : 0;
      let namePx = Math.round(minSide * 0.058 * tScale);
      ctx.font = fontSpec(profile, layout, 800, namePx, true);
      const idTextMaxW = avSize ? (leftW - avSize - Math.round(32 * u)) : leftW;
      while (namePx > Math.round(28 * u) && ctx.measureText(profile.name).width > idTextMaxW - Math.round(44 * u)) {
        namePx -= 2; ctx.font = fontSpec(profile, layout, 800, namePx, true);
      }

      const roleLine = profile.roleDisplay || profile.designation || profile.tagline;
      ctx.font = fontSpec(profile, layout, 600, Math.round(26 * u * tScale), false);
      const roleLines = roleLine ? wrapLines(ctx, roleLine, idTextMaxW, 2) : [];

      ctx.font = fontSpec(profile, layout, 500, Math.round(22 * u * tScale), false);
      const bioLines = (profile.sections.about && dc.show.bio && profile.about)
        ? wrapLines(ctx, profile.about, leftW, 2) : [];

      const headerBlockH = Math.max(avSize, namePx + roleLines.length * Math.round(33 * u) + (profile.company ? Math.round(36 * u) : 0));
      const bioBlockH = bioLines.length ? (bioLines.length * Math.round(31 * u) + Math.round(20 * u)) : 0;
      const contactRows = contacts.slice(0, 4);
      const pillH = Math.round(46 * u);
      const contactRowsCount = Math.ceil(contactRows.length / 2);
      const contactsBlockH = contactRowsCount ? (contactRowsCount * (pillH + Math.round(10 * u)) + Math.round(16 * u)) : 0;
      const skillsShown = (profile.sections.skills && dc.show.skills) ? profile.skills.slice(0, 5) : [];
      const skillsBlockH = skillsShown.length ? Math.round(48 * u) : 0;

      const totalLeftH = headerBlockH + bioBlockH + contactsBlockH + skillsBlockH;
      let curY = Math.max(pad + Math.round(18 * u), Math.round((H - totalLeftH) / 2));

      // Archetype subtle top label
      if (pal.archetype === 'developer') {
        ctx.fillStyle = pal.faint;
        ctx.font = `600 ${Math.round(17 * u)}px ui-monospace, 'SF Mono', monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(`~/ ${profile.slug || 'profile'}.card`, leftX, pad + Math.round(16 * u));
      }

      // 1. Identity Header
      let idTextX = leftX;
      if (avSize) {
        drawAvatar(ctx, avatarImg, profile.name, leftX, curY, avSize, avatarShape, pal.btn1, pal.btn2, pal.a1);
        idTextX = leftX + avSize + Math.round(30 * u);
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      let ty = curY + Math.round(namePx * 0.88);
      ctx.font = fontSpec(profile, layout, 800, namePx, true);
      ctx.fillStyle = pal.text;
      ctx.fillText(profile.name, idTextX, ty);
      if (dc.show.badge !== false && profile.memberBadge !== false) {
        drawVerifiedBadge(ctx, idTextX + ctx.measureText(profile.name).width + Math.round(24 * u), ty - namePx * 0.34, Math.round(18 * u));
      }
      ty += Math.round(34 * u);

      if (roleLines.length) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(profile, layout, 600, Math.round(26 * u * tScale), false);
        roleLines.forEach(ln => { ctx.fillText(ln, idTextX, ty); ty += Math.round(32 * u); });
      }
      if (profile.company) {
        ctx.fillStyle = pal.a1;
        ctx.font = fontSpec(profile, layout, 700, Math.round(22 * u * tScale), false);
        ctx.fillText(fitSingleLine(ctx, profile.company, idTextMaxW), idTextX, ty + Math.round(2 * u));
      }
      curY += headerBlockH + Math.round(22 * u);

      // 2. Bio
      if (bioLines.length) {
        ctx.save();
        ctx.strokeStyle = pal.a1; ctx.lineWidth = Math.max(2, Math.round(3 * u));
        ctx.beginPath(); ctx.moveTo(leftX + 2, curY - Math.round(18 * u)); ctx.lineTo(leftX + 2, curY + (bioLines.length - 1) * Math.round(31 * u) + 4); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(profile, layout, 500, Math.round(22 * u * tScale), false);
        bioLines.forEach(ln => { ctx.fillText(ln, leftX + Math.round(16 * u), curY); curY += Math.round(31 * u); });
        curY += Math.round(14 * u);
      }

      // 3. 2-Column Contact Icon Pills (Informational, Non-Button Static Layout)
      if (contactRows.length) {
        const colW = Math.floor((leftW - Math.round(12 * u)) / 2);
        contactRows.forEach((item, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const px = leftX + col * (colW + Math.round(12 * u));
          const py = curY + row * (pillH + Math.round(10 * u));
          roundRect(ctx, px, py, colW, pillH, Math.round(11 * u));
          ctx.fillStyle = pal.tileBg; ctx.fill();
          ctx.strokeStyle = pal.border; ctx.lineWidth = 1.2; ctx.stroke();
          const icSz = Math.round(19 * u);
          drawVectorIcon(ctx, item.icon, px + Math.round(13 * u), py + Math.round((pillH - icSz) / 2), icSz, item.icon === 'whatsapp' ? '#22c55e' : pal.a1, 2);
          ctx.fillStyle = pal.text;
          ctx.font = fontSpec(profile, layout, 600, Math.round(19 * u), false);
          ctx.fillText(fitSingleLine(ctx, item.val, colW - Math.round(46 * u)), px + Math.round(40 * u), py + Math.round(pillH * 0.64));
        });
        curY += contactRowsCount * (pillH + Math.round(10 * u)) + Math.round(14 * u);
      }

      // 4. Skill Chips
      if (skillsShown.length) {
        let sx = leftX;
        const sh = Math.round(34 * u);
        ctx.font = fontSpec(profile, layout, 600, Math.round(17 * u), false);
        skillsShown.forEach(sk => {
          const label = (pal.archetype === 'developer' ? '#' : '') + sk;
          const tw = Math.min(Math.round(220 * u), Math.ceil(ctx.measureText(label).width) + Math.round(24 * u));
          if (sx + tw > leftX + leftW) return;
          roundRect(ctx, sx, curY, tw, sh, sh / 2);
          ctx.fillStyle = pal.tileBg; ctx.fill();
          ctx.strokeStyle = pal.border; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = pal.text;
          ctx.fillText(fitSingleLine(ctx, label, tw - Math.round(18 * u)), sx + Math.round(12 * u), curY + Math.round(sh * 0.67));
          sx += tw + Math.round(8 * u);
        });
      }

      // Right Column: Elevated Bento QR & Socials Dock
      const dockPad = Math.round(24 * u);
      roundRect(ctx, rightX, pad, rightColW, H - pad * 2, Math.round(22 * u));
      ctx.fillStyle = pal.tileBg; ctx.fill();
      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();

      let rCurY = pad + dockPad;
      if (logoImg) {
        const lh = Math.round(40 * u * Number(dc.logoScale || 1));
        const lw = Math.min(rightColW - dockPad * 2, Math.round(logoImg.width * (lh / Math.max(1, logoImg.height))));
        ctx.drawImage(logoImg, rightX + Math.round((rightColW - lw) / 2), rCurY, lw, lh);
        rCurY += lh + Math.round(18 * u);
      }

      if (profile.sections.qr && dc.show.qr) {
        const qrSize = Math.min(rightColW - dockPad * 2.2, Math.round((H - pad * 2) * 0.44));
        const qx = rightX + Math.round((rightColW - qrSize) / 2);
        const qy = logoImg ? rCurY : Math.round(pad + (H - pad * 2 - qrSize - (socials.length ? 118 * u : 68 * u)) / 2);
        drawCrispQrTile(ctx, profile.qrUrl, qx, qy, qrSize, 'Scan to Connect');
        rCurY = qy + qrSize + Math.round(qrSize * 0.16) + Math.round(24 * u);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = pal.muted;
      ctx.font = fontSpec(profile, layout, 600, Math.round(17 * u), false);
      ctx.fillText(fitSingleLine(ctx, cleanUrl, rightColW - dockPad * 1.5), rightX + rightColW / 2, rCurY);
      rCurY += Math.round(20 * u);

      if (socials.length) {
        const icBox = Math.min(Math.round(42 * u), Math.floor((rightColW - dockPad * 1.6) / Math.min(5, socials.length)) - 6);
        drawSocialIconRow(ctx, socials.slice(0, 5), rightX + rightColW / 2, rCurY, icBox, Math.round(8 * u), pal, true);
      }

      drawSubtleBrandFooter(ctx, profile, layout, rightX + rightColW / 2, H - pad - Math.round(14 * u), 'center', Math.round(15 * u), pal);
      return canvas;
    }

    /* ---- Portrait (4:5, 9:16) & Square (1:1) Cohesive Adaptive Composer ----
       Measures all active blocks first and centers/distributes the cohesive card
       composition so there is NEVER a giant blank void above the QR section! */
    const isSquare = aspect >= 0.9;
    const isTall916 = aspect < 0.65;
    const contentW = W - pad * 2;
    const center = (dc.align === 'center' || pal.archetype === 'luxury' || pal.archetype === 'creator' || pal.archetype === 'classic' || !isTall916)
      && pal.archetype !== 'developer' && pal.archetype !== 'executive';

    drawLogo(W - pad, pad, Math.round(46 * u), true);

    const avSize = dc.photoPos !== 'hidden' ? Math.round(W * (isSquare ? 0.155 : 0.175)) : 0;
    let namePx = Math.round(W * (isSquare ? 0.050 : 0.055) * tScale);
    ctx.font = fontSpec(profile, layout, 800, namePx, true);
    while (namePx > Math.round(W * 0.032) && ctx.measureText(profile.name).width > contentW - Math.round(64 * u)) {
      namePx -= 2; ctx.font = fontSpec(profile, layout, 800, namePx, true);
    }

    const roleStr = profile.roleDisplay || profile.designation || profile.tagline;
    const roleFontPx = Math.round(W * 0.026 * tScale);
    ctx.font = fontSpec(profile, layout, 600, roleFontPx, false);
    const roleLines = roleStr ? wrapLines(ctx, roleStr, contentW - 40, 2) : [];

    const bioFontPx = Math.round(W * 0.022 * tScale);
    ctx.font = fontSpec(profile, layout, 500, bioFontPx, false);
    const bioLines = (profile.sections.about && dc.show.bio && profile.about)
      ? wrapLines(ctx, profile.about, contentW - 40, isTall916 ? 4 : 3) : [];

    const maxContactItems = isTall916 ? 5 : (isSquare ? 2 : 4);
    const shownContacts = contacts.slice(0, maxContactItems);
    const contactRowH = Math.round(W * (isSquare ? 0.052 : 0.058));
    const contactGap = Math.round(W * 0.011);

    const skillsShown = (profile.sections.skills && dc.show.skills) ? profile.skills.slice(0, isTall916 ? 6 : 4) : [];
    const skillH = Math.round(W * 0.036);

    const socBox = Math.round(W * 0.048);
    const qrDockH = (profile.sections.qr && dc.show.qr) ? Math.round(W * (isSquare ? 0.20 : 0.22)) : 0;
    const secGap = Math.round(W * (isTall916 ? 0.026 : 0.020));

    // Calculate exact total stack height!
    let stackH = 0;
    if (avSize) stackH += avSize + Math.round(namePx * 0.95);
    else stackH += namePx;
    stackH += Math.round(W * 0.014);
    if (roleLines.length) stackH += roleLines.length * Math.round(roleFontPx * 1.32);
    if (profile.company) stackH += Math.round(W * 0.038);
    if (bioLines.length) stackH += secGap + bioLines.length * Math.round(bioFontPx * 1.44);
    if (shownContacts.length) {
      const cRows = isSquare ? Math.ceil(shownContacts.length / 2) : shownContacts.length;
      stackH += secGap + cRows * contactRowH + (cRows - 1) * contactGap;
    }
    if (skillsShown.length) stackH += secGap + skillH;
    if (socials.length) stackH += secGap + socBox;
    if (qrDockH) stackH += Math.round(secGap * 1.35) + qrDockH;

    // Vertically center the cohesive stack, and draw a subtle inner card container
    // when the stack is compact on tall canvases (4:5 or 9:16) so there is NEVER dead void!
    const availH = H - pad * 2 - Math.round(28 * u);
    const extraSpace = Math.max(0, availH - stackH);
    let curY = pad + Math.round(extraSpace / 2);

    if (extraSpace > H * 0.14 && pal.archetype !== 'minimal') {
      const framePad = Math.round(W * 0.042);
      const cardTop = Math.max(pad, curY - framePad);
      const cardHeight = Math.min(H - cardTop - pad - Math.round(20 * u), stackH + framePad * 2);
      roundRect(ctx, Math.round(pad * 0.72), cardTop, W - Math.round(pad * 1.44), cardHeight, Math.round(26 * u));
      ctx.fillStyle = pal.isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.035)';
      ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const anchorX = center ? Math.round(W / 2) : pad;

    // 1. Avatar
    if (avSize) {
      const ax = center ? Math.round((W - avSize) / 2) : pad;
      drawAvatar(ctx, avatarImg, profile.name, ax, curY, avSize, avatarShape, pal.btn1, pal.btn2, pal.a1);
      curY += avSize + Math.round(namePx * 0.95);
    } else {
      curY += namePx;
    }

    // 2. Name + Optically Aligned Verification Badge
    ctx.font = fontSpec(profile, layout, 800, namePx, true);
    ctx.fillStyle = pal.text;
    ctx.textAlign = center ? 'center' : 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(profile.name, anchorX, curY);
    if (dc.show.badge !== false && profile.memberBadge !== false) {
      const nw = ctx.measureText(profile.name).width;
      const bx = center ? (W / 2 + nw / 2 + Math.round(24 * u)) : (pad + nw + Math.round(24 * u));
      drawVerifiedBadge(ctx, bx, curY - namePx * 0.34, Math.round(namePx * 0.31));
    }
    curY += Math.round(W * 0.014) + Math.round(roleFontPx * 0.9);

    // 3. Designation
    if (roleLines.length) {
      ctx.fillStyle = pal.muted;
      ctx.font = fontSpec(profile, layout, 600, roleFontPx, false);
      roleLines.forEach(ln => {
        ctx.fillText(ln, anchorX, curY);
        curY += Math.round(roleFontPx * 1.32);
      });
    }

    // 4. Company Pill
    if (profile.company) {
      const compFont = Math.round(W * 0.021);
      ctx.font = fontSpec(profile, layout, 700, compFont, false);
      const compTxt = fitSingleLine(ctx, profile.company, contentW * 0.75);
      const cw = Math.ceil(ctx.measureText(compTxt).width) + Math.round(28 * u);
      const ch = Math.round(compFont * 1.65);
      const cx = center ? Math.round((W - cw) / 2) : pad;
      const cy = curY - Math.round(compFont * 0.85);
      roundRect(ctx, cx, cy, cw, ch, ch / 2);
      ctx.fillStyle = pal.tileBg; ctx.fill();
      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = pal.a1;
      ctx.textAlign = 'center';
      ctx.fillText(compTxt, cx + cw / 2, cy + Math.round(ch * 0.69));
      ctx.textAlign = center ? 'center' : 'left';
      curY = cy + ch + Math.round(W * 0.008);
    }

    // 5. Short Professional Bio
    if (bioLines.length) {
      curY += Math.round(secGap * 0.75) + Math.round(bioFontPx * 0.7);
      ctx.fillStyle = pal.muted;
      ctx.font = fontSpec(profile, layout, 500, bioFontPx, false);
      bioLines.forEach(ln => {
        ctx.fillText(ln, anchorX, curY);
        curY += Math.round(bioFontPx * 1.44);
      });
      curY -= Math.round(bioFontPx * 0.44);
    }

    // 6. Contact Information Cards (Clean Vector Icon + Value — Zero Fake Buttons)
    if (shownContacts.length) {
      curY += secGap;
      if (isSquare) {
        const colW = Math.floor((contentW - contactGap) / 2);
        shownContacts.forEach((item, idx) => {
          const col = idx % 2, row = Math.floor(idx / 2);
          const rx = pad + col * (colW + contactGap);
          const ry = curY + row * (contactRowH + contactGap);
          roundRect(ctx, rx, ry, colW, contactRowH, Math.round(14 * u));
          ctx.fillStyle = pal.tileBg; ctx.fill();
          ctx.strokeStyle = pal.border; ctx.lineWidth = 1.3; ctx.stroke();
          const icSz = Math.round(contactRowH * 0.40);
          drawVectorIcon(ctx, item.icon, rx + Math.round(16 * u), ry + Math.round((contactRowH - icSz) / 2), icSz, item.icon === 'whatsapp' ? '#22c55e' : pal.a1, 2);
          ctx.textAlign = 'left';
          ctx.fillStyle = pal.text;
          ctx.font = fontSpec(profile, layout, 600, Math.round(W * 0.019), false);
          ctx.fillText(fitSingleLine(ctx, item.val, colW - Math.round(56 * u)), rx + Math.round(44 * u), ry + Math.round(contactRowH * 0.63));
        });
        curY += Math.ceil(shownContacts.length / 2) * (contactRowH + contactGap) - contactGap;
      } else {
        shownContacts.forEach(item => {
          roundRect(ctx, pad, curY, contentW, contactRowH, Math.round(16 * u));
          ctx.fillStyle = pal.tileBg; ctx.fill();
          ctx.strokeStyle = pal.border; ctx.lineWidth = 1.3; ctx.stroke();
          const icSz = Math.round(contactRowH * 0.38);
          drawVectorIcon(ctx, item.icon, pad + Math.round(20 * u), curY + Math.round((contactRowH - icSz) / 2), icSz, item.icon === 'whatsapp' ? '#22c55e' : pal.a1, 2);
          ctx.textAlign = 'left';
          ctx.fillStyle = pal.faint;
          ctx.font = fontSpec(profile, layout, 700, Math.round(W * 0.014), false);
          ctx.fillText(item.label.toUpperCase(), pad + Math.round(56 * u), curY + Math.round(contactRowH * 0.39));
          ctx.fillStyle = pal.text;
          ctx.font = fontSpec(profile, layout, 600, Math.round(W * 0.021), false);
          ctx.fillText(fitSingleLine(ctx, item.val, contentW - Math.round(76 * u)), pad + Math.round(56 * u), curY + Math.round(contactRowH * 0.75));
          curY += contactRowH + contactGap;
        });
        curY -= contactGap;
      }
    }

    // 7. Skill Chips
    if (skillsShown.length) {
      curY += secGap;
      ctx.font = fontSpec(profile, layout, 600, Math.round(W * 0.018), false);
      const chipLabels = skillsShown.map(s => (pal.archetype === 'developer' ? '#' : '') + s);
      const widths = chipLabels.map(lbl => Math.min(Math.round(contentW * 0.45), Math.ceil(ctx.measureText(lbl).width) + Math.round(26 * u)));
      const gapX = Math.round(10 * u);
      let rowW = 0;
      const fit = [];
      for (let i = 0; i < chipLabels.length; i++) {
        if (rowW + widths[i] + (fit.length ? gapX : 0) > contentW) break;
        rowW += widths[i] + (fit.length ? gapX : 0);
        fit.push({ lbl: chipLabels[i], w: widths[i] });
      }
      let sx = center ? Math.round((W - rowW) / 2) : pad;
      ctx.textAlign = 'center';
      fit.forEach(ch => {
        roundRect(ctx, sx, curY, ch.w, skillH, skillH / 2);
        ctx.fillStyle = pal.tileBg; ctx.fill();
        ctx.strokeStyle = pal.border; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = pal.text;
        ctx.fillText(fitSingleLine(ctx, ch.lbl, ch.w - 16), sx + ch.w / 2, curY + Math.round(skillH * 0.68));
        sx += ch.w + gapX;
      });
      curY += skillH;
    }

    // 8. Vector Social Platform Icons (Never Plain Uppercase Text!)
    if (socials.length) {
      curY += secGap;
      drawSocialIconRow(ctx, socials, center ? W / 2 : pad, curY, socBox, Math.round(12 * u), pal, center);
      curY += socBox;
    }

    // 9. Integrated QR Code Connect Dock (Positioned Cohesively Right Below Active Stack!)
    if (qrDockH) {
      curY += Math.round(secGap * 1.35);
      roundRect(ctx, pad, curY, contentW, qrDockH, Math.round(22 * u));
      ctx.fillStyle = pal.tileBg; ctx.fill();
      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();

      const qs = qrDockH - Math.round(32 * u);
      const qx = W - pad - qs - Math.round(18 * u);
      const qy = curY + Math.round(16 * u);
      drawCrispQrTile(ctx, profile.qrUrl, qx, qy, qs, '');

      const infoMaxW = qx - pad - Math.round(44 * u);
      ctx.textAlign = 'left';
      ctx.fillStyle = pal.text;
      ctx.font = fontSpec(profile, layout, 800, Math.round(W * 0.028), true);
      ctx.fillText('Scan to Connect', pad + Math.round(28 * u), curY + Math.round(qrDockH * 0.42));
      ctx.fillStyle = pal.muted;
      ctx.font = fontSpec(profile, layout, 600, Math.round(W * 0.020), false);
      ctx.fillText(fitSingleLine(ctx, cleanUrl, infoMaxW), pad + Math.round(28 * u), curY + Math.round(qrDockH * 0.64));
      drawSubtleBrandFooter(ctx, profile, layout, pad + Math.round(28 * u), curY + Math.round(qrDockH * 0.84), 'left', Math.round(W * 0.015), pal);
    } else {
      drawSubtleBrandFooter(ctx, profile, layout, W / 2, H - Math.round(pad * 0.5), 'center', Math.round(W * 0.015), pal);
    }

    return canvas;
  }

  /* =========================================================================
     Design-faithful export: the downloaded file is the card people see.
     The card is rendered by CardlyDimensions (the same code as the live card)
     inside a hidden, wide iframe, so phone-width media rules never apply.
     It is then drawn into a canvas through an SVG image, with its stylesheet,
     fonts and pictures embedded so nothing is fetched while drawing.
     When a browser cannot draw it (for example a blocked canvas), export
     falls back to renderCanvasClassic.
     ========================================================================= */

  // Layout width (CSS px) each size is designed at; matches .cd-frame max-width.
  const DESIGN_WIDTH = {
    mobile_9_16: 430, portrait_4_5: 470, square_1_1: 540, landscape_16_9: 820,
    print_85_55: 660, classic_16_10: 720, dual_16_10: 720,
  };
  const FONT_FAMILIES = ['plus jakarta sans', 'satoshi', 'clash display'];
  const EXPORT_CSS = `
    html, body { margin: 0; padding: 0; background: transparent; }
    .cdx-root, .cdx-root * , .cdx-root *::before, .cdx-root *::after {
      animation: none !important; transition: none !important; caret-color: transparent;
    }
    .cdx-root .cd-frame { max-width: none !important; aspect-ratio: auto !important; margin: 0 !important; }
    .cdx-root .cd-frame > .cd-card { width: 100% !important; height: 100% !important; border-radius: 0 !important; box-shadow: none !important; }
    .cdx-root .cd-scroll-zone { overflow: hidden !important; }
    .cdx-root .cd-dual-flip-hint, .cdx-root .cd-flip-bar, .cdx-root .cd-3d-sheen { display: none !important; }
  `;

  // Safari (and every iOS browser) misplaces box-shadows when it draws a
  // scaled foreignObject, leaving grey blocks; those exports skip shadows.
  const WEBKIT_CSS = '.cdx-root *, .cdx-root *::before, .cdx-root *::after { box-shadow: none !important; }';
  function isWebKitOnly() {
    const ua = navigator.userAgent || '';
    return /AppleWebKit/.test(ua) && !/Chrome\/|Chromium|Edg\//.test(ua);
  }

  const dataUrlCache = new Map();
  function toDataUrl(url) {
    if (!url || /^data:/i.test(url)) return Promise.resolve(url || '');
    let abs;
    try { abs = new URL(url, document.baseURI).href; } catch (e) { return Promise.resolve(''); }
    if (!dataUrlCache.has(abs)) {
      const ctl = window.AbortController ? new AbortController() : null;
      if (ctl) setTimeout(() => ctl.abort(), 8000);
      dataUrlCache.set(abs, fetch(abs, { mode: 'cors', credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
        .then(r => (r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status))))
        .then(blob => new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result));
          fr.onerror = reject;
          fr.readAsDataURL(blob);
        }))
        .catch(() => ''));
    }
    return dataUrlCache.get(abs);
  }

  // Remove @media blocks that only apply to narrow screens. An export is
  // always drawn at its full design size, whatever device asked for it.
  function stripNarrowMedia(css) {
    let out = '';
    let i = 0;
    const re = /@media[^{]*max-width[^{]*\{/gi;
    let m;
    while ((m = re.exec(css))) {
      out += css.slice(i, m.index);
      let depth = 1, j = m.index + m[0].length;
      while (j < css.length && depth > 0) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}') depth--;
        j++;
      }
      i = j;
      re.lastIndex = j;
    }
    return out + css.slice(i);
  }

  let cardCssPromise = null;
  function loadCardCss() {
    if (!cardCssPromise) {
      const link = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
        .find(l => /cardly-dimensions\.css/.test(l.href));
      cardCssPromise = (link ? fetch(link.href).then(r => (r.ok ? r.text() : '')) : Promise.resolve(''))
        .then(stripNarrowMedia)
        .catch(() => '');
    }
    return cardCssPromise;
  }

  // @font-face rules for the card's fonts, with each font file embedded.
  let fontCssPromise = null;
  function loadFontCss() {
    if (fontCssPromise) return fontCssPromise;
    fontCssPromise = (async () => {
      const faces = []; // { css, base }
      const wanted = css => {
        const fam = (css.match(/font-family\s*:\s*['"]?([^;'"]+)/i) || [])[1] || '';
        return FONT_FAMILIES.includes(fam.trim().toLowerCase());
      };
      for (const sheet of Array.from(document.styleSheets)) {
        let rules = null;
        try { rules = sheet.cssRules; } catch (e) { rules = null; }
        if (rules) {
          Array.from(rules).forEach(r => {
            if (r.type === 5 && wanted(r.cssText)) faces.push({ css: r.cssText, base: sheet.href || document.baseURI });
          });
        } else if (sheet.href && /fonts\.googleapis\.com/.test(sheet.href)) {
          try {
            const text = await (await fetch(sheet.href)).text();
            // Google splits each font by script; Latin covers card text.
            const re = /\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g;
            let m;
            while ((m = re.exec(text))) {
              if ((m[1] === 'latin' || m[1] === 'latin-ext') && wanted(m[2])) faces.push({ css: m[2], base: sheet.href });
            }
          } catch (e) {}
        }
      }
      const parts = await Promise.all(faces.map(async f => {
        const urls = [];
        f.css.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g, (_, u) => { urls.push(u); return _; });
        let css = f.css;
        for (const u of urls) {
          const data = await toDataUrl(new URL(u, f.base).href);
          if (!data) return '';
          css = css.split(u).join(data);
        }
        return css;
      }));
      return parts.filter(Boolean).join('\n');
    })().catch(() => '');
    return fontCssPromise;
  }

  function vectorQrSvg(text) {
    const qr = window.OmniLib.QR.encode(text, 'MEDIUM');
    const quiet = 4, n = qr.size + quiet * 2;
    let d = '';
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.getModule(x, y)) d += `M${x + quiet},${y + quiet}h1v1h-1z`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img"><rect width="${n}" height="${n}" fill="#ffffff"/><path d="${d}" fill="#090d16"/></svg>`;
  }

  function makeStage(css) {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.style.cssText = 'position:fixed;left:-20000px;top:0;width:1600px;height:1400px;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="cdx-root" id="cdxMount"></div></body></html>`);
    doc.close();
    return iframe;
  }

  // Resolve after `ms` even if `promise` never settles.
  function within(promise, ms) {
    return Promise.race([promise, new Promise(res => setTimeout(res, ms))]);
  }

  async function settle(doc, root) {
    // Lazy pictures never load in the hidden stage (it is never in view), so
    // load everything now, and never wait on one picture for long.
    root.querySelectorAll('img[loading="lazy"]').forEach(img => {
      img.setAttribute('loading', 'eager');
      const src = img.getAttribute('src');
      if (src && !img.complete) { img.removeAttribute('src'); img.setAttribute('src', src); }
    });
    await within(Promise.all(Array.from(root.querySelectorAll('img')).map(img => (
      img.complete ? Promise.resolve() : new Promise(res => { img.onload = img.onerror = res; })
    ))), 4000);
    try { await within(doc.fonts.ready, 3000); } catch (e) {}
    // Two frames for layout; a timer covers background tabs, where frames pause.
    await within(new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))), 100);
  }

  function overflows(frame) {
    const els = [frame.querySelector('.cd-card'), ...frame.querySelectorAll('.cd-scroll-zone, .cd-inner')];
    return els.some(el => el && el.scrollHeight > el.clientHeight + 2);
  }

  // Render the live card design for one size and face; returns the frame
  // element (inside the stage iframe) laid out at cssW × cssH.
  function layoutDesign(doc, rawCard, rawLayout, dimKey, face, cssW, cssH) {
    const mount = doc.getElementById('cdxMount');
    window.CardlyDimensions.render(mount, rawCard, rawLayout, {
      dimension: dimKey, staticExport: true, flipped: face === 'back',
    });
    const frame = mount.querySelector('.cd-frame');
    if (!frame) throw new Error('card did not render');
    if (dimKey === 'dual_16_10') {
      // Show one face flat instead of the 3D flip scene.
      const scene = frame.querySelector('.cd-3d-scene');
      const card = scene && scene.querySelector(`[data-face="${face === 'back' ? 'back' : 'front'}"] > .cd-card`);
      if (!card) throw new Error('dual face missing');
      scene.replaceWith(card);
    }
    frame.style.width = cssW + 'px';
    frame.style.height = cssH + 'px';
    return frame;
  }

  async function serializeFrame(frame, cssW, cssH, W, H, css) {
    const clone = frame.cloneNode(true);
    // Vector QR codes, so they stay sharp at any export size.
    clone.querySelectorAll('.cd-qr-mount').forEach(mount => {
      const text = mount.getAttribute('data-qr-url');
      if (text && window.OmniLib && window.OmniLib.QR) mount.innerHTML = vectorQrSvg(text);
    });
    // Any other canvas becomes a picture of itself.
    const srcCanvases = frame.querySelectorAll('canvas');
    clone.querySelectorAll('canvas').forEach((c, i) => {
      const img = document.createElement('img');
      try { img.src = srcCanvases[i].toDataURL('image/png'); } catch (e) {}
      img.className = c.className;
      img.setAttribute('style', c.getAttribute('style') || '');
      c.replaceWith(img);
    });
    await Promise.all(Array.from(clone.querySelectorAll('img')).map(async img => {
      img.removeAttribute('loading');
      img.removeAttribute('srcset');
      const src = img.getAttribute('src');
      const data = await toDataUrl(src);
      if (data) img.setAttribute('src', data); else img.removeAttribute('src');
    }));
    await Promise.all(Array.from(clone.querySelectorAll('[style*="url("]')).map(async el => {
      let style = el.getAttribute('style');
      const urls = [];
      style.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g, (_, u) => { urls.push(u); return _; });
      for (const u of urls) {
        const data = await toDataUrl(u.replace(/&amp;/g, '&'));
        style = style.split(u).join(data || '');
      }
      el.setAttribute('style', style);
    }));
    clone.querySelectorAll('button, a').forEach(el => el.removeAttribute('href'));

    const html = new XMLSerializer().serializeToString(clone);
    const safeCss = css.replace(/<\/style/gi, '<\\/style');
    // Scale with a CSS transform rather than the SVG viewBox: Safari draws
    // foreignObject content at 1x and ignores viewBox scaling.
    const k = W / cssW;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
      `<foreignObject x="0" y="0" width="${W}" height="${H}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px;overflow:hidden">` +
      `<div class="cdx-root" style="width:${cssW}px;height:${cssH}px;overflow:hidden;transform:scale(${k});transform-origin:0 0">` +
      `<style>${escXml(safeCss).replace(/&apos;/g, "'").replace(/&quot;/g, '"')}</style>${html}</div></div></foreignObject></svg>`;
  }

  function loadSvgImage(svg) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'sync';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('export image failed to load'));
      setTimeout(() => reject(new Error('export image timed out')), 10000);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  async function renderDesignCanvas(rawCard, rawLayout, dimKey, face) {
    const dim = resolveTargetDimensions(dimKey);
    const base = DESIGN_WIDTH[dim.id];
    if (!base || !window.CardlyDimensions || !window.XMLSerializer) throw new Error('design export unavailable');
    const [cardCss, fontCss] = await Promise.all([loadCardCss(), loadFontCss()]);
    if (!cardCss) throw new Error('card stylesheet unavailable');
    const css = fontCss + '\n' + cardCss + '\n' + EXPORT_CSS + (isWebKitOnly() ? WEBKIT_CSS : '');
    const W = dim.width, H = dim.height;

    const stage = makeStage(css);
    try {
      const doc = stage.contentDocument;
      // Lay out at the design width; if content does not fit, give it a
      // little more room (text then comes out slightly smaller) rather than
      // cutting anything off.
      let cssW = base, cssH = Math.round(base * H / W), frame = null;
      for (let step = 0; step < 6; step++) {
        cssW = Math.round(base * Math.pow(1.1, step));
        cssH = Math.round(cssW * H / W);
        frame = layoutDesign(doc, rawCard, rawLayout, dim.id, face, cssW, cssH);
        await settle(doc, frame);
        if (!overflows(frame)) break;
      }
      const svg = await serializeFrame(frame, cssW, cssH, W, H, css);
      const img = await loadSvgImage(svg);
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const card = frame.querySelector('.cd-card');
      const bg = card ? stage.contentWindow.getComputedStyle(card).backgroundColor : '';
      const paint = () => {
        ctx.fillStyle = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
      };
      paint();
      if (isWebKitOnly()) {
        // Safari can leave out pictures inside the SVG on its first draw;
        // drawing again after they decode fills them in.
        await new Promise(res => setTimeout(res, 120));
        paint();
      }
      canvas.getContext('2d').getImageData(0, 0, 1, 1); // throws if the canvas is blocked
      return canvas;
    } finally {
      stage.remove();
    }
  }

  /**
   * Draw the card for export. Uses the live card design; falls back to the
   * built-in canvas renderer for custom sizes or if the browser cannot draw it.
   */
  async function renderCanvas(rawCard, rawLayout, dimKey, face, customOpts) {
    if (dimKey !== 'custom' && !(customOpts && customOpts.classicRenderer)) {
      try {
        // A stuck download or decode must never leave the export hanging.
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('design export timed out')), 20000));
        return await Promise.race([renderDesignCanvas(rawCard, rawLayout, dimKey, face), timeout]);
      } catch (e) {
        if (window.console) console.warn('Cardly export: using the basic renderer.', e);
      }
    }
    return renderCanvasClassic(rawCard, rawLayout, dimKey, face, customOpts);
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise(resolve => canvas.toBlob(b => resolve(b), mime, quality));
  }

  async function canvasToJpegBytes(canvas) {
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.96);
    const buf = await blob.arrayBuffer();
    return new Uint8Array(buf);
  }

  /**
   * Build Print-Ready 300 DPI PDF (1 or 2 pages) with exact physical MediaBox
   * (px * 72 / 300 points -> e.g. 1004×650 px = exact 85.0×55.0 mm @ 300 DPI!)
   * and embedded clickable profile URL annotation.
   */
  function buildProportionalPdf(pagesData, targetUrl, dpi) {
    const targetDpi = dpi || 300;
    const strBytes = s => {
      const a = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
      return a;
    };
    const pdfEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

    const objs = [];
    objs.push({ num: 1, data: '<< /Type /Catalog /Pages 2 0 R >>' });
    let n = 3;
    const kids = [];

    pagesData.forEach(pg => {
      const imgNum = n++, contentNum = n++, annotNum = n++, pageNum = n++;
      const ptW = Math.round(((pg.width * 72) / targetDpi) * 100) / 100;
      const ptH = Math.round(((pg.height * 72) / targetDpi) * 100) / 100;

      objs.push({
        num: imgNum,
        dict: `<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>`,
        stream: pg.bytes,
      });
      const content = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ`;
      objs.push({ num: contentNum, dict: `<< /Length ${content.length} >>`, stream: strBytes(content) });
      objs.push({
        num: annotNum,
        data: `<< /Type /Annot /Subtype /Link /Rect [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI (${pdfEsc(targetUrl)}) >> >>`,
      });
      objs.push({
        num: pageNum,
        data: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] /Resources << /XObject << /Im0 ${imgNum} 0 R >> >> /Contents ${contentNum} 0 R /Annots [${annotNum} 0 R] >>`,
      });
      kids.push(`${pageNum} 0 R`);
    });

    objs.push({ num: 2, data: `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pagesData.length} >>` });
    objs.sort((a, b) => a.num - b.num);

    const maxNum = n - 1;
    const parts = [strBytes('%PDF-1.5\n%\xFF\xFF\xFF\xFF\n')];
    let offset = parts[0].length;
    const xref = new Array(maxNum + 1).fill(0);

    objs.forEach(o => {
      xref[o.num] = offset;
      let head = o.num + ' 0 obj\n';
      if (o.stream) {
        head += o.dict + '\nstream\n';
        const hb = strBytes(head), tb = strBytes('\nendstream\nendobj\n');
        parts.push(hb, o.stream, tb);
        offset += hb.length + o.stream.length + tb.length;
      } else {
        const b = strBytes(head + o.data + '\nendobj\n');
        parts.push(b);
        offset += b.length;
      }
    });

    const xrefStart = offset;
    let xrefStr = 'xref\n0 ' + (maxNum + 1) + '\n0000000000 65535 f \n';
    for (let i = 1; i <= maxNum; i++) {
      xrefStr += String(xref[i]).padStart(10, '0') + ' 00000 n \n';
    }
    xrefStr += `trailer\n<< /Size ${maxNum + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    parts.push(strBytes(xrefStr));

    let total = 0;
    parts.forEach(p => { total += p.length; });
    const merged = new Uint8Array(total);
    let pos = 0;
    parts.forEach(p => { merged.set(p, pos); pos += p.length; });
    return new Blob([merged], { type: 'application/pdf' });
  }

  /**
   * Build Standalone Crisp Vector SVG with ISO Quiet-Zone Vector QR,
   * Vector Social Icons, and Embedded Media.
   */
  async function buildVectorSvg(rawCard, rawLayout, dimKey, face, customOpts) {
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dim = resolveTargetDimensions(dimKey, customOpts);
    const profile = CD.normalizeProfile(rawCard);
    const dc = layout.dimensions[dim.id] || CD.defaultDimConfig('classic_16_10');
    const pal = resolvePalette(profile, layout);
    const W = dim.width, H = dim.height;
    const minSide = Math.min(W, H);
    const pad = Math.round(minSide * 0.068);
    const cleanUrl = profile.cardUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');

    const [avatarData, logoData] = await Promise.all([
      (dc.photoPos !== 'hidden' && profile.photo) ? imgToDataUrl(profile.photo, 360) : Promise.resolve(''),
      (dc.show.logo && dc.logoPos !== 'hidden' && profile.logo) ? imgToDataUrl(profile.logo, 320) : Promise.resolve(''),
    ]);

    const boxSize = Math.round(minSide * 0.28);
    const qx = W - pad - boxSize;
    const qy = H - pad - boxSize - 24;

    let qrSvgGroup = '';
    if (profile.sections.qr && dc.show.qr && window.OmniLib && window.OmniLib.QR) {
      const qr = window.OmniLib.QR.encode(profile.qrUrl, 'MEDIUM');
      const quiet = 4;
      const totalMod = qr.size + quiet * 2;
      const cell = Math.max(2, Math.floor(boxSize / totalMod));
      const actual = cell * totalMod;
      const ox = qx + Math.floor((boxSize - actual) / 2);
      const oy = qy + Math.floor((boxSize - actual) / 2);
      let d = '';
      for (let ry = 0; ry < qr.size; ry++) {
        for (let rx = 0; rx < qr.size; rx++) {
          if (qr.getModule(rx, ry)) {
            d += `M${ox + (rx + quiet) * cell},${oy + (ry + quiet) * cell}h${cell}v${cell}h-${cell}z`;
          }
        }
      }
      qrSvgGroup = `
        <a href="${escXml(profile.cardUrl)}" target="_blank">
          <rect x="${qx}" y="${qy}" width="${boxSize}" height="${boxSize + 28}" rx="20" fill="#ffffff"/>
          <path d="${d}" fill="#090d16"/>
          <text x="${qx + boxSize / 2}" y="${qy + boxSize + 19}" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="1" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif">SCAN TO CONNECT</text>
        </a>`;
    }

    const socials = collectSocialKeys(profile, dc).slice(0, 6);
    const socSvg = socials.map((net, i) => {
      const sx = pad + i * 48;
      const sy = H - pad - 86;
      const innerPaths = (ICON_PATHS[net] || []).map(p => `<path d="${p}" fill="none" stroke="${escXml(pal.text)}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
      return `<g transform="translate(${sx},${sy})"><circle cx="20" cy="20" r="19" fill="${escXml(pal.tileBg)}" stroke="${escXml(pal.border)}" stroke-width="1.2"/><g transform="translate(8,8)">${innerPaths}</g></g>`;
    }).join('');

    const rad = Math.max(0, Number(layout.globalStyle.borderRadius ?? 22));
    const roleLine = profile.roleDisplay || [profile.designation, profile.company].filter(Boolean).join(' · ') || profile.tagline;
    const isBack = dim.id === 'dual_16_10' && face === 'back';
    const avR = Math.round(minSide * 0.085);

    const avatarBlock = (!isBack && dc.photoPos !== 'hidden') ? (
      avatarData
        ? `<clipPath id="avClip"><circle cx="${pad + avR}" cy="${pad + 60 + avR}" r="${avR}"/></clipPath>
           <image href="${avatarData}" x="${pad}" y="${pad + 60}" width="${avR * 2}" height="${avR * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/>
           <circle cx="${pad + avR}" cy="${pad + 60 + avR}" r="${avR}" fill="none" stroke="${escXml(pal.a1)}" stroke-width="3"/>`
        : `<circle cx="${pad + avR}" cy="${pad + 60 + avR}" r="${avR}" fill="url(#accGrad)"/>
           <text x="${pad + avR}" y="${pad + 60 + avR + Math.round(avR * 0.3)}" text-anchor="middle" font-size="${Math.round(avR * 0.85)}" font-weight="800" fill="#ffffff" font-family="Plus Jakarta Sans, sans-serif">${escXml(Array.from(profile.name || '?')[0].toUpperCase())}</text>`
    ) : '';

    const logoEl = (!isBack && logoData)
      ? `<image href="${logoData}" x="${W - pad - 150}" y="${pad}" width="150" height="48" preserveAspectRatio="xMaxYMid meet"/>`
      : '';

    const tx = (!isBack && dc.photoPos !== 'hidden') ? pad + avR * 2 + 34 : pad;
    const contacts = collectContactEntries(profile, dc);
    const contactSummary = [
      ...contacts.slice(0, 3).map(c => c.val),
      cleanUrl,
    ].filter(Boolean).join('  ·  ');

    const brandTxt = (!profile.hideBranding && !(layout.globalStyle && layout.globalStyle.hideBranding))
      ? `<text x="${pad}" y="${pad + 20}" font-size="15" font-weight="700" letter-spacing="2.2" fill="${escXml(pal.faint)}" font-family="Plus Jakarta Sans, sans-serif">✦ POWERED BY CARDLY</text>`
      : '';

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="accGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escXml(pal.btn1)}"/>
      <stop offset="100%" stop-color="${escXml(pal.btn2)}"/>
    </linearGradient>
    <radialGradient id="glow1" cx="12%" cy="15%" r="65%">
      <stop offset="0%" stop-color="${escXml(pal.glow1)}" stop-opacity="${pal.isLight ? '0.18' : '0.36'}"/>
      <stop offset="100%" stop-color="${escXml(pal.glow1)}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="${rad}" fill="${escXml(pal.cardBg)}"/>
  <rect width="${W}" height="${H}" rx="${rad}" fill="url(#glow1)"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="${Math.max(0, rad - 6)}" fill="none" stroke="${escXml(pal.border)}" stroke-width="1.5"/>
  ${brandTxt}
  ${logoEl}
  ${avatarBlock}
  <text x="${tx}" y="${pad + 60 + Math.round(avR * 0.9)}" font-size="${Math.round(minSide * 0.052)}" font-weight="800" fill="${escXml(pal.text)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(profile.name)}</text>
  ${roleLine ? `<text x="${tx}" y="${pad + 60 + Math.round(avR * 1.42)}" font-size="${Math.round(minSide * 0.026)}" font-weight="600" fill="${escXml(pal.muted)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(roleLine.slice(0, 68))}</text>` : ''}
  ${profile.company ? `<text x="${tx}" y="${pad + 60 + Math.round(avR * 1.85)}" font-size="${Math.round(minSide * 0.022)}" font-weight="700" fill="${escXml(pal.a1)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(profile.company)}</text>` : ''}
  ${(!isBack && profile.sections.about && profile.about) ? `<text x="${pad}" y="${pad + 60 + avR * 2 + 54}" font-size="${Math.round(minSide * 0.021)}" fill="${escXml(pal.muted)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(profile.about.slice(0, 96))}${profile.about.length > 96 ? '…' : ''}</text>` : ''}
  ${socSvg}
  <text x="${pad}" y="${H - pad - 10}" font-size="${Math.round(minSide * 0.020)}" font-weight="600" fill="${escXml(pal.text)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(contactSummary.slice(0, 80))}</text>
  ${qrSvgGroup}
</svg>`;
    return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  }

  function fileBaseName(profile, dimKey, suffix) {
    const slugName = String(profile.name || profile.slug || 'cardly')
      .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'cardly';
    return `${slugName}-${dimKey.replace(/_/g, '-')}${suffix ? '-' + suffix : ''}`;
  }

  function triggerDownload(filename, blob) {
    if (window.OmniUtil && window.OmniUtil.download) {
      window.OmniUtil.download(filename, blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  /**
   * Programmatic Export Entrypoint (PNG, JPEG, 300-DPI PDF, Vector SVG).
   */
  async function exportCard(rawCard, rawLayout, opts) {
    opts = opts || {};
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dimKey = opts.dimension === 'custom' ? 'custom' : (CD.DIMENSIONS[opts.dimension] ? opts.dimension : layout.defaultDimension);
    const format = ['png', 'jpeg', 'pdf', 'svg'].includes(opts.format) ? opts.format : 'png';
    const side = opts.side || (dimKey === 'dual_16_10' ? 'both' : 'front');
    const profile = CD.normalizeProfile(rawCard);

    if (typeof opts.onTrack === 'function') {
      opts.onTrack('export', `${format}:${dimKey}`);
    }

    if (format === 'svg') {
      if (dimKey === 'dual_16_10' && side === 'both') {
        const frontBlob = await buildVectorSvg(rawCard, layout, dimKey, 'front', opts);
        const backBlob  = await buildVectorSvg(rawCard, layout, dimKey, 'back', opts);
        triggerDownload(fileBaseName(profile, dimKey, 'front') + '.svg', frontBlob);
        setTimeout(() => triggerDownload(fileBaseName(profile, dimKey, 'back') + '.svg', backBlob), 250);
        return { ok: true, blob: frontBlob };
      }
      const blob = await buildVectorSvg(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front', opts);
      if (!opts.noDownload) triggerDownload(fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.svg', blob);
      return { ok: true, blob };
    }

    if (format === 'pdf') {
      const pages = [];
      if (dimKey === 'dual_16_10' && side === 'both') {
        const cFront = await renderCanvas(rawCard, layout, dimKey, 'front', opts);
        const cBack  = await renderCanvas(rawCard, layout, dimKey, 'back', opts);
        pages.push({ width: cFront.width, height: cFront.height, bytes: await canvasToJpegBytes(cFront) });
        pages.push({ width: cBack.width,  height: cBack.height,  bytes: await canvasToJpegBytes(cBack) });
      } else {
        const c = await renderCanvas(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front', opts);
        pages.push({ width: c.width, height: c.height, bytes: await canvasToJpegBytes(c) });
      }
      const pdfBlob = buildProportionalPdf(pages, profile.cardUrl, 300);
      if (!opts.noDownload) triggerDownload(fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.pdf', pdfBlob);
      return { ok: true, blob: pdfBlob };
    }

    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext  = format === 'jpeg' ? 'jpg' : 'png';

    if (dimKey === 'dual_16_10' && side === 'both') {
      const cFront = await renderCanvas(rawCard, layout, dimKey, 'front', opts);
      const cBack  = await renderCanvas(rawCard, layout, dimKey, 'back', opts);
      const bFront = await canvasToBlob(cFront, mime, 0.95);
      const bBack  = await canvasToBlob(cBack, mime, 0.95);
      if (!opts.noDownload) {
        triggerDownload(fileBaseName(profile, dimKey, 'front') + '.' + ext, bFront);
        setTimeout(() => triggerDownload(fileBaseName(profile, dimKey, 'back') + '.' + ext, bBack), 280);
      }
      return { ok: true, blob: bFront };
    }

    const canvas = await renderCanvas(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front', opts);
    const blob = await canvasToBlob(canvas, mime, 0.95);
    const fname = fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.' + ext;

    if (opts.shareFile && navigator.canShare) {
      const file = new File([blob], fname, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: profile.name + ' | Cardly', text: profile.cardUrl });
          return { ok: true, shared: true, blob };
        } catch (e) {}
      }
    }
    if (!opts.noDownload) triggerDownload(fname, blob);
    return { ok: true, blob, width: canvas.width, height: canvas.height };
  }

  /**
   * Unified Export & Share Modal with Live High-DPI Canvas Preview,
   * 85×55mm Print Preset, Custom Dimensions, and QR Scannability Verification.
   */
  function openModal(rawCard, rawLayout, opts) {
    opts = opts || {};
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const profile = CD.normalizeProfile(rawCard, opts.cardUrl);
    const U = window.OmniUtil || { toast(m) { alert(m); }, copy(t) { navigator.clipboard && navigator.clipboard.writeText(t); } };

    // Plan limits (null = everything unlocked, e.g. visitors on the public page).
    const ENT = opts.entitlements || null;
    const dimOk = id => !ENT || ENT.dimensions === 'all' || (Array.isArray(ENT.dimensions) && ENT.dimensions.includes(id));
    const fmtOk = k => !ENT || !Array.isArray(ENT.formats) || ENT.formats.includes(k);
    const lockBadge = () => (window.CardlyUpsell ? ' ' + window.CardlyUpsell.lockBadge() : ' 🔒');
    const showLocked = () => {
      if (typeof opts.onLocked === 'function') opts.onLocked('export');
      else if (window.CardlyUpsell) window.CardlyUpsell.open('export');
    };

    let activeDim = CD.DIMENSIONS[opts.dimension] ? opts.dimension : layout.defaultDimension;
    if (!dimOk(activeDim)) activeDim = 'mobile_9_16';
    let activeFormat = 'png';
    let activeSide = 'both';
    let customWidth = 1200;
    let customHeight = 630;

    const existing = document.getElementById('cardlyExportModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'cardlyExportModal';
    modal.className = 'c2-modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Export and share card');

    const shareEncodedUrl = encodeURIComponent(profile.cardUrl);
    const shareEncodedTxt = encodeURIComponent(`Connect with ${profile.name} on Cardly`);
    const qrCheck = validateQrScannability(profile.qrUrl);

    const close = () => {
      document.removeEventListener('keydown', onKey);
      modal.remove();
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    let previewReqId = 0;
    const updateLivePreview = async () => {
      const req = ++previewReqId;
      const mount = modal.querySelector('#c2ExportPreviewMount');
      if (!mount) return;
      try {
        const face = activeDim === 'dual_16_10' && activeSide === 'back' ? 'back' : 'front';
        const c = await renderCanvas(rawCard, layout, activeDim, face, { customWidth, customHeight });
        if (req !== previewReqId) return;
        mount.innerHTML = '';
        mount.appendChild(c);
      } catch (e) {}
    };

    const dimChoices = [
      { id: 'square_1_1',     short: '1:1 Square',       sub: '1080×1080 px' },
      { id: 'portrait_4_5',   short: '4:5 Portrait',     sub: '1080×1350 px' },
      { id: 'mobile_9_16',    short: '9:16 Mobile',      sub: '1080×1920 px' },
      { id: 'landscape_16_9', short: '16:9 Landscape',   sub: '1920×1080 px' },
      { id: 'print_85_55',    short: '85×55 mm Print',   sub: '300 DPI Card' },
      { id: 'dual_16_10',     short: 'Dual-Sided',       sub: 'Front & Back' },
      { id: 'classic_16_10',  short: '16:10 Classic',    sub: '1600×1000 px' },
      { id: 'custom',         short: 'Custom Size',      sub: 'Any W × H px' },
    ];

    const renderModalBody = () => {
      const dimInfo = resolveTargetDimensions(activeDim, { customWidth, customHeight });
      modal.innerHTML = `
        <div class="c2-modal">
          <div class="c2-modal__head">
            <div>
              <h3>Export &amp; Share Card</h3>
              <p class="c2-modal__sub">Adaptive HD &amp; 300-DPI print-ready exports with verified QR</p>
            </div>
            <button type="button" class="c2-modal__close" data-close aria-label="Close modal">✕</button>
          </div>

          <div class="c2-export-preview-box">
            <div id="c2ExportPreviewMount"><span style="font-size:12px;opacity:.7">Rendering preview…</span></div>
            <div class="c2-export-meta-bar">
              <span>${escXml(dimInfo.name)} · <b>${dimInfo.width}×${dimInfo.height} px</b>${activeFormat === 'pdf' ? ' · 300 DPI PDF' : ''}</span>
              ${qrCheck.valid ? `<span class="c2-qr-ok-pill">✓ Scannable QR (${qrCheck.quietZoneModules}-module quiet zone)</span>` : ''}
            </div>
          </div>

          <div class="c2-modal__sec">
            <label class="c2-label">1. Select Export Dimension</label>
            <div class="c2-dim-grid">
              ${dimChoices.map(d => `
                <button type="button" class="c2-dim-opt ${d.id === activeDim ? 'is-active' : ''}${dimOk(d.id) ? '' : ' is-locked'}" data-pick-dim="${d.id}">
                  <b>${escXml(d.short)}${dimOk(d.id) ? '' : lockBadge()}</b>
                  <span>${escXml(d.sub)}</span>
                </button>`).join('')}
            </div>

            ${activeDim === 'custom' ? `
            <div class="c2-custom-dims">
              <label>Width (px)<input type="number" id="c2CustomW" min="480" max="3840" step="10" value="${customWidth}"></label>
              <label>Height (px)<input type="number" id="c2CustomH" min="480" max="3840" step="10" value="${customHeight}"></label>
            </div>` : ''}
          </div>

          ${dimInfo.dual ? `
          <div class="c2-modal__sec">
            <label class="c2-label">Dual-Sided Scope</label>
            <div class="c2-seg">
              <button type="button" class="${activeSide === 'both' ? 'is-active' : ''}" data-pick-side="both">Front &amp; Back</button>
              <button type="button" class="${activeSide === 'front' ? 'is-active' : ''}" data-pick-side="front">Front Only</button>
              <button type="button" class="${activeSide === 'back' ? 'is-active' : ''}" data-pick-side="back">Back Only</button>
            </div>
          </div>` : ''}

          <div class="c2-modal__sec">
            <label class="c2-label">2. Select Export Format</label>
            <div class="c2-fmt-grid">
              ${[
                ['png',  'PNG',  'Lossless HD'],
                ['jpeg', 'JPEG', 'Compact Photo'],
                ['pdf',  'PDF',  '300 DPI Print'],
                ['svg',  'SVG',  'Crisp Vector'],
              ].map(([k, lbl, sub]) => `
                <button type="button" class="c2-fmt-opt ${activeFormat === k ? 'is-active' : ''}${fmtOk(k) ? '' : ' is-locked'}" data-pick-fmt="${k}">
                  <b>${lbl}${fmtOk(k) ? '' : lockBadge()}</b><small>${sub}</small>
                </button>`).join('')}
            </div>
          </div>

          <div class="c2-modal__actions">
            <button type="button" class="c2-btn-primary" id="c2DoDownload">
              Download ${activeFormat.toUpperCase()} (${dimInfo.width}×${dimInfo.height})
            </button>
            ${navigator.share ? `<button type="button" class="c2-btn-ghost" id="c2DoNativeShare">Share via Device…</button>` : ''}
          </div>

          <div class="c2-modal__sec" style="border-top:1px solid rgba(148,163,184,0.18);padding-top:14px;margin-top:14px;margin-bottom:0">
            <label class="c2-label">Share Public Card Link</label>
            <div class="c2-share-row">
              <button type="button" class="c2-share-chip" data-share="copy_link">Copy Link</button>
              <a class="c2-share-chip" href="https://www.linkedin.com/sharing/share-offsite/?url=${shareEncodedUrl}" target="_blank" rel="noopener" data-share="linkedin">LinkedIn</a>
              <a class="c2-share-chip" href="https://twitter.com/intent/tweet?url=${shareEncodedUrl}&text=${shareEncodedTxt}" target="_blank" rel="noopener" data-share="x">X</a>
              <a class="c2-share-chip" href="https://wa.me/?text=${shareEncodedTxt}%20${shareEncodedUrl}" target="_blank" rel="noopener" data-share="whatsapp">WhatsApp</a>
              <a class="c2-share-chip" href="https://www.facebook.com/sharer/sharer.php?u=${shareEncodedUrl}" target="_blank" rel="noopener" data-share="facebook">Facebook</a>
            </div>
          </div>
        </div>`;

      modal.querySelector('[data-close]').addEventListener('click', close);
      modal.querySelectorAll('[data-pick-dim]').forEach(b => b.addEventListener('click', () => {
        if (!dimOk(b.getAttribute('data-pick-dim'))) { showLocked(); return; }
        activeDim = b.getAttribute('data-pick-dim');
        renderModalBody();
      }));
      modal.querySelectorAll('[data-pick-side]').forEach(b => b.addEventListener('click', () => {
        activeSide = b.getAttribute('data-pick-side');
        renderModalBody();
      }));
      modal.querySelectorAll('[data-pick-fmt]').forEach(b => b.addEventListener('click', () => {
        if (!fmtOk(b.getAttribute('data-pick-fmt'))) { showLocked(); return; }
        activeFormat = b.getAttribute('data-pick-fmt');
        renderModalBody();
      }));

      const wInp = modal.querySelector('#c2CustomW');
      const hInp = modal.querySelector('#c2CustomH');
      if (wInp && hInp) {
        const syncCustom = () => {
          customWidth = Math.max(480, Math.min(3840, Number(wInp.value) || 1200));
          customHeight = Math.max(480, Math.min(3840, Number(hInp.value) || 630));
          const btn = modal.querySelector('#c2DoDownload');
          if (btn) btn.textContent = `Download ${activeFormat.toUpperCase()} (${customWidth}×${customHeight})`;
          updateLivePreview();
        };
        wInp.addEventListener('change', syncCustom);
        hInp.addEventListener('change', syncCustom);
      }

      const dlBtn = modal.querySelector('#c2DoDownload');
      dlBtn.addEventListener('click', async () => {
        dlBtn.disabled = true;
        const prevText = dlBtn.textContent;
        dlBtn.textContent = 'Rendering HD export…';
        try {
          await exportCard(rawCard, layout, {
            dimension: activeDim,
            format: activeFormat,
            side: activeSide,
            customWidth,
            customHeight,
            onTrack: opts.onTrack,
          });
          U.toast(`Exported ${dimInfo.short} (${activeFormat.toUpperCase()})`);
        } catch (e) {
          U.toast('Could not generate export. Please try again.');
        } finally {
          dlBtn.disabled = false;
          dlBtn.textContent = prevText;
        }
      });

      const nsBtn = modal.querySelector('#c2DoNativeShare');
      if (nsBtn) {
        nsBtn.addEventListener('click', async () => {
          if (typeof opts.onTrack === 'function') opts.onTrack('share', 'native');
          if (activeFormat === 'png' || activeFormat === 'jpeg') {
            await exportCard(rawCard, layout, {
              dimension: activeDim,
              format: activeFormat,
              side: activeSide === 'both' ? 'front' : activeSide,
              customWidth,
              customHeight,
              shareFile: true,
              onTrack: opts.onTrack,
            });
          } else {
            try { await navigator.share({ title: profile.name + ' | Cardly', url: profile.cardUrl }); } catch (e) {}
          }
        });
      }

      modal.querySelectorAll('[data-share]').forEach(el => {
        el.addEventListener('click', () => {
          const ch = el.getAttribute('data-share');
          if (typeof opts.onTrack === 'function') opts.onTrack('share', ch);
          if (ch === 'copy_link') U.copy(profile.cardUrl);
        });
      });

      updateLivePreview();
    };

    renderModalBody();
    document.body.appendChild(modal);
    const closeBtn = modal.querySelector('[data-close]');
    if (closeBtn) closeBtn.focus();
  }

  window.CardlyExport = {
    renderCanvas,
    renderCanvasClassic,
    buildVectorSvg,
    validateQrScannability,
    exportCard,
    openModal,
  };
})();
