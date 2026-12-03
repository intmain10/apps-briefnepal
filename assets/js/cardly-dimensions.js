/* =========================================================================
   Cardly 2.0 — Multi-Dimensional Card Rendering Engine
   Shared across Card Editor, Public Card Page, and Export Preview.
   One Single Source of Truth for profile data; distinct Bento-engineered
   compositions and calibrated WCAG AA color tokens for every aspect ratio.
   ========================================================================= */
(function () {
  'use strict';

  const DIMENSIONS = {
    classic_16_10:  { id: 'classic_16_10',  name: 'Classic Business Card', short: 'Classic',   ratio: '16:10', width: 1600, height: 1000, dual: false },
    square_1_1:     { id: 'square_1_1',     name: 'Square',                short: 'Square',    ratio: '1:1',   width: 1080, height: 1080, dual: false },
    portrait_4_5:   { id: 'portrait_4_5',   name: 'Portrait',              short: 'Portrait',  ratio: '4:5',   width: 1080, height: 1350, dual: false },
    mobile_9_16:    { id: 'mobile_9_16',    name: 'Full-screen Mobile',    short: 'Mobile',    ratio: '9:16',  width: 1080, height: 1920, dual: false },
    landscape_16_9: { id: 'landscape_16_9', name: 'Landscape',             short: 'Landscape', ratio: '16:9',  width: 1920, height: 1080, dual: false },
    dual_16_10:     { id: 'dual_16_10',     name: 'Dual-sided 3D Card',    short: 'Dual 3D',   ratio: '16:10', width: 1600, height: 1000, dual: true },
  };

  const THEMES = {
    glassmorphism: { name: 'Glassmorphism', desc: 'Frosted translucent Bento layers over vibrant aurora light' },
    minimal:       { name: 'Minimal',       desc: 'Clean Swiss architectural paper surface with crisp hairlines' },
    corporate:     { name: 'Corporate',     desc: 'Structured executive hierarchy with brand accent header' },
    luxury:        { name: 'Luxury',        desc: 'Obsidian & metallic double-frame with editorial serif accents' },
    modern:        { name: 'Modern Bento',  desc: 'Modular Bento tiles and high-contrast brand blocks' },
  };

  const FONTS = {
    jakarta:  { name: 'Plus Jakarta Sans', family: "'Plus Jakarta Sans', -apple-system, sans-serif" },
    clash:    { name: 'Clash Display',     family: "'Clash Display', 'Plus Jakarta Sans', sans-serif" },
    satoshi:  { name: 'Satoshi',           family: "'Satoshi', -apple-system, sans-serif" },
    playfair: { name: 'Playfair Editorial',family: "Georgia, 'Playfair Display', serif" },
    mono:     { name: 'JetBrains Mono',    family: "ui-monospace, 'SF Mono', Menlo, monospace" },
  };

  const TEMPLATES = {
    creator:      ['#f59e0b', '#ef4444'],
    business:     ['#0071e3', '#1e3a8a'],
    freelancer:   ['#10b981', '#06b6d4'],
    developer:    ['#6366f1', '#8b5cf6'],
    student:      ['#06b6d4', '#3b82f6'],
    music:        ['#ec4899', '#8b5cf6'],
    photographer: ['#0f172a', '#475569'],
    gym:          ['#ef4444', '#f59e0b'],
    startup:      ['#7c3aed', '#2997ff'],
    doctor:       ['#06b6d4', '#10b981'],
    realestate:   ['#0ea5e9', '#0369a1'],
    wedding:      ['#f472b6', '#c084fc'],
    event:        ['#8b5cf6', '#ec4899'],
    default:      ['#0071e3', '#7c3aed'],
  };

  const SOCIAL_SVGS = {
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/>',
    linkedin:  '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v7M7 7v.01M11 17v-4a2 2 0 0 1 4 0v4M11 17v-7"/>',
    x:         '<path d="M4 4l16 16M20 4L4 20"/>',
    facebook:  '<path d="M14 8h2V5h-2a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2l1-3h-3V8a1 1 0 0 1 1-1z"/>',
    github:    '<path d="M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5a3 3 0 0 0-.9-2.5c3-.3 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.3a12.3 12.3 0 0 0-6 0C6 2.7 4.9 3 4.9 3a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.4 10c0 5 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V22"/>',
    youtube:   '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor" stroke="none"/>',
    spotify:   '<circle cx="12" cy="12" r="10"/><path d="M7.5 14.5c3-1 6-.8 8.5.7M7 11.3c3.5-1.1 7-.8 9.8 1M7.6 8.2c3.8-1 7.6-.6 10 1"/>',
  };

  const ICONS = {
    phone:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    whatsapp:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20l1.3-5.3A8.4 8.4 0 1 1 21 11.5z"/><path d="M9.2 9.2c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .4-.1.6l-.5.6c.5.9 1.3 1.7 2.2 2.2l.6-.5c.2-.1.4-.2.6-.1l1.4.6c.3.1.4.3.4.5v.5c0 .3-.1.6-.5.8-.5.3-1.3.4-2.1.1-1.9-.6-3.7-2.4-4.3-4.3-.3-.8-.2-1.6.1-2.3z"/></svg>',
    mail:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    globe:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pin:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    link:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    ext:       '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>',
    addUser:   '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
    flip:      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2.1l4 4-4 4"/><path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4"/><path d="M21 11.8v2a4 4 0 0 1-4 4H4.2"/></svg>',
    arrow:     '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* =========================================================================
     WCAG Relative Luminance & Surface-Calibrated Color Engine
     Guarantees >= 4.5:1 readable accent ink & vibrant gradients across all
     templates (including dark templates like photographer/business) and all
     dimensions, independent of host-page OS theme.
     ========================================================================= */
  function hexToRgb(hex) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }
    return [37, 99, 235];
  }

  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + [clamp(r), clamp(g), clamp(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  function mixHex(hexA, hexB, weightB) {
    const [r1, g1, b1] = hexToRgb(hexA);
    const [r2, g2, b2] = hexToRgb(hexB);
    const w = Math.max(0, Math.min(1, weightB));
    return rgbToHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w);
  }

  function relLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(hex1, hex2) {
    const l1 = relLuminance(hex1);
    const l2 = relLuminance(hex2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function calibrateAccentForSurface(hex, surface) {
    const bg = surface === 'dark' ? '#0c1222' : '#ffffff';
    const target = surface === 'dark' ? '#e0f2fe' : '#0f172a';
    if (contrastRatio(hex, bg) >= 4.55) return hex;
    let lo = 0, hi = 1, best = target;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const cand = mixHex(hex, target, mid);
      if (contrastRatio(cand, bg) >= 4.55) {
        best = cand;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return best;
  }

  function calibrateGlowStop(hex) {
    const lum = relLuminance(hex);
    if (lum < 0.06) return mixHex(hex, '#38bdf8', 0.48);
    if (lum < 0.12) return mixHex(hex, '#60a5fa', 0.32);
    return hex;
  }

  function ensureContrastPair(a1, a2, surface) {
    return {
      a1,
      a2,
      ink1: calibrateAccentForSurface(a1, surface),
      ink2: calibrateAccentForSurface(a2, surface),
      glow1: calibrateGlowStop(a1),
      glow2: calibrateGlowStop(a2),
      btn1: relLuminance(a1) < 0.06 ? mixHex(a1, '#2563eb', 0.55) : a1,
      btn2: relLuminance(a2) < 0.06 ? mixHex(a2, '#4f46e5', 0.55) : a2,
    };
  }

  function socialSvg(net) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SOCIAL_SVGS[net] || '<circle cx="12" cy="12" r="9"/>'}</svg>`;
  }

  function verifiedSeal(verified) {
    const label = verified ? 'Verified Cardly identity' : 'Cardly member';
    const c1 = verified ? '#38bdf8' : '#60a5fa';
    const c2 = verified ? '#1d4ed8' : '#3b82f6';
    return `<span class="cd-badge" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${c2}" d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12z"/><circle cx="12" cy="12" r="6.5" fill="${c1}" opacity="0.22"/><path d="M8.3 12.3l2.5 2.5 5.4-5.4" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  }

  function parseRoleCompany(tagline) {
    const t = String(tagline || '').trim();
    if (!t) return ['', ''];
    const parts = t.split(/\s*(?:\|\||\||•|·|;|—|–)\s*/).filter(Boolean);
    const role = parts[0] ? parts[0].replace(/\s*@.*$/, '').trim() : t;
    let comp = '';
    const mAt = t.match(/@\s*([A-Za-z0-9][\w .&'-]{1,40})/);
    const mWord = t.match(/\bat\s+([A-Z0-9][\w .&'-]{1,40})/);
    if (mAt) comp = mAt[1].trim();
    else if (mWord) comp = mWord[1].trim();
    comp = comp.replace(/\s*[|/,•·].*$/, '').trim();
    return [role, comp];
  }

  function defaultDimConfig(dim) {
    const allShow = {
      qr: true, bio: true, socials: true, contact: true,
      links: true, skills: true, gallery: true, logo: true, badge: true, portfolio: true,
    };
    const map = {
      classic_16_10:  { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'links', 'skills', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      square_1_1:     { align: 'center', typeScale: 1, photoPos: 'center', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'links', 'skills', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      portrait_4_5:   { align: 'center', typeScale: 1, photoPos: 'center', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'cta', 'contact', 'links', 'skills', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      mobile_9_16:    { align: 'left',   typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'socials', 'cta', 'contact', 'links', 'skills', 'gallery', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      landscape_16_9: { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-left',  logoScale: 1, blocks: ['identity', 'bio', 'contact', 'links', 'skills', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      dual_16_10:     { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, frontAlign: 'left', backAlign: 'split', blocks: ['identity', 'bio', 'skills', 'branding'], backBlocks: ['contact', 'links', 'portfolio', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
    };
    return JSON.parse(JSON.stringify(map[dim] || map.classic_16_10));
  }

  function defaultLayout() {
    const dimensions = {};
    Object.keys(DIMENSIONS).forEach(k => { dimensions[k] = defaultDimConfig(k); });
    return {
      defaultDimension: 'mobile_9_16',
      themePreset: 'glassmorphism',
      globalStyle: {
        fontFamily: 'jakarta',
        surfaceMode: 'auto',
        bgMode: 'theme',
        bgSolid: '#0b1220',
        bgGradFrom: '',
        bgGradTo: '',
        bgGradAngle: 135,
        bgImageOpacity: 45,
        accentColor: '',
        textColor: '',
        borderStyle: 'subtle',
        borderRadius: 24,
        spacing: 'comfortable',
        avatarShape: 'circle',
      },
      dimensions,
    };
  }

  function normalizeLayout(raw) {
    const base = defaultLayout();
    if (!raw || typeof raw !== 'object') return base;
    const out = {
      defaultDimension: DIMENSIONS[raw.defaultDimension] ? raw.defaultDimension : base.defaultDimension,
      themePreset: THEMES[raw.themePreset] ? raw.themePreset : base.themePreset,
      globalStyle: Object.assign({}, base.globalStyle, raw.globalStyle || {}),
      dimensions: {},
    };
    Object.keys(DIMENSIONS).forEach(k => {
      const dBase = defaultDimConfig(k);
      const dIn = (raw.dimensions && raw.dimensions[k]) || {};
      const mergedBlocks = Array.isArray(dIn.blocks) && dIn.blocks.length ? dIn.blocks.slice() : dBase.blocks.slice();
      dBase.blocks.forEach(defBk => {
        if (!mergedBlocks.includes(defBk)) mergedBlocks.push(defBk);
      });
      out.dimensions[k] = Object.assign({}, dBase, dIn, {
        blocks: mergedBlocks,
        offsets: Object.assign({}, dIn.offsets || {}),
        show: Object.assign({}, dBase.show, dIn.show || {}),
      });
      if (k === 'dual_16_10') {
        const mb = Array.isArray(dIn.backBlocks) && dIn.backBlocks.length ? dIn.backBlocks.slice() : dBase.backBlocks.slice();
        dBase.backBlocks.forEach(defBk => {
          if (!mb.includes(defBk)) mb.push(defBk);
        });
        out.dimensions[k].backBlocks = mb;
      }
    });
    return out;
  }

  function normalizeProfile(c, cardUrl) {
    c = c || {};
    const rawTagline = String(c.tagline || '').trim();
    const rawDesignation = String(c.designation || '').trim();
    const rawCompany = String(c.company || '').trim();
    const [parsedRole, parsedCompany] = parseRoleCompany(rawTagline);

    const designation = rawDesignation || parsedRole;
    const company = rawCompany || parsedCompany;

    // Preserve 100% of user's tagline/role text so nothing after '||' or '·' is ever lost!
    let roleDisplay = designation;
    let subtitleDisplay = '';
    if (rawTagline) {
      if (!rawDesignation || rawTagline.toLowerCase().startsWith(rawDesignation.toLowerCase())) {
        // E.g. tagline = "Software Developer · ASP.NET Core & React" and designation = "Software Developer"
        roleDisplay = rawTagline;
      } else if (rawTagline.toLowerCase() !== rawDesignation.toLowerCase()) {
        subtitleDisplay = rawTagline;
      }
    }

    const url = c.cardUrl || cardUrl || location.href.split('?')[0];
    const qrUrl = c.qrUrl || (url + (url.includes('?') ? '&' : '?') + 'src=qr');
    return {
      slug: c.slug || '',
      template: c.template || 'default',
      name: (c.name || '').trim() || 'Your Name',
      designation,
      roleDisplay,
      subtitleDisplay,
      company,
      tagline: rawTagline || [designation, company].filter(Boolean).join(' @ '),
      about: (c.about || '').trim(),
      photo: c.photo || '',
      cover: c.cover || '',
      logo: c.logo || '',
      portfolio: (c.portfolio || '').trim(),
      verified: !!c.verified,
      memberBadge: c.memberBadge !== false,
      contact: Object.assign({ phone: '', phone2: '', email: '', whatsapp: '', website: '', address: '' }, c.contact || {}),
      socials: Object.assign({ instagram: '', linkedin: '', x: '', facebook: '', github: '', youtube: '', spotify: '' }, c.socials || {}),
      skills: Array.isArray(c.skills) ? c.skills.filter(Boolean) : [],
      links: Array.isArray(c.links) ? c.links.filter(l => l && l.label && l.url) : [],
      gallery: Array.isArray(c.gallery) ? c.gallery.filter(Boolean) : [],
      sections: Object.assign({ about: true, contact: true, socials: true, skills: true, links: true, portfolio: true, gallery: true, map: true, qr: true }, c.sections || {}),
      cardUrl: url,
      qrUrl,
    };
  }

  function computeNameFit(name) {
    const len = (name || '').length;
    if (len <= 15) return 1;
    if (len <= 22) return 0.9;
    if (len <= 30) return 0.8;
    return 0.72;
  }

  function computeDensity(profile, dc) {
    let score = 0;
    if (profile.about && profile.sections.about && dc.show.bio) score += profile.about.length > 110 ? 2 : 1;
    if (profile.sections.contact && dc.show.contact) {
      ['phone', 'phone2', 'whatsapp', 'email', 'website', 'address'].forEach(k => { if (profile.contact[k]) score += 1; });
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) score += 1;
    if (profile.sections.links && dc.show.links !== false) score += Math.min(3, profile.links.length);
    if (profile.sections.skills && dc.show.skills) score += profile.skills.length > 4 ? 2 : (profile.skills.length ? 1 : 0);
    if (profile.sections.gallery && dc.show.gallery !== false && profile.gallery.length) score += 2;
    if (score >= 7) return 'rich';
    if (score <= 3) return 'spacious';
    return 'balanced';
  }

  function cleanUrlDisplay(u) {
    return String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');
  }

  function offsetStyle(dc, blockKey) {
    const o = dc.offsets && dc.offsets[blockKey];
    if (!o || (!o.x && !o.y)) return '';
    return `transform:translate(${Number(o.x).toFixed(1)}%, ${Number(o.y).toFixed(1)}%);`;
  }

  function resolveColors(profile, layout) {
    const g = layout.globalStyle;
    const tpl = TEMPLATES[profile.template] || TEMPLATES.default;
    const a1 = g.accentColor || g.bgGradFrom || tpl[0];
    const a2 = g.bgGradTo || tpl[1];
    return [a1, a2];
  }

  /**
   * Deterministic surface resolution: each architectural theme keeps its
   * signature surface across Editor, Public View, and Exports unless
   * explicitly overridden by `surfaceMode: 'light' | 'dark'`.
   */
  function resolveSurface(layout) {
    const sm = layout.globalStyle.surfaceMode || 'auto';
    if (sm === 'light' || sm === 'dark') return sm;
    if (layout.themePreset === 'minimal' || layout.themePreset === 'corporate') {
      return 'light';
    }
    return 'dark';
  }

  /* ---- Reusable Sub-Component Builders ---- */
  function renderNameHtml(profile, showBadge) {
    const parts = profile.name.split(/\s+/).filter(Boolean);
    const last = parts.length > 1 ? parts.pop() : '';
    const first = parts.join(' ') || profile.name;
    const badge = (showBadge && profile.memberBadge !== false) ? verifiedSeal(profile.verified) : '';
    return `<h2 class="cd-name">${esc(first)}${last ? ` <span class="cd-name-accent">${esc(last)}</span>` : ''}${badge}</h2>`;
  }

  function renderAvatarHtml(profile, dc) {
    if (dc.photoPos === 'hidden') return '';
    const initial = (profile.name || '?').charAt(0).toUpperCase();
    return `<div class="cd-avatar">${profile.photo ? `<img src="${esc(profile.photo)}" alt="${esc(profile.name)}">` : esc(initial)}</div>`;
  }

  function renderIdentityBlock(profile, dc, forceCenter) {
    const isCenter = forceCenter || dc.photoPos === 'center' || dc.align === 'center';
    const isRight = !isCenter && dc.photoPos === 'right';
    const cls = isCenter ? 'cd-id cd-id--center' : (isRight ? 'cd-id cd-id--right' : 'cd-id');
    const inlineLogo = profile.logo && dc.show.logo && dc.logoPos === 'inline';
    const showCompanyChip = profile.company && (!profile.roleDisplay || !profile.roleDisplay.toLowerCase().includes(profile.company.toLowerCase()) || inlineLogo);

    return `
      <div class="${cls}" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
        ${renderAvatarHtml(profile, dc)}
        <div class="cd-id-text">
          ${renderNameHtml(profile, dc.show.badge !== false)}
          ${profile.roleDisplay ? `<div class="cd-role">${esc(profile.roleDisplay)}</div>` : ''}
          ${profile.subtitleDisplay ? `<div class="cd-subrole">${esc(profile.subtitleDisplay)}</div>` : ''}
          ${showCompanyChip ? `<div class="cd-company-row">${inlineLogo ? `<img src="${esc(profile.logo)}" alt="">` : ''}<span>${esc(profile.company)}</span></div>` : ''}
        </div>
      </div>`;
  }

  function renderPinnedLogo(profile, dc) {
    if (!profile.logo || !dc.show.logo || dc.logoPos === 'hidden' || dc.logoPos === 'inline') return '';
    return `<div class="cd-logo-pin cd-logo-pin--${esc(dc.logoPos)}" style="--cd-logo-scale:${Number(dc.logoScale || 1)}"><img class="cd-logo-img" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Company logo')}"></div>`;
  }

  function renderBioBlock(profile, dc, centered) {
    if (!profile.sections.about || !dc.show.bio || !profile.about) return '';
    return `<p class="cd-bio ${centered ? 'cd-bio--center' : ''}" data-cd-block="bio" style="${offsetStyle(dc, 'bio')}">${esc(profile.about)}</p>`;
  }

  function renderSocialsBlock(profile, dc, center) {
    if (!profile.sections.socials || !dc.show.socials) return '';
    const entries = Object.entries(profile.socials).filter(([, v]) => v);
    if (!entries.length) return '';
    return `
      <div class="cd-socials ${center ? 'cd-socials--center' : ''}" data-cd-block="socials" style="${offsetStyle(dc, 'socials')}">
        ${entries.map(([net, href]) => `<a class="cd-soc" href="${esc(href)}" target="_blank" rel="noopener" data-cd-social="${esc(net)}" title="${esc(net.charAt(0).toUpperCase() + net.slice(1))}" aria-label="${esc(net)}">${socialSvg(net)}</a>`).join('')}
      </div>`;
  }

  function renderSkillsBlock(profile, dc, center) {
    if (!profile.sections.skills || !dc.show.skills || !profile.skills.length) return '';
    return `
      <div class="cd-skills ${center ? 'cd-skills--center' : ''}" data-cd-block="skills" style="${offsetStyle(dc, 'skills')}">
        ${profile.skills.map(sk => `<span class="cd-skill" title="${esc(sk)}">${esc(sk)}</span>`).join('')}
      </div>`;
  }

  /**
   * Renders ALL enabled contact details (Phone, Phone 2, WhatsApp, Email,
   * Website, Portfolio, and Location/Address) with zero silent omissions.
   */
  function renderContactsBlock(profile, dc, opts, stacked) {
    const c = profile.contact;
    const pills = [];
    const mask = !!opts.maskPrivate;

    const makePrivAttr = (href, label) => {
      if (mask) {
        return `href="#" rel="nofollow" data-cd-priv="${esc(btoa(href))}" data-cd-label="${esc(btoa(label))}"`;
      }
      return `href="${esc(href)}"`;
    };

    if (profile.sections.contact && dc.show.contact) {
      if (c.phone) {
        const clean = 'tel:' + c.phone.replace(/[^0-9+]/g, '');
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean, c.phone)} title="Call ${esc(c.phone)}" data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Call' : esc(c.phone)}</span></a>`);
      }
      if (c.phone2) {
        const clean2 = 'tel:' + c.phone2.replace(/[^0-9+]/g, '');
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean2, c.phone2)} title="Secondary phone ${esc(c.phone2)}" data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Work phone' : esc(c.phone2)}</span></a>`);
      }
      if (c.whatsapp) {
        const waDigits = c.whatsapp.replace(/[^0-9]/g, '');
        const waHref = 'https://wa.me/' + waDigits;
        const waLabel = c.phone && c.phone.replace(/[^0-9]/g, '') === waDigits ? 'WhatsApp' : ('WhatsApp · ' + c.whatsapp);
        pills.push(`<a class="cd-contact-pill cd-contact-pill--wa" ${makePrivAttr(waHref, waLabel)} target="_blank" rel="noopener" title="Chat on WhatsApp" data-cd-social="whatsapp">${ICONS.whatsapp}<span>${mask ? 'WhatsApp' : esc(waLabel)}</span></a>`);
      }
      if (c.email) {
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr('mailto:' + c.email, c.email)} title="Email ${esc(c.email)}" data-cd-social="email">${ICONS.mail}<span>${mask ? 'Email' : esc(c.email)}</span></a>`);
      }
      if (c.website) {
        const disp = cleanUrlDisplay(c.website);
        pills.push(`<a class="cd-contact-pill" href="${esc(c.website)}" target="_blank" rel="noopener" title="${esc(c.website)}" data-cd-social="website">${ICONS.globe}<span>${esc(disp)}</span></a>`);
      }
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) {
      const pDisp = cleanUrlDisplay(profile.portfolio);
      pills.push(`<a class="cd-contact-pill" href="${esc(profile.portfolio)}" target="_blank" rel="noopener" title="Portfolio: ${esc(profile.portfolio)}" data-cd-social="portfolio">${ICONS.briefcase}<span>Portfolio · ${esc(pDisp)}</span></a>`);
    }
    if (profile.sections.contact && dc.show.contact && c.address) {
      const mapUrl = 'https://maps.google.com/?q=' + encodeURIComponent(c.address);
      pills.push(`<a class="cd-contact-pill" href="${esc(mapUrl)}" target="_blank" rel="noopener" title="View on Map: ${esc(c.address)}" data-cd-social="map">${ICONS.pin}<span>${esc(c.address)}</span></a>`);
    }

    if (!pills.length) return '';
    return `<div class="cd-contacts ${stacked ? 'cd-contacts--stack' : ''}" data-cd-block="contact" style="${offsetStyle(dc, 'contact')}">${pills.join('')}</div>`;
  }

  /**
   * Renders ALL custom action links (`profile.links[]`) across every dimension.
   */
  function renderLinksBlock(profile, dc, stacked) {
    if (!profile.sections.links || dc.show.links === false || !profile.links.length) return '';
    if (stacked) {
      return `
        <div class="cd-mobile-links" data-cd-block="links" style="${offsetStyle(dc, 'links')}">
          ${profile.links.map(l => `
            <a class="cd-mobile-link" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)} — ${esc(l.url)}" data-cd-social="link">
              <span class="cd-mobile-link__ic">${ICONS.link}</span>
              <span class="cd-mobile-link__tx">
                <b>${esc(l.label)}</b>
                <small>${esc(cleanUrlDisplay(l.url))}</small>
              </span>
              <span class="cd-mobile-link__go">${ICONS.ext}</span>
            </a>`).join('')}
        </div>`;
    }
    return `
      <div class="cd-links-grid" data-cd-block="links" style="${offsetStyle(dc, 'links')}">
        ${profile.links.map(l => `
          <a class="cd-link-chip" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)} — ${esc(l.url)}" data-cd-social="link">
            ${ICONS.link}
            <span class="cd-link-chip__lbl">${esc(l.label)}</span>
            ${ICONS.ext}
          </a>`).join('')}
      </div>`;
  }

  /**
   * Renders user photo gallery thumbnails across dimensions with lightbox support.
   */
  function renderGalleryBlock(profile, dc, gridMode) {
    if (!profile.sections.gallery || dc.show.gallery === false || !profile.gallery.length) return '';
    return `
      <div class="cd-gallery ${gridMode ? 'cd-gallery--grid' : 'cd-gallery--strip'}" data-cd-block="gallery" style="${offsetStyle(dc, 'gallery')}">
        ${profile.gallery.map((src, idx) => `
          <button type="button" class="cd-gallery__item" data-cd-gallery-src="${esc(src)}" aria-label="View gallery photo ${idx + 1} of ${profile.gallery.length}">
            <img src="${esc(src)}" alt="${esc(profile.name)} photo ${idx + 1}" loading="lazy">
          </button>`).join('')}
      </div>`;
  }

  function renderSaveCtaBlock(profile, dc, opts, fullWidth, centerWrap) {
    const inner = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn" ${fullWidth ? 'style="width:100%"' : ''} data-cd-save="1">${ICONS.addUser}<span>Save Contact</span>${ICONS.arrow}</button>`
      : (profile.contact.website
          ? `<a class="cd-cta-btn" ${fullWidth ? 'style="width:100%"' : ''} href="${esc(profile.contact.website)}" target="_blank" rel="noopener" data-cd-social="cta">${ICONS.globe}<span>Visit Website</span>${ICONS.arrow}</a>`
          : `<span class="cd-cta-btn" ${fullWidth ? 'style="width:100%"' : ''}>${ICONS.addUser}<span>Save Contact</span>${ICONS.arrow}</span>`);
    return `<div class="cd-cta-wrap ${centerWrap ? 'cd-cta-wrap--center' : ''}" data-cd-block="cta" style="${offsetStyle(dc, 'cta')}">${inner}</div>`;
  }

  function renderQrBlock(profile, dc, caption) {
    if (!profile.sections.qr || !dc.show.qr) return '';
    return `
      <div class="cd-qr-box" data-cd-block="qr" style="${offsetStyle(dc, 'qr')}">
        <div class="cd-qr-mount" data-qr-url="${esc(profile.qrUrl)}"></div>
        ${caption !== false ? `<span class="cd-qr-cap">${esc(caption || 'Scan Card')}</span>` : ''}
      </div>`;
  }

  function renderBgLayers(profile, layout) {
    const g = layout.globalStyle;
    const surface = resolveSurface(layout);
    const [a1, a2] = resolveColors(profile, layout);
    const pal = ensureContrastPair(a1, a2, surface);

    if (g.bgMode === 'solid') {
      return `<div class="cd-bg-layer" style="background:${esc(g.bgSolid || '#0b1220')}"></div>`;
    }
    if (g.bgMode === 'gradient') {
      return `<div class="cd-bg-layer" style="background:linear-gradient(${Number(g.bgGradAngle || 135)}deg, ${esc(pal.btn1)}, ${esc(pal.btn2)})"></div>`;
    }
    if (g.bgMode === 'image' && (profile.cover || profile.photo)) {
      const img = profile.cover || profile.photo;
      const op = Math.max(0.18, Math.min(0.92, Number(g.bgImageOpacity ?? 45) / 100));
      const scrimRgb = surface === 'light' ? '248,250,252' : '8,12,22';
      return `<div class="cd-bg-layer" style="background-image:url('${esc(img)}')"></div><div class="cd-bg-scrim" style="background:rgba(${scrimRgb},${op})"></div>`;
    }

    // Theme mode: subtle cover atmosphere on dark glass/modern/luxury themes so all
    // dimensions carry the exact same rich visual identity as Mobile 9:16!
    if (profile.cover && surface === 'dark') {
      return `<div class="cd-bg-cover-wash" style="background-image:url('${esc(profile.cover)}')"></div>`;
    }
    return '';
  }

  function cardShellAttrs(dimKey, profile, layout, dc, opts, extraCls) {
    const g = layout.globalStyle;
    const surface = resolveSurface(layout);
    const [a1, a2] = resolveColors(profile, layout);
    const pal = ensureContrastPair(a1, a2, surface);
    const nameFit = computeNameFit(profile.name);
    const density = computeDensity(profile, dc);
    const textOverride = g.textColor ? `--cd-text:${esc(g.textColor)};` : '';
    const cls = ['cd-card', `cd-card--${dimKey}`, opts.editable ? 'cd-card--editable' : '', extraCls || ''].filter(Boolean).join(' ');
    return `class="${cls}" data-theme-preset="${esc(layout.themePreset)}" data-surface="${esc(surface)}" data-density="${density}" data-font="${esc(g.fontFamily)}" data-border="${esc(g.borderStyle)}" data-spacing="${esc(g.spacing)}" data-avatar="${esc(g.avatarShape)}" style="--cd-a1:${esc(a1)};--cd-a2:${esc(a2)};--cd-a1-ink:${esc(pal.ink1)};--cd-a2-ink:${esc(pal.ink2)};--cd-glow-1:${esc(pal.glow1)};--cd-glow-2:${esc(pal.glow2)};--cd-btn-1:${esc(pal.btn1)};--cd-btn-2:${esc(pal.btn2)};--cd-radius:${Number(g.borderRadius ?? 24)}px;--cd-type-scale:${Number(dc.typeScale || 1)};--cd-name-fit:${nameFit};${textOverride}"`;
  }

  function orderBlocks(dc, map, excludeKeys) {
    const ex = new Set(excludeKeys || []);
    const seen = new Set();
    const out = [];
    (dc.blocks || []).forEach(k => {
      if (!ex.has(k) && !seen.has(k) && map[k]) {
        seen.add(k);
        out.push(map[k]);
      }
    });
    Object.keys(map).forEach(k => {
      if (!ex.has(k) && !seen.has(k) && map[k]) {
        seen.add(k);
        out.push(map[k]);
      }
    });
    return out.join('');
  }

  /* =========================================================================
     6 Dedicated Aspect-Ratio Bento Compositions (Zero Data Loss)
     ========================================================================= */

  /* 1. Classic Business Card (16:10) — Executive Split Bento */
  function buildClassic(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const partsMap = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false),
      links:    renderLinksBlock(profile, dc, false),
      skills:   renderSkillsBlock(profile, dc, isCenter),
      gallery:  renderGalleryBlock(profile, dc, false),
      socials:  isCenter ? renderSocialsBlock(profile, dc, true) : '',
    };
    const orderedLeft = orderBlocks(dc, partsMap, ['qr', 'cta', 'branding']);
    const asideSocials = !isCenter ? renderSocialsBlock(profile, dc, true) : '';
    const asideSave = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    return `
      <div ${cardShellAttrs('classic_16_10', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-classic ${isCenter ? 'cd-layout-classic--center' : ''}">
            <div class="cd-classic-main cd-scroll-zone">${orderedLeft}</div>
            <div class="cd-classic-aside">
              <span class="cd-brand-stamp">CARDLY ID</span>
              ${renderQrBlock(profile, dc, 'Scan to Connect')}
              ${asideSocials}
              ${asideSave}
              <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 2. Square (1:1) — Modular Bento Grid */
  function buildSquare(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const topParts = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false),
      links:    renderLinksBlock(profile, dc, false),
      skills:   renderSkillsBlock(profile, dc, isCenter),
      gallery:  renderGalleryBlock(profile, dc, false),
    };
    const orderedMain = orderBlocks(dc, topParts, ['qr', 'socials', 'cta', 'branding']);
    const savePill = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    return `
      <div ${cardShellAttrs('square_1_1', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-square">
            <div class="cd-square-top cd-scroll-zone">
              ${orderedMain}
            </div>
            <div class="cd-square-bento">
              <div class="cd-square-bento-left">
                <div class="cd-bento-actions">
                  ${savePill}
                  ${renderSocialsBlock(profile, dc, false)}
                </div>
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
              </div>
              ${renderQrBlock(profile, dc, 'Scan')}
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 3. Portrait (4:5) — Editorial Social Feed Card */
  function buildPortrait(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const bodyBlocks = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      cta:      renderSaveCtaBlock(profile, dc, opts, false, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false),
      links:    renderLinksBlock(profile, dc, false),
      skills:   renderSkillsBlock(profile, dc, isCenter),
      gallery:  renderGalleryBlock(profile, dc, false),
      socials:  renderSocialsBlock(profile, dc, isCenter),
    };
    const orderedBody = orderBlocks(dc, bodyBlocks, ['qr', 'branding']);

    return `
      <div ${cardShellAttrs('portrait_4_5', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${profile.cover && layout.globalStyle.bgMode === 'theme' ? `<div class="cd-portrait-banner" style="background-image:url('${esc(profile.cover)}')"></div>` : ''}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-portrait">
            <div class="cd-portrait-body cd-scroll-zone">${orderedBody}</div>
            <div class="cd-portrait-dock">
              <div class="cd-portrait-dock-info">
                <b>Scan to save &amp; connect</b>
                <span>${esc(cleanUrlDisplay(profile.cardUrl))}</span>
              </div>
              ${renderQrBlock(profile, dc, false)}
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 4. Full-screen Mobile (9:16) — Signature Immersive Bento Identity */
  function buildMobile(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const heroImg = profile.cover || profile.photo;
    const hasHeroBanner = !!heroImg && layout.globalStyle.bgMode === 'theme';

    const stackMap = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      socials:  renderSocialsBlock(profile, dc, isCenter),
      cta:      renderSaveCtaBlock(profile, dc, opts, true, false),
      contact:  renderContactsBlock(profile, dc, opts, true),
      links:    renderLinksBlock(profile, dc, true),
      skills:   renderSkillsBlock(profile, dc, isCenter),
      gallery:  renderGalleryBlock(profile, dc, true),
    };
    const orderedStack = orderBlocks(dc, stackMap, ['qr', 'branding']);

    return `
      <div ${cardShellAttrs('mobile_9_16', profile, layout, dc, opts, hasHeroBanner ? 'cd-card--has-banner' : '')}>
        ${renderBgLayers(profile, layout)}
        ${hasHeroBanner ? `<div class="cd-mobile-banner" style="background-image:url('${esc(heroImg)}')"></div>` : ''}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-mobile cd-scroll-zone">
            <div class="cd-mobile-stack">${orderedStack}</div>
            ${(profile.sections.qr && dc.show.qr) ? `
              <div class="cd-mobile-qr-bar" data-cd-block="qr" style="${offsetStyle(dc, 'qr')}">
                ${renderQrBlock(profile, dc, false)}
                <div class="cd-portrait-dock-info">
                  <b>Scan to connect</b>
                  <span>${esc(cleanUrlDisplay(profile.cardUrl))}</span>
                </div>
              </div>` : ''}
          </div>
        </div>
      </div>`;
  }

  /* 5. Landscape (16:9) — Widescreen 3-Zone Bento Showcase */
  function buildLandscape(profile, layout, dc, opts) {
    const inlineLogo = profile.logo && dc.show.logo && dc.logoPos === 'inline';
    const showCompany = profile.company && (!profile.roleDisplay || !profile.roleDisplay.toLowerCase().includes(profile.company.toLowerCase()) || inlineLogo);
    const savePill = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    const centerMap = {
      bio:     renderBioBlock(profile, dc, false),
      contact: renderContactsBlock(profile, dc, opts, false),
      links:   renderLinksBlock(profile, dc, false),
      skills:  renderSkillsBlock(profile, dc, false),
      gallery: renderGalleryBlock(profile, dc, false),
    };
    const orderedCenter = orderBlocks(dc, centerMap, ['identity', 'socials', 'qr', 'cta', 'branding']);

    return `
      <div ${cardShellAttrs('landscape_16_9', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-landscape">
            <div class="cd-landscape-left" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
              ${renderAvatarHtml(profile, dc)}
              <div class="cd-landscape-id-meta">
                ${renderNameHtml(profile, dc.show.badge !== false)}
                ${profile.roleDisplay ? `<div class="cd-role">${esc(profile.roleDisplay)}</div>` : ''}
                ${profile.subtitleDisplay ? `<div class="cd-subrole">${esc(profile.subtitleDisplay)}</div>` : ''}
                ${showCompany ? `<div class="cd-company-row">${inlineLogo ? `<img src="${esc(profile.logo)}" alt="">` : ''}<span>${esc(profile.company)}</span></div>` : ''}
              </div>
              ${renderSocialsBlock(profile, dc, false)}
              ${savePill}
            </div>
            <div class="cd-landscape-center cd-scroll-zone">
              ${orderedCenter}
            </div>
            <div class="cd-landscape-right">
              <span class="cd-brand-stamp">SCAN PROFILE</span>
              ${renderQrBlock(profile, dc, false)}
              <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 6. Dual-Sided 3D Card (16:10 Front & Back) — Complete Two-Face Identity */
  function buildDual3D(profile, layout, dc, opts) {
    const frontCenter = (dc.frontAlign || dc.align) === 'center';
    const savePill = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    const frontFace = `
      <div class="cd-3d-face cd-3d-face--front" data-face="front">
        <div ${cardShellAttrs('dual_16_10', profile, layout, dc, opts)}>
          ${renderBgLayers(profile, layout)}
          <div class="cd-inner">
            <div class="cd-dual-front">
              <div class="cd-dual-front-top">
                <span class="cd-brand-stamp">CARDLY · DIGITAL IDENTITY</span>
                ${(profile.logo && dc.show.logo && dc.logoPos !== 'hidden')
                  ? `<img class="cd-logo-img" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Logo')}" style="--cd-logo-scale:${Number(dc.logoScale || 1)}">`
                  : (profile.company ? `<span class="cd-company-row" style="margin:0">${esc(profile.company)}</span>` : '')}
              </div>
              <div class="cd-dual-front-body cd-scroll-zone ${frontCenter ? 'cd-dual-front-body--center' : ''}">
                <div class="cd-dual-front-main ${frontCenter ? 'cd-dual-front-main--center' : ''}" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
                  ${renderAvatarHtml(profile, dc)}
                  <div class="cd-id-text">
                    ${renderNameHtml(profile, dc.show.badge !== false)}
                    ${profile.roleDisplay ? `<div class="cd-role">${esc(profile.roleDisplay)}</div>` : ''}
                    ${profile.subtitleDisplay ? `<div class="cd-subrole">${esc(profile.subtitleDisplay)}</div>` : ''}
                    ${profile.company ? `<div class="cd-company-row"><span>${esc(profile.company)}</span></div>` : ''}
                  </div>
                </div>
                ${renderBioBlock(profile, dc, frontCenter)}
                ${renderSkillsBlock(profile, dc, frontCenter)}
              </div>
              <div class="cd-dual-front-foot" data-cd-block="branding" style="${offsetStyle(dc, 'branding')}">
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
                <button type="button" class="cd-dual-flip-hint" data-cd-inline-flip="1">Flip for Contact, Links &amp; QR →</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const backFace = `
      <div class="cd-3d-face cd-3d-face--back" data-face="back" aria-hidden="true" inert>
        <div ${cardShellAttrs('dual_16_10', profile, layout, dc, opts)}>
          ${renderBgLayers(profile, layout)}
          <div class="cd-inner">
            <div class="cd-dual-back">
              <div class="cd-dual-back-left cd-scroll-zone">
                <div class="cd-dual-back-head">
                  <div>
                    <span class="cd-brand-stamp">DIRECT CONTACT &amp; LINKS</span>
                    <div class="cd-dual-back-name">${esc(profile.name)}</div>
                  </div>
                  ${savePill}
                </div>
                ${renderContactsBlock(profile, dc, opts, false)}
                ${renderLinksBlock(profile, dc, false)}
                ${renderGalleryBlock(profile, dc, false)}
                ${renderSocialsBlock(profile, dc, false)}
              </div>
              <div class="cd-dual-back-right">
                ${renderQrBlock(profile, dc, 'Scan to Save')}
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
                <button type="button" class="cd-dual-flip-hint" data-cd-inline-flip="1">← Front Side</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const isFlipped = !!opts.flipped;
    return `
      <div class="cd-3d-scene ${isFlipped ? 'is-flipped' : ''}" tabindex="0" role="region" aria-label="Interactive dual-sided business card for ${esc(profile.name)}. Press Enter or Flip button to view the other side.">
        <div class="cd-3d-rig">
          ${frontFace}
          ${backFace}
        </div>
      </div>`;
  }

  /* ---- Built-in Accessible Lightbox for Gallery Thumbnails ---- */
  function openGalleryLightbox(src, alt) {
    const existing = document.getElementById('cdLightboxModal');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'cdLightboxModal';
    wrap.className = 'c2-modal-backdrop';
    wrap.innerHTML = `
      <div class="cd-lightbox" role="dialog" aria-modal="true" aria-label="${esc(alt || 'Gallery image')}">
        <button type="button" class="c2-modal__close cd-lightbox__close" aria-label="Close image">✕</button>
        <img src="${esc(src)}" alt="${esc(alt || 'Gallery image')}">
      </div>`;
    const close = () => {
      document.removeEventListener('keydown', onKey);
      wrap.remove();
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    wrap.querySelector('.cd-lightbox__close').addEventListener('click', close);
    document.body.appendChild(wrap);
    wrap.querySelector('.cd-lightbox__close').focus();
  }

  /* ---- Mount QR Codes + Interactive Handlers ---- */
  function hydrateCard(container, dimKey, profile, layout, opts) {
    // 1. Mount crisp QR codes
    container.querySelectorAll('.cd-qr-mount').forEach(mount => {
      const qrText = mount.getAttribute('data-qr-url') || profile.qrUrl;
      mount.innerHTML = '';
      if (window.OmniLib && window.OmniLib.QR) {
        try {
          const qr = window.OmniLib.QR.encode(qrText, 'MEDIUM');
          const canvas = window.OmniLib.qrToCanvas(qr, 6, 2, '#0a0f1a', '#ffffff');
          mount.appendChild(canvas);
        } catch (e) {}
      }
    });

    // 2. Decode base64-masked private contact pills on public view
    container.querySelectorAll('[data-cd-priv]').forEach(el => {
      try {
        const href = atob(el.getAttribute('data-cd-priv'));
        el.setAttribute('href', href);
        el.removeAttribute('data-cd-priv');
        if (el.hasAttribute('data-cd-label') && !opts.keepGenericLabel) {
          const span = el.querySelector('span');
          if (span) span.textContent = atob(el.getAttribute('data-cd-label'));
          el.removeAttribute('data-cd-label');
        }
      } catch (e) {}
    });

    // 3. Track social / contact link clicks
    if (typeof opts.onSocialClick === 'function') {
      container.querySelectorAll('[data-cd-social]').forEach(a => {
        a.addEventListener('click', () => opts.onSocialClick(a.getAttribute('data-cd-social')));
      });
    }

    // 4. Save Contact CTA inside card
    if (typeof opts.onSaveContact === 'function') {
      container.querySelectorAll('[data-cd-save]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.preventDefault();
          opts.onSaveContact();
        });
      });
    }

    // 5. Gallery Lightbox clicks
    container.querySelectorAll('[data-cd-gallery-src]').forEach(btn => {
      btn.addEventListener('click', e => {
        if (opts.editable) return;
        e.preventDefault();
        const img = btn.querySelector('img');
        openGalleryLightbox(btn.getAttribute('data-cd-gallery-src'), img ? img.alt : profile.name);
      });
    });

    // 6. Dual-Sided 3D Flip Wiring (Button + Inline Hint + Touch Swipe + Keyboard + Inert Face Management)
    if (dimKey === 'dual_16_10') {
      const scene = container.querySelector('.cd-3d-scene');
      const flipBtn = container.querySelector('[data-cd-flip-btn]');
      const sidePill = container.querySelector('[data-cd-side-pill]');
      const frontEl = scene && scene.querySelector('[data-face="front"]');
      const backEl  = scene && scene.querySelector('[data-face="back"]');

      const applyFlipState = (flipped, notify) => {
        if (!scene) return;
        scene.classList.toggle('is-flipped', flipped);
        if (frontEl) {
          if (flipped) { frontEl.setAttribute('aria-hidden', 'true'); frontEl.setAttribute('inert', ''); }
          else { frontEl.removeAttribute('aria-hidden'); frontEl.removeAttribute('inert'); }
        }
        if (backEl) {
          if (!flipped) { backEl.setAttribute('aria-hidden', 'true'); backEl.setAttribute('inert', ''); }
          else { backEl.removeAttribute('aria-hidden'); backEl.removeAttribute('inert'); }
        }
        if (flipBtn) {
          flipBtn.setAttribute('aria-pressed', String(flipped));
          const lbl = flipBtn.querySelector('span');
          if (lbl) lbl.textContent = flipped ? 'Flip to Front' : 'Flip to Back';
        }
        if (sidePill) sidePill.textContent = flipped ? 'Showing: Back' : 'Showing: Front';
        if (notify && typeof opts.onFlip === 'function') opts.onFlip(flipped);
      };

      applyFlipState(!!opts.flipped, false);

      if (flipBtn) {
        flipBtn.addEventListener('click', () => {
          applyFlipState(!scene.classList.contains('is-flipped'), true);
        });
      }

      container.querySelectorAll('[data-cd-inline-flip]').forEach(ib => {
        ib.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          applyFlipState(!scene.classList.contains('is-flipped'), true);
        });
      });

      if (scene) {
        scene.addEventListener('keydown', e => {
          if (e.target !== scene) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'f' || e.key === 'F' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = e.key === 'ArrowRight' ? true : (e.key === 'ArrowLeft' ? false : !scene.classList.contains('is-flipped'));
            applyFlipState(next, true);
          }
        });

        // Horizontal swipe gesture (ignores taps on links/buttons and vertical scroll)
        let sx = 0, sy = 0, tracking = false;
        scene.addEventListener('pointerdown', e => {
          if (e.target.closest('a, button') || opts.editable) return;
          sx = e.clientX; sy = e.clientY; tracking = true;
        });
        scene.addEventListener('pointerup', e => {
          if (!tracking) return;
          tracking = false;
          const dx = e.clientX - sx, dy = e.clientY - sy;
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            applyFlipState(!scene.classList.contains('is-flipped'), true);
          }
        });
      }
    }

    // 7. Editor Drag-to-Position Blocks
    if (opts.editable && typeof opts.onOffsetChange === 'function') {
      const cardEl = container.querySelector('.cd-card');
      const dc = layout.dimensions[dimKey] || defaultDimConfig(dimKey);
      container.querySelectorAll('[data-cd-block]').forEach(blockEl => {
        const key = blockEl.getAttribute('data-cd-block');
        let startX = 0, startY = 0, baseOx = 0, baseOy = 0, dragging = false;

        blockEl.addEventListener('pointerdown', e => {
          if (e.button !== 0 || e.target.closest('a, button')) return;
          e.preventDefault();
          e.stopPropagation();
          blockEl.setPointerCapture(e.pointerId);
          const cur = (dc.offsets && dc.offsets[key]) || { x: 0, y: 0 };
          startX = e.clientX; startY = e.clientY;
          baseOx = Number(cur.x || 0); baseOy = Number(cur.y || 0);
          dragging = true;
          blockEl.classList.add('is-dragging');
        });

        blockEl.addEventListener('pointermove', e => {
          if (!dragging || !cardEl) return;
          const rect = cardEl.getBoundingClientRect();
          const dxPct = ((e.clientX - startX) / Math.max(1, rect.width)) * 100;
          const dyPct = ((e.clientY - startY) / Math.max(1, rect.height)) * 100;
          const nx = Math.max(-35, Math.min(35, Math.round((baseOx + dxPct) * 10) / 10));
          const ny = Math.max(-35, Math.min(35, Math.round((baseOy + dyPct) * 10) / 10));
          blockEl.style.transform = `translate(${nx}%, ${ny}%)`;
          blockEl.dataset.nx = String(nx);
          blockEl.dataset.ny = String(ny);
        });

        const endDrag = () => {
          if (!dragging) return;
          dragging = false;
          blockEl.classList.remove('is-dragging');
          if (blockEl.dataset.nx != null) {
            opts.onOffsetChange(dimKey, key, {
              x: parseFloat(blockEl.dataset.nx),
              y: parseFloat(blockEl.dataset.ny),
            });
          }
        };
        blockEl.addEventListener('pointerup', endDrag);
        blockEl.addEventListener('pointercancel', endDrag);
      });
    }
  }

  /**
   * Render a card in a specific dimension into `container`.
   */
  function render(container, rawCard, rawLayout, opts) {
    if (!container) return;
    opts = opts || {};
    const layout = normalizeLayout(rawLayout);
    const dimKey = DIMENSIONS[opts.dimension] ? opts.dimension : layout.defaultDimension;
    const profile = normalizeProfile(rawCard, opts.cardUrl);
    const dc = layout.dimensions[dimKey] || defaultDimConfig(dimKey);

    let cardHtml = '';
    switch (dimKey) {
      case 'classic_16_10':  cardHtml = buildClassic(profile, layout, dc, opts); break;
      case 'square_1_1':     cardHtml = buildSquare(profile, layout, dc, opts); break;
      case 'portrait_4_5':   cardHtml = buildPortrait(profile, layout, dc, opts); break;
      case 'landscape_16_9': cardHtml = buildLandscape(profile, layout, dc, opts); break;
      case 'dual_16_10':     cardHtml = buildDual3D(profile, layout, dc, opts); break;
      case 'mobile_9_16':
      default:               cardHtml = buildMobile(profile, layout, dc, opts); break;
    }

    const flipControls = dimKey === 'dual_16_10' ? `
      <div class="cd-flip-bar">
        <button type="button" class="cd-flip-btn" data-cd-flip-btn aria-pressed="${opts.flipped ? 'true' : 'false'}">
          ${ICONS.flip}
          <span>${opts.flipped ? 'Flip to Front' : 'Flip to Back'}</span>
        </button>
        <span class="cd-flip-side-pill" data-cd-side-pill role="status" aria-atomic="true">${opts.flipped ? 'Showing: Back' : 'Showing: Front'}</span>
      </div>` : '';

    container.innerHTML = `
      <div class="cd-viewport">
        <div class="cd-frame cd-frame--${esc(dimKey)} ${opts.fluidMobile && dimKey === 'mobile_9_16' ? 'cd-frame--fluid' : ''}">
          ${cardHtml}
        </div>
        ${flipControls}
      </div>`;

    hydrateCard(container, dimKey, profile, layout, opts);
  }

  /** Build a visual Dimension Switcher pill bar. */
  function renderSwitcher(container, activeDim, onSelect) {
    if (!container) return;
    container.innerHTML = `<div class="cd-switcher" role="tablist" aria-label="Card dimensions">
      ${Object.values(DIMENSIONS).map(d => `
        <button type="button" role="tab" aria-selected="${d.id === activeDim ? 'true' : 'false'}"
                class="cd-switcher__btn ${d.id === activeDim ? 'is-active' : ''}" data-dim="${d.id}">
          <span>${esc(d.short)}</span>
          <span class="cd-switcher__ratio">${esc(d.ratio)}</span>
        </button>`).join('')}
    </div>`;
    container.querySelectorAll('[data-dim]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-dim');
        renderSwitcher(container, next, onSelect);
        if (typeof onSelect === 'function') onSelect(next);
      });
    });
  }

  window.CardlyDimensions = {
    DIMENSIONS,
    THEMES,
    FONTS,
    TEMPLATES,
    defaultLayout,
    defaultDimConfig,
    normalizeLayout,
    normalizeProfile,
    resolveColors,
    resolveSurface,
    ensureContrastPair,
    render,
    renderSwitcher,
  };
})();
