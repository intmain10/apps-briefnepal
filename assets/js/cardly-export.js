/* =========================================================================
   Cardly 2.0 — Multi-Dimension High-Resolution Export & Sharing Engine
   Formats: PNG, JPEG, PDF (custom MediaBox + clickable link + 2-page Dual),
            and standalone Vector SVG (embedded base64 images + vector QR).
   ========================================================================= */
(function () {
  'use strict';

  const escXml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]
  ));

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
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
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
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
        if (lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxW) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last.trim() + '…';
    }
    return lines;
  }

  function drawAvatar(ctx, img, name, x, y, size, shape, a1, a2) {
    ctx.save();
    const r = shape === 'circle' ? size / 2 : (shape === 'squircle' ? size * 0.28 : size * 0.16);
    roundRect(ctx, x, y, size, size, r);
    ctx.clip();
    if (img) {
      const sc = Math.max(size / img.width, size / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(x, y, x + size, y + size);
      g.addColorStop(0, a1); g.addColorStop(1, a2);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(size * 0.44)}px 'Plus Jakarta Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((name || '?').charAt(0).toUpperCase(), x + size / 2, y + size / 2 + 2);
    }
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, size, size, r);
    ctx.lineWidth = Math.max(3, Math.round(size * 0.025));
    ctx.strokeStyle = a1;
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
    ctx.lineWidth = Math.max(2.5, r * 0.22);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.4, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.06, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.44, cy - r * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  function drawCrispQrTile(ctx, qrUrl, x, y, boxSize, caption) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, x, y, boxSize, caption ? boxSize + 34 : boxSize, Math.round(boxSize * 0.1));
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    if (window.OmniLib && window.OmniLib.QR) {
      const qr = window.OmniLib.QR.encode(qrUrl, 'MEDIUM');
      const margin = 2;
      const modules = qr.size + margin * 2;
      const innerPad = Math.round(boxSize * 0.08);
      const avail = boxSize - innerPad * 2;
      const cell = Math.max(2, Math.floor(avail / modules));
      const actual = cell * modules;
      const ox = x + Math.floor((boxSize - actual) / 2);
      const oy = y + Math.floor((boxSize - actual) / 2);
      ctx.fillStyle = '#0a0f1a';
      for (let ry = 0; ry < qr.size; ry++) {
        for (let rx = 0; rx < qr.size; rx++) {
          if (qr.getModule(rx, ry)) {
            ctx.fillRect(ox + (rx + margin) * cell, oy + (ry + margin) * cell, cell, cell);
          }
        }
      }
    }

    if (caption) {
      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.max(13, Math.round(boxSize * 0.072))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(caption.toUpperCase(), x + boxSize / 2, y + boxSize + 22);
    }
  }

  function resolvePalette(profile, layout) {
    const CD = window.CardlyDimensions;
    const [rawA1, rawA2] = CD.resolveColors(profile, layout);
    const surface = CD.resolveSurface(layout);
    const isLight = surface === 'light';
    const pair = CD.ensureContrastPair ? CD.ensureContrastPair(rawA1, rawA2, surface) : { a1: rawA1, a2: rawA2, ink1: rawA1, ink2: rawA2, glow1: rawA1, glow2: rawA2, btn1: rawA1, btn2: rawA2 };
    const text = layout.globalStyle.textColor || (isLight ? '#0f172a' : '#f8fafc');
    const muted = isLight ? '#334155' : 'rgba(248,250,252,0.82)';
    const faint = isLight ? '#64748b' : 'rgba(248,250,252,0.58)';
    const cardBg = isLight ? '#ffffff' : (layout.themePreset === 'luxury' ? '#09090f' : '#0c1222');
    const tileBg = isLight ? 'rgba(15,23,42,0.055)' : 'rgba(255,255,255,0.085)';
    const border = isLight ? 'rgba(15,23,42,0.13)' : 'rgba(255,255,255,0.17)';
    return { a1: pair.ink1, a2: pair.ink2, glow1: pair.glow1, glow2: pair.glow2, btn1: pair.btn1, btn2: pair.btn2, isLight, text, muted, faint, cardBg, tileBg, border };
  }

  async function paintBackground(ctx, W, H, profile, layout, pal) {
    const g = layout.globalStyle;
    ctx.fillStyle = pal.cardBg;
    ctx.fillRect(0, 0, W, H);

    if (g.bgMode === 'solid') {
      ctx.fillStyle = g.bgSolid || pal.cardBg;
      ctx.fillRect(0, 0, W, H);
    } else if (g.bgMode === 'gradient') {
      const gr = ctx.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, pal.btn1); gr.addColorStop(1, pal.btn2);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    } else if (g.bgMode === 'image' && (profile.cover || profile.photo)) {
      const bgImg = await loadImg(profile.cover || profile.photo);
      if (bgImg) {
        const sc = Math.max(W / bgImg.width, H / bgImg.height);
        ctx.drawImage(bgImg, (W - bgImg.width * sc) / 2, (H - bgImg.height * sc) / 2, bgImg.width * sc, bgImg.height * sc);
        const op = Math.max(0.2, Math.min(0.9, Number(g.bgImageOpacity ?? 45) / 100));
        ctx.fillStyle = pal.isLight ? `rgba(248,250,252,${op})` : `rgba(8,12,22,${op})`;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      if (profile.cover && !pal.isLight) {
        const covImg = await loadImg(profile.cover);
        if (covImg) {
          ctx.save();
          ctx.globalAlpha = 0.22;
          const sc = Math.max(W / covImg.width, H / covImg.height);
          ctx.drawImage(covImg, (W - covImg.width * sc) / 2, (H - covImg.height * sc) / 2, covImg.width * sc, covImg.height * sc);
          ctx.restore();
        }
      }
      if (layout.themePreset === 'glassmorphism' || layout.themePreset === 'luxury' || layout.themePreset === 'modern') {
        const r1 = ctx.createRadialGradient(W * 0.1, H * 0.12, 10, W * 0.1, H * 0.12, Math.max(W, H) * 0.68);
        r1.addColorStop(0, pal.glow1 + (pal.isLight ? '38' : '66'));
        r1.addColorStop(1, 'transparent');
        ctx.fillStyle = r1; ctx.fillRect(0, 0, W, H);

        const r2 = ctx.createRadialGradient(W * 0.9, H * 0.88, 10, W * 0.9, H * 0.88, Math.max(W, H) * 0.65);
        r2.addColorStop(0, pal.glow2 + (pal.isLight ? '30' : '58'));
        r2.addColorStop(1, 'transparent');
        ctx.fillStyle = r2; ctx.fillRect(0, 0, W, H);
      }
    }

    if (layout.themePreset === 'corporate') {
      const bar = ctx.createLinearGradient(0, 0, W, 0);
      bar.addColorStop(0, pal.a1); bar.addColorStop(1, pal.a2);
      ctx.fillStyle = bar;
      ctx.fillRect(0, 0, W, Math.max(14, Math.round(H * 0.018)));
    }

    // Frame border
    if (g.borderStyle !== 'none') {
      ctx.save();
      roundRect(ctx, 18, 18, W - 36, H - 36, Math.max(0, Number(g.borderRadius ?? 24)));
      ctx.lineWidth = g.borderStyle === 'crisp' ? 4 : 2;
      ctx.strokeStyle = layout.themePreset === 'luxury' || g.borderStyle === 'double' || g.borderStyle === 'glow' ? pal.a1 : pal.border;
      ctx.stroke();
      if (layout.themePreset === 'luxury' || g.borderStyle === 'double') {
        roundRect(ctx, 30, 30, W - 60, H - 60, Math.max(0, Number(g.borderRadius ?? 24) - 8));
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pal.border;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function fontSpec(layout, weight, px, display) {
    const f = layout.globalStyle.fontFamily;
    if (display && (f === 'playfair' || layout.themePreset === 'luxury')) {
      return `${weight} ${px}px Georgia, 'Playfair Display', serif`;
    }
    if (display && f === 'clash') {
      return `${weight} ${px}px 'Clash Display', 'Plus Jakarta Sans', sans-serif`;
    }
    if (f === 'mono') {
      return `${weight} ${px}px ui-monospace, 'SF Mono', Menlo, monospace`;
    }
    return `${weight} ${px}px 'Plus Jakarta Sans', 'Satoshi', sans-serif`;
  }

  /**
   * Render high-resolution Canvas for any dimension (and face `'front'` | `'back'` for `dual_16_10`).
   */
  async function renderCanvas(rawCard, rawLayout, dimKey, face) {
    await ensureFonts();
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dim = CD.DIMENSIONS[dimKey] || CD.DIMENSIONS.classic_16_10;
    const profile = CD.normalizeProfile(rawCard);
    const dc = layout.dimensions[dim.id] || CD.defaultDimConfig(dim.id);
    const pal = resolvePalette(profile, layout);

    const W = dim.width, H = dim.height;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    await paintBackground(ctx, W, H, profile, layout, pal);
    const [avatarImg, logoImg] = await Promise.all([
      dc.photoPos !== 'hidden' ? loadImg(profile.photo) : Promise.resolve(null),
      (dc.show.logo && dc.logoPos !== 'hidden') ? loadImg(profile.logo) : Promise.resolve(null),
    ]);

    const pad = Math.round(Math.min(W, H) * (layout.globalStyle.spacing === 'compact' ? 0.055 : (layout.globalStyle.spacing === 'spacious' ? 0.08 : 0.068)));
    const tScale = Number(dc.typeScale || 1);
    const cleanUrl = profile.cardUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    const socialsList = (profile.sections.socials && dc.show.socials)
      ? Object.entries(profile.socials).filter(([, v]) => v).map(([k]) => k) : [];

    // Company logo helper
    const drawLogo = (x, y, maxH, rightAlign) => {
      if (!logoImg) return;
      const h = Math.round(maxH * Number(dc.logoScale || 1));
      const w = Math.round(logoImg.width * (h / Math.max(1, logoImg.height)));
      ctx.drawImage(logoImg, rightAlign ? x - w : x, y, w, h);
    };

    // Dual-Sided Back Face (1600x1000)
    if (dim.id === 'dual_16_10' && face === 'back') {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = pal.faint;
      ctx.font = fontSpec(layout, 700, 20, false);
      ctx.fillText('DIRECT CONTACT & DIGITAL PROFILE', pad, pad + 26);

      ctx.fillStyle = pal.text;
      ctx.font = fontSpec(layout, 800, Math.round(48 * tScale), true);
      ctx.fillText(profile.name, pad, pad + 92);

      const items = [];
      if (profile.sections.contact && dc.show.contact) {
        if (profile.contact.phone) items.push(['Phone', profile.contact.phone]);
        if (profile.contact.phone2) items.push(['Secondary', profile.contact.phone2]);
        if (profile.contact.whatsapp) items.push(['WhatsApp', profile.contact.whatsapp]);
        if (profile.contact.email) items.push(['Email', profile.contact.email]);
        if (profile.contact.website) items.push(['Website', profile.contact.website.replace(/^https?:\/\//, '')]);
        if (profile.contact.address) items.push(['Location', profile.contact.address]);
      }
      if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) {
        items.push(['Portfolio', profile.portfolio.replace(/^https?:\/\//, '')]);
      }
      if (profile.sections.links && dc.show.links !== false && profile.links.length) {
        profile.links.slice(0, 2).forEach(l => items.push([l.label, l.url.replace(/^https?:\/\//, '')]));
      }

      let cy = pad + 155;
      items.slice(0, 5).forEach(([lbl, val]) => {
        roundRect(ctx, pad, cy, 860, 74, 18);
        ctx.fillStyle = pal.tileBg; ctx.fill();
        ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = pal.faint; ctx.font = fontSpec(layout, 700, 17, false);
        ctx.fillText(lbl.toUpperCase(), pad + 24, cy + 30);
        ctx.fillStyle = pal.text; ctx.font = fontSpec(layout, 600, 24, false);
        ctx.fillText(String(val).slice(0, 46), pad + 24, cy + 58);
        cy += 90;
      });

      if (socialsList.length) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, 22, false);
        ctx.fillText('Socials: ' + socialsList.map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' · '), pad, H - pad - 10);
      }

      if (profile.sections.qr && dc.show.qr) {
        const qrBox = 360;
        const qx = W - pad - qrBox - 30;
        const qy = Math.round((H - qrBox - 34) / 2) - 20;
        drawCrispQrTile(ctx, profile.qrUrl, qx, qy, qrBox, 'Scan to Save');
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, 22, false);
        ctx.textAlign = 'center';
        ctx.fillText(cleanUrl, qx + qrBox / 2, qy + qrBox + 76);
      }
      return canvas;
    }

    // Dual-Sided Front Face (1600x1000)
    if (dim.id === 'dual_16_10') {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = pal.faint;
      ctx.font = fontSpec(layout, 700, 21, false);
      ctx.fillText('CARDLY · VERIFIED IDENTITY', pad, pad + 30);
      drawLogo(W - pad, pad, 56, true);

      const avSize = 240;
      const ay = Math.round((H - avSize) / 2);
      if (dc.photoPos !== 'hidden') {
        drawAvatar(ctx, avatarImg, profile.name, pad, ay, avSize, layout.globalStyle.avatarShape, pal.a1, pal.a2);
      }
      const tx = dc.photoPos !== 'hidden' ? pad + avSize + 56 : pad;
      let ns = Math.round(74 * tScale);
      ctx.font = fontSpec(layout, 800, ns, true);
      while (ns > 42 && ctx.measureText(profile.name).width > W - tx - pad - 60) {
        ns -= 4; ctx.font = fontSpec(layout, 800, ns, true);
      }
      ctx.fillStyle = pal.text;
      ctx.fillText(profile.name, tx, ay + 95);
      if (dc.show.badge !== false) {
        drawVerifiedBadge(ctx, tx + ctx.measureText(profile.name).width + 32, ay + 95 - ns * 0.34, 22);
      }
      const roleLine = profile.roleDisplay || profile.designation || profile.tagline;
      if (roleLine) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, Math.round(32 * tScale), false);
        wrapLines(ctx, roleLine, W - tx - pad - 40, 2).forEach((ln, idx) => {
          ctx.fillText(ln, tx, ay + 148 + idx * 38);
        });
      }
      if (profile.company) {
        ctx.fillStyle = pal.a1;
        ctx.font = fontSpec(layout, 700, Math.round(28 * tScale), false);
        ctx.fillText(profile.company, tx, ay + 225);
      }

      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad, H - pad - 54); ctx.lineTo(W - pad, H - pad - 54); ctx.stroke();
      ctx.fillStyle = pal.muted; ctx.font = fontSpec(layout, 600, 22, false);
      ctx.fillText(cleanUrl, pad, H - pad - 12);
      ctx.textAlign = 'right'; ctx.fillStyle = pal.faint;
      ctx.fillText('ONE IDENTITY · MULTIPLE DIMENSIONS', W - pad, H - pad - 12);
      return canvas;
    }

    // Standard Single-Face Dimensions (Classic 16:10, Square 1:1, Portrait 4:5, Mobile 9:16, Landscape 16:9)
    const isTall = H > W;
    const isSquare = W === H;

    drawLogo(W - pad, pad, isTall ? 56 : 50, true);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    if (isTall || isSquare) {
      // Vertical / Square composition
      const avSize = isSquare ? 185 : (dim.id === 'mobile_9_16' ? 250 : 210);
      const center = dc.align === 'center' || isSquare;
      let curY = pad + 20;

      if (dc.photoPos !== 'hidden') {
        const ax = center ? Math.round((W - avSize) / 2) : pad;
        drawAvatar(ctx, avatarImg, profile.name, ax, curY, avSize, layout.globalStyle.avatarShape, pal.a1, pal.a2);
        curY += avSize + 58;
      } else {
        curY += 50;
      }

      let ns = Math.round((dim.id === 'mobile_9_16' ? 70 : 58) * tScale);
      ctx.font = fontSpec(layout, 800, ns, true);
      while (ns > 36 && ctx.measureText(profile.name).width > W - pad * 2 - 56) {
        ns -= 3; ctx.font = fontSpec(layout, 800, ns, true);
      }
      ctx.fillStyle = pal.text;
      ctx.textAlign = center ? 'center' : 'left';
      const nx = center ? W / 2 : pad;
      ctx.fillText(profile.name, nx, curY);
      if (dc.show.badge !== false) {
        const nw = ctx.measureText(profile.name).width;
        drawVerifiedBadge(ctx, center ? (W / 2 + nw / 2 + 26) : (pad + nw + 26), curY - ns * 0.34, 20);
      }
      curY += 46;

      const subRole = profile.roleDisplay || [profile.designation, profile.company].filter(Boolean).join(' · ') || profile.tagline;
      if (subRole) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, Math.round(30 * tScale), false);
        const rLines = wrapLines(ctx, subRole, W - pad * 2, 2);
        rLines.forEach(ln => { ctx.fillText(ln, nx, curY); curY += 38; });
      }

      if (profile.sections.about && dc.show.bio && profile.about) {
        curY += 14;
        ctx.fillStyle = pal.faint;
        ctx.font = fontSpec(layout, 500, Math.round(25 * tScale), false);
        const bLines = wrapLines(ctx, profile.about, W - pad * 2, dim.id === 'mobile_9_16' ? 4 : 2);
        bLines.forEach(ln => { ctx.fillText(ln, nx, curY); curY += 34; });
      }

      if (profile.sections.skills && dc.show.skills && profile.skills.length) {
        curY += 20;
        ctx.font = fontSpec(layout, 600, 22, false);
        ctx.fillStyle = pal.a1;
        ctx.fillText(profile.skills.slice(0, 5).join('  •  '), nx, curY);
        curY += 40;
      }

      if (dim.id === 'mobile_9_16' && profile.sections.contact && dc.show.contact) {
        curY += 24;
        const cRows = [];
        if (profile.contact.phone) cRows.push(['Phone', profile.contact.phone]);
        if (profile.contact.email) cRows.push(['Email', profile.contact.email]);
        if (profile.contact.website) cRows.push(['Website', profile.contact.website.replace(/^https?:\/\//, '')]);
        cRows.slice(0, 3).forEach(([lbl, val]) => {
          roundRect(ctx, pad, curY, W - pad * 2, 82, 20);
          ctx.fillStyle = pal.tileBg; ctx.fill();
          ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillStyle = pal.faint; ctx.font = fontSpec(layout, 700, 17, false);
          ctx.fillText(lbl.toUpperCase(), pad + 26, curY + 32);
          ctx.fillStyle = pal.text; ctx.font = fontSpec(layout, 600, 25, false);
          ctx.fillText(String(val).slice(0, 42), pad + 26, curY + 63);
          curY += 98;
        });
      }

      // Bottom Bento QR dock
      const dockH = isSquare ? 250 : 270;
      const dockY = H - pad - dockH;
      roundRect(ctx, pad, dockY, W - pad * 2, dockH, 26);
      ctx.fillStyle = pal.tileBg; ctx.fill();
      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = pal.text;
      ctx.font = fontSpec(layout, 800, 32, true);
      ctx.fillText('Scan to Connect', pad + 34, dockY + 86);
      ctx.fillStyle = pal.muted;
      ctx.font = fontSpec(layout, 600, 24, false);
      ctx.fillText(cleanUrl, pad + 34, dockY + 128);
      if (socialsList.length) {
        ctx.fillStyle = pal.faint;
        ctx.font = fontSpec(layout, 600, 20, false);
        ctx.fillText(socialsList.slice(0, 5).map(s => s.toUpperCase()).join(' · '), pad + 34, dockY + 174);
      }

      if (profile.sections.qr && dc.show.qr) {
        const qs = dockH - 44;
        drawCrispQrTile(ctx, profile.qrUrl, W - pad - qs - 24, dockY + 22, qs, '');
      }
    } else {
      // Horizontal composition (Classic 16:10 = 1600x1000, Landscape 16:9 = 1920x1080)
      const qrSize = dim.id === 'landscape_16_9' ? 350 : 310;
      const rightColW = qrSize + 80;
      const leftMaxW = W - pad * 2 - rightColW - 40;

      ctx.fillStyle = pal.faint;
      ctx.font = fontSpec(layout, 700, 20, false);
      ctx.fillText('CARDLY · DIGITAL IDENTITY', pad, pad + 26);

      let curY = pad + 76;
      const avSize = dim.id === 'landscape_16_9' ? 210 : 185;
      let textX = pad;
      if (dc.photoPos !== 'hidden') {
        drawAvatar(ctx, avatarImg, profile.name, pad, curY, avSize, layout.globalStyle.avatarShape, pal.a1, pal.a2);
        textX = pad + avSize + 44;
      }

      let ns = Math.round(64 * tScale);
      ctx.font = fontSpec(layout, 800, ns, true);
      while (ns > 38 && ctx.measureText(profile.name).width > (W - textX - rightColW - pad - 50)) {
        ns -= 3; ctx.font = fontSpec(layout, 800, ns, true);
      }
      ctx.fillStyle = pal.text;
      ctx.fillText(profile.name, textX, curY + 78);
      if (dc.show.badge !== false) {
        drawVerifiedBadge(ctx, textX + ctx.measureText(profile.name).width + 28, curY + 78 - ns * 0.34, 21);
      }

      const roleStr = profile.roleDisplay || profile.designation || profile.tagline;
      if (roleStr) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, Math.round(30 * tScale), false);
        wrapLines(ctx, roleStr, W - textX - rightColW - pad - 20, 2).forEach((ln, idx) => {
          ctx.fillText(ln, textX, curY + 126 + idx * 36);
        });
      }
      if (profile.company) {
        ctx.fillStyle = pal.a1;
        ctx.font = fontSpec(layout, 700, Math.round(26 * tScale), false);
        ctx.fillText(profile.company, textX, curY + 198);
      }

      curY += avSize + 52;
      if (profile.sections.about && dc.show.bio && profile.about) {
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 500, Math.round(24 * tScale), false);
        wrapLines(ctx, profile.about, leftMaxW, 3).forEach(ln => {
          ctx.fillText(ln, pad, curY); curY += 34;
        });
        curY += 14;
      }

      if (profile.sections.skills && dc.show.skills && profile.skills.length) {
        ctx.fillStyle = pal.a1;
        ctx.font = fontSpec(layout, 600, 21, false);
        ctx.fillText(profile.skills.slice(0, 6).join('  •  ').slice(0, 74), pad, curY + 16);
      }

      if (profile.sections.contact && dc.show.contact) {
        const meta = [
          profile.contact.phone,
          profile.contact.whatsapp && profile.contact.whatsapp !== profile.contact.phone ? ('WA: ' + profile.contact.whatsapp) : '',
          profile.contact.email,
          profile.contact.website ? profile.contact.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : '',
          profile.contact.address,
        ].filter(Boolean);
        if (meta.length) {
          ctx.fillStyle = pal.text;
          ctx.font = fontSpec(layout, 600, 22, false);
          ctx.fillText(meta.slice(0, 4).join('   ·   ').slice(0, 76), pad, H - pad - 54);
        }
      }
      if (socialsList.length) {
        ctx.fillStyle = pal.faint;
        ctx.font = fontSpec(layout, 600, 20, false);
        ctx.fillText(socialsList.map(s => s.toUpperCase()).join('  ·  '), pad, H - pad - 14);
      }

      // Divider + Right QR zone
      const divX = W - pad - rightColW;
      ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(divX, pad + 50); ctx.lineTo(divX, H - pad); ctx.stroke();

      if (profile.sections.qr && dc.show.qr) {
        const qx = divX + Math.round((rightColW - qrSize) / 2) + 12;
        const qy = Math.round((H - qrSize - 40) / 2);
        drawCrispQrTile(ctx, profile.qrUrl, qx, qy, qrSize, 'Scan Profile');
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.muted;
        ctx.font = fontSpec(layout, 600, 21, false);
        ctx.fillText(cleanUrl, qx + qrSize / 2, qy + qrSize + 72);
      }
    }

    return canvas;
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise(resolve => canvas.toBlob(b => resolve(b), mime, quality));
  }

  async function canvasToJpegBytes(canvas) {
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
    const buf = await blob.arrayBuffer();
    return new Uint8Array(buf);
  }

  /**
   * Build a custom-proportioned PDF (1 or 2 pages) with clickable card URL link!
   */
  function buildProportionalPdf(pagesData, targetUrl) {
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
      // Scale pixel canvas cleanly to PDF points (72 pt/in; 360pt base on shorter/standard side)
      const ptW = Math.round((pg.width / 4) * 100) / 100;
      const ptH = Math.round((pg.height / 4) * 100) / 100;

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
   * Build a standalone crisp Vector SVG with vector QR path & embedded base64 media!
   */
  async function buildVectorSvg(rawCard, rawLayout, dimKey, face) {
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dim = CD.DIMENSIONS[dimKey] || CD.DIMENSIONS.classic_16_10;
    const profile = CD.normalizeProfile(rawCard);
    const dc = layout.dimensions[dim.id] || CD.defaultDimConfig(dim.id);
    const pal = resolvePalette(profile, layout);
    const W = dim.width, H = dim.height;
    const pad = Math.round(Math.min(W, H) * 0.068);
    const cleanUrl = profile.cardUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

    const [avatarData, logoData] = await Promise.all([
      (dc.photoPos !== 'hidden' && profile.photo) ? imgToDataUrl(profile.photo, 360) : Promise.resolve(''),
      (dc.show.logo && dc.logoPos !== 'hidden' && profile.logo) ? imgToDataUrl(profile.logo, 320) : Promise.resolve(''),
    ]);

    // Build vector QR path
    let qrSvgGroup = '';
    if (profile.sections.qr && dc.show.qr && window.OmniLib && window.OmniLib.QR) {
      const qr = window.OmniLib.QR.encode(profile.qrUrl, 'MEDIUM');
      const margin = 2;
      const totalMod = qr.size + margin * 2;
      const boxSize = Math.round(Math.min(W, H) * 0.28);
      const cell = Math.max(2, Math.floor((boxSize - 24) / totalMod));
      const actual = cell * totalMod;
      const qx = W - pad - boxSize;
      const qy = H - pad - boxSize;
      const ox = qx + Math.floor((boxSize - actual) / 2);
      const oy = qy + Math.floor((boxSize - actual) / 2);
      let d = '';
      for (let ry = 0; ry < qr.size; ry++) {
        for (let rx = 0; rx < qr.size; rx++) {
          if (qr.getModule(rx, ry)) {
            d += `M${ox + (rx + margin) * cell},${oy + (ry + margin) * cell}h${cell}v${cell}h-${cell}z`;
          }
        }
      }
      qrSvgGroup = `
        <a href="${escXml(profile.cardUrl)}" target="_blank">
          <rect x="${qx}" y="${qy}" width="${boxSize}" height="${boxSize}" rx="22" fill="#ffffff"/>
          <path d="${d}" fill="#0a0f1a"/>
        </a>`;
    }

    const rad = Math.max(0, Number(layout.globalStyle.borderRadius ?? 24));
    const roleLine = [profile.designation, profile.company].filter(Boolean).join(' · ') || profile.tagline;
    const isBack = dim.id === 'dual_16_10' && face === 'back';

    const avatarBlock = (!isBack && dc.photoPos !== 'hidden') ? (
      avatarData
        ? `<clipPath id="avClip"><circle cx="${pad + 90}" cy="${pad + 150}" r="90"/></clipPath>
           <image href="${avatarData}" x="${pad}" y="${pad + 60}" width="180" height="180" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/>
           <circle cx="${pad + 90}" cy="${pad + 150}" r="90" fill="none" stroke="${escXml(pal.a1)}" stroke-width="4"/>`
        : `<circle cx="${pad + 90}" cy="${pad + 150}" r="90" fill="url(#accGrad)"/>
           <text x="${pad + 90}" y="${pad + 174}" text-anchor="middle" font-size="74" font-weight="800" fill="#ffffff" font-family="Plus Jakarta Sans, sans-serif">${escXml((profile.name || '?').charAt(0).toUpperCase())}</text>`
    ) : '';

    const logoEl = (!isBack && logoData)
      ? `<image href="${logoData}" x="${W - pad - 150}" y="${pad}" width="150" height="52" preserveAspectRatio="xMaxYMid meet"/>`
      : '';

    const tx = (!isBack && dc.photoPos !== 'hidden') ? pad + 225 : pad;
    const contactSummary = [
      profile.sections.contact && profile.contact.email ? profile.contact.email : '',
      profile.sections.contact && profile.contact.phone ? profile.contact.phone : '',
      cleanUrl,
    ].filter(Boolean).join('  ·  ');

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="accGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escXml(pal.a1)}"/>
      <stop offset="100%" stop-color="${escXml(pal.a2)}"/>
    </linearGradient>
    <radialGradient id="glow1" cx="12%" cy="15%" r="65%">
      <stop offset="0%" stop-color="${escXml(pal.a1)}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${escXml(pal.a1)}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="${rad}" fill="${escXml(pal.cardBg)}"/>
  <rect width="${W}" height="${H}" rx="${rad}" fill="url(#glow1)"/>
  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="${Math.max(0, rad - 6)}" fill="none" stroke="${escXml(pal.border)}" stroke-width="2"/>
  <text x="${pad}" y="${pad + 22}" font-size="18" font-weight="700" letter-spacing="3" fill="${escXml(pal.faint)}" font-family="Plus Jakarta Sans, sans-serif">CARDLY · ${isBack ? 'DIRECT CONTACT' : 'DIGITAL IDENTITY'}</text>
  ${logoEl}
  ${avatarBlock}
  <text x="${tx}" y="${pad + 135}" font-size="56" font-weight="800" fill="${escXml(pal.text)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(profile.name)}</text>
  ${roleLine ? `<text x="${tx}" y="${pad + 185}" font-size="28" font-weight="600" fill="${escXml(pal.muted)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(roleLine)}</text>` : ''}
  ${(!isBack && profile.sections.about && profile.about) ? `<text x="${pad}" y="${pad + 310}" font-size="23" fill="${escXml(pal.muted)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(profile.about.slice(0, 95))}${profile.about.length > 95 ? '…' : ''}</text>` : ''}
  <text x="${pad}" y="${H - pad - 12}" font-size="22" font-weight="600" fill="${escXml(pal.text)}" font-family="Plus Jakarta Sans, sans-serif">${escXml(contactSummary)}</text>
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
   * Programmatic export entrypoint: exports a card in PNG, JPEG, PDF, or SVG.
   * @param {object} rawCard
   * @param {object} rawLayout
   * @param {object} opts { dimension, format: 'png'|'jpeg'|'pdf'|'svg', side: 'both'|'front'|'back', shareFile: bool, onTrack: fn }
   */
  async function exportCard(rawCard, rawLayout, opts) {
    opts = opts || {};
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const dimKey = CD.DIMENSIONS[opts.dimension] ? opts.dimension : layout.defaultDimension;
    const format = ['png', 'jpeg', 'pdf', 'svg'].includes(opts.format) ? opts.format : 'png';
    const side = opts.side || (dimKey === 'dual_16_10' ? 'both' : 'front');
    const profile = CD.normalizeProfile(rawCard);

    if (typeof opts.onTrack === 'function') {
      opts.onTrack('export', `${format}:${dimKey}`);
    }

    if (format === 'svg') {
      if (dimKey === 'dual_16_10' && side === 'both') {
        const frontBlob = await buildVectorSvg(rawCard, layout, dimKey, 'front');
        const backBlob  = await buildVectorSvg(rawCard, layout, dimKey, 'back');
        triggerDownload(fileBaseName(profile, dimKey, 'front') + '.svg', frontBlob);
        setTimeout(() => triggerDownload(fileBaseName(profile, dimKey, 'back') + '.svg', backBlob), 250);
        return { ok: true };
      }
      const blob = await buildVectorSvg(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front');
      triggerDownload(fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.svg', blob);
      return { ok: true, blob };
    }

    if (format === 'pdf') {
      const pages = [];
      if (dimKey === 'dual_16_10' && side === 'both') {
        const cFront = await renderCanvas(rawCard, layout, dimKey, 'front');
        const cBack  = await renderCanvas(rawCard, layout, dimKey, 'back');
        pages.push({ width: cFront.width, height: cFront.height, bytes: await canvasToJpegBytes(cFront) });
        pages.push({ width: cBack.width,  height: cBack.height,  bytes: await canvasToJpegBytes(cBack) });
      } else {
        const c = await renderCanvas(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front');
        pages.push({ width: c.width, height: c.height, bytes: await canvasToJpegBytes(c) });
      }
      const pdfBlob = buildProportionalPdf(pages, profile.cardUrl);
      triggerDownload(fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.pdf', pdfBlob);
      return { ok: true, blob: pdfBlob };
    }

    // PNG or JPEG
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext  = format === 'jpeg' ? 'jpg' : 'png';

    if (dimKey === 'dual_16_10' && side === 'both') {
      const cFront = await renderCanvas(rawCard, layout, dimKey, 'front');
      const cBack  = await renderCanvas(rawCard, layout, dimKey, 'back');
      // Combine into a crisp side-by-side / stacked showcase sheet OR download both!
      // Downloading both high-res 1600x1000 front & back files preserves exact 1600x1000 resolution!
      const bFront = await canvasToBlob(cFront, mime, 0.94);
      const bBack  = await canvasToBlob(cBack, mime, 0.94);
      triggerDownload(fileBaseName(profile, dimKey, 'front') + '.' + ext, bFront);
      setTimeout(() => triggerDownload(fileBaseName(profile, dimKey, 'back') + '.' + ext, bBack), 280);
      return { ok: true };
    }

    const canvas = await renderCanvas(rawCard, layout, dimKey, side === 'back' ? 'back' : 'front');
    const blob = await canvasToBlob(canvas, mime, 0.94);
    const fname = fileBaseName(profile, dimKey, dimKey === 'dual_16_10' ? side : '') + '.' + ext;

    if (opts.shareFile && navigator.canShare) {
      const file = new File([blob], fname, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: profile.name + ' | Cardly', text: profile.cardUrl });
          return { ok: true, shared: true };
        } catch (e) {}
      }
    }
    triggerDownload(fname, blob);
    return { ok: true, blob };
  }

  /**
   * Open the unified Multi-Dimension Export & Social Share Modal.
   */
  function openModal(rawCard, rawLayout, opts) {
    opts = opts || {};
    const CD = window.CardlyDimensions;
    const layout = CD.normalizeLayout(rawLayout);
    const profile = CD.normalizeProfile(rawCard, opts.cardUrl);
    const U = window.OmniUtil || { toast(m) { alert(m); }, copy(t) { navigator.clipboard && navigator.clipboard.writeText(t); } };

    let activeDim = CD.DIMENSIONS[opts.dimension] ? opts.dimension : layout.defaultDimension;
    let activeFormat = 'png';
    let activeSide = 'both';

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

    const renderModalBody = () => {
      const dimInfo = CD.DIMENSIONS[activeDim];
      modal.innerHTML = `
        <div class="c2-modal">
          <div class="c2-modal__head">
            <div>
              <h3>Export &amp; Share Card</h3>
              <p class="c2-modal__sub">High-resolution downloads with embedded scannable QR</p>
            </div>
            <button type="button" class="c2-modal__close" data-close aria-label="Close modal">✕</button>
          </div>

          <div class="c2-modal__sec">
            <label class="c2-label">1. Select Card Dimension</label>
            <div class="c2-dim-grid">
              ${Object.values(CD.DIMENSIONS).map(d => `
                <button type="button" class="c2-dim-opt ${d.id === activeDim ? 'is-active' : ''}" data-pick-dim="${d.id}">
                  <b>${escXml(d.short)}</b>
                  <span>${escXml(d.ratio)} · ${d.width}×${d.height}</span>
                </button>`).join('')}
            </div>
          </div>

          ${dimInfo.dual ? `
          <div class="c2-modal__sec">
            <label class="c2-label">Dual-Sided Export Scope</label>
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
                ['pdf',  'PDF',  dimInfo.dual && activeSide === 'both' ? '2-Page Print' : 'Print + Link'],
                ['svg',  'SVG',  'Crisp Vector'],
              ].map(([k, lbl, sub]) => `
                <button type="button" class="c2-fmt-opt ${activeFormat === k ? 'is-active' : ''}" data-pick-fmt="${k}">
                  <b>${lbl}</b><small>${sub}</small>
                </button>`).join('')}
            </div>
          </div>

          <div class="c2-modal__actions">
            <button type="button" class="c2-btn-primary" id="c2DoDownload">
              Download ${activeFormat.toUpperCase()} (${dimInfo.width}×${dimInfo.height})
            </button>
            ${navigator.share ? `<button type="button" class="c2-btn-ghost" id="c2DoNativeShare">Share via Device…</button>` : ''}
          </div>

          <div class="c2-modal__sec" style="border-top:1px solid rgba(148,163,184,0.18);padding-top:14px;margin-top:14px">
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
        activeDim = b.getAttribute('data-pick-dim');
        renderModalBody();
      }));
      modal.querySelectorAll('[data-pick-side]').forEach(b => b.addEventListener('click', () => {
        activeSide = b.getAttribute('data-pick-side');
        renderModalBody();
      }));
      modal.querySelectorAll('[data-pick-fmt]').forEach(b => b.addEventListener('click', () => {
        activeFormat = b.getAttribute('data-pick-fmt');
        renderModalBody();
      }));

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
          if (ch === 'copy_link') {
            U.copy(profile.cardUrl);
          }
          if (typeof opts.onTrack === 'function') opts.onTrack('share', ch);
        });
      });
    };

    function close() {
      document.removeEventListener('keydown', onKey);
      modal.remove();
    }
    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    document.addEventListener('keydown', onKey);

    renderModalBody();
    document.body.appendChild(modal);
    const firstBtn = modal.querySelector('button');
    if (firstBtn) firstBtn.focus();
  }

  window.CardlyExport = {
    renderCanvas,
    buildProportionalPdf,
    buildVectorSvg,
    exportCard,
    openModal,
  };
})();
