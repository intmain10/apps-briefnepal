/* =========================================================================
   Cardly Design System & Multi-Dimensional Rendering Engine (v2.1)
   - Centralized template & archetype registry (12 distinct layouts + legacy)
   - Three-layer token calibration (Primitive -> Semantic -> Component)
   - Strict 10-point information hierarchy with auto-hidden empty sections
   - High-contrast ISO quiet-zone QR generation & subtle Cardly branding
   ========================================================================= */
(function () {
  'use strict';

  const DIMENSIONS = {
    mobile_9_16:    { id: 'mobile_9_16',    name: 'Mobile Profile',                  short: 'Mobile',    ratio: '9:16',  width: 1080, height: 1920, dual: false },
    portrait_4_5:   { id: 'portrait_4_5',   name: 'Portrait Card',                   short: 'Portrait',  ratio: '4:5',   width: 1080, height: 1350, dual: false },
    square_1_1:     { id: 'square_1_1',     name: 'Square Card',                     short: 'Square',    ratio: '1:1',   width: 1080, height: 1080, dual: false },
    landscape_16_9: { id: 'landscape_16_9', name: 'Landscape Widescreen',            short: 'Landscape', ratio: '16:9',  width: 1920, height: 1080, dual: false },
    print_85_55:    { id: 'print_85_55',    name: 'Physical Business Card (85×55mm)',short: '85×55 mm',  ratio: '85:55', width: 1004, height: 650,  mmW: 85, mmH: 55, dpi: 300, dual: false },
    classic_16_10:  { id: 'classic_16_10',  name: 'Classic Horizontal',              short: 'Classic',   ratio: '16:10', width: 1600, height: 1000, dual: false },
    dual_16_10:     { id: 'dual_16_10',     name: 'Dual-Sided 3D Card',              short: 'Dual 3D',   ratio: '16:10', width: 1600, height: 1000, dual: true },
  };

  /**
   * 12 Flagship Distinct Template Definitions + Legacy Backward-Compatible Keys.
   * Each template defines its own structural archetype, default surface, font
   * pairing, avatar geometry, and calibrated brand palette.
   */
  const TEMPLATE_SPECS = {
    executive:    { name: 'Executive',       accent: ['#1e40af', '#3b82f6'], archetype: 'executive',  surface: 'dark',  font: 'jakarta',  avatar: 'rounded',  kicker: 'EXECUTIVE PROFILE' },
    minimal:      { name: 'Minimal',         accent: ['#0f172a', '#475569'], archetype: 'minimal',    surface: 'light', font: 'satoshi',  avatar: 'circle',   kicker: '' },
    luxury:       { name: 'Luxury',          accent: ['#d4af37', '#f3e5ab'], archetype: 'luxury',     surface: 'dark',  font: 'playfair', avatar: 'circle',   kicker: 'PRIVATE CARD' },
    glass:        { name: 'Glass',           accent: ['#2563eb', '#7c3aed'], archetype: 'glass',      surface: 'dark',  font: 'jakarta',  avatar: 'circle',   kicker: '' },
    creator:      { name: 'Creator',         accent: ['#f59e0b', '#ef4444'], archetype: 'creator',    surface: 'dark',  font: 'clash',    avatar: 'squircle', kicker: 'CREATOR' },
    developer:    { name: 'Developer',       accent: ['#6366f1', '#22d3ee'], archetype: 'developer',  surface: 'dark',  font: 'mono',     avatar: 'rounded',  kicker: '~/identity.ts' },
    corporate:    { name: 'Corporate',       accent: ['#0071e3', '#0284c7'], archetype: 'corporate',  surface: 'light', font: 'jakarta',  avatar: 'rounded',  kicker: 'VERIFIED CREDENTIAL' },
    classic:      { name: 'Classic',         accent: ['#1e293b', '#475569'], archetype: 'classic',    surface: 'light', font: 'playfair', avatar: 'circle',   kicker: '' },
    bento:        { name: 'Bento',           accent: ['#4f46e5', '#9333ea'], archetype: 'bento',      surface: 'dark',  font: 'jakarta',  avatar: 'squircle', kicker: 'BENTO ID' },
    gradient:     { name: 'Gradient',        accent: ['#ec4899', '#6366f1'], archetype: 'gradient',   surface: 'dark',  font: 'clash',    avatar: 'circle',   kicker: '' },
    monochrome:   { name: 'Monochrome',      accent: ['#18181b', '#71717a'], archetype: 'monochrome', surface: 'dark',  font: 'satoshi',  avatar: 'rounded',  kicker: 'INDEX / 01' },
    editorial:    { name: 'Editorial',       accent: ['#be123c', '#fb7185'], archetype: 'editorial',  surface: 'light', font: 'playfair', avatar: 'rounded',  kicker: 'DIGITAL EDITION' },

    // Legacy v1/v2.0 keys mapped cleanly to distinct structural archetypes
    business:     { name: 'Business',        accent: ['#0071e3', '#1e3a8a'], archetype: 'corporate',  surface: 'dark',  font: 'jakarta',  avatar: 'rounded',  legacy: true },
    freelancer:   { name: 'Freelancer',      accent: ['#10b981', '#06b6d4'], archetype: 'minimal',    surface: 'dark',  font: 'satoshi',  avatar: 'circle',   legacy: true },
    student:      { name: 'Student',         accent: ['#06b6d4', '#3b82f6'], archetype: 'glass',      surface: 'dark',  font: 'jakarta',  avatar: 'circle',   legacy: true },
    music:        { name: 'Music Artist',    accent: ['#ec4899', '#8b5cf6'], archetype: 'creator',    surface: 'dark',  font: 'clash',    avatar: 'squircle', legacy: true },
    photographer: { name: 'Photographer',    accent: ['#0f172a', '#475569'], archetype: 'editorial',  surface: 'dark',  font: 'playfair', avatar: 'rounded',  legacy: true },
    gym:          { name: 'Gym Trainer',     accent: ['#ef4444', '#f59e0b'], archetype: 'creator',    surface: 'dark',  font: 'clash',    avatar: 'squircle', legacy: true },
    startup:      { name: 'Startup Founder', accent: ['#7c3aed', '#2997ff'], archetype: 'bento',      surface: 'dark',  font: 'jakarta',  avatar: 'squircle', legacy: true },
    doctor:       { name: 'Doctor',          accent: ['#06b6d4', '#10b981'], archetype: 'executive',  surface: 'light', font: 'jakarta',  avatar: 'circle',   legacy: true },
    realestate:   { name: 'Real Estate',     accent: ['#0ea5e9', '#0369a1'], archetype: 'executive',  surface: 'dark',  font: 'jakarta',  avatar: 'rounded',  legacy: true },
    wedding:      { name: 'Wedding',         accent: ['#f472b6', '#c084fc'], archetype: 'luxury',     surface: 'dark',  font: 'playfair', avatar: 'circle',   legacy: true },
    event:        { name: 'Event',           accent: ['#8b5cf6', '#ec4899'], archetype: 'gradient',   surface: 'dark',  font: 'clash',    avatar: 'circle',   legacy: true },
    default:      { name: 'Glass Classic',   accent: ['#0071e3', '#7c3aed'], archetype: 'glass',      surface: 'dark',  font: 'jakarta',  avatar: 'circle',   legacy: true },
  };

  // Flat accent map retained for external callers expecting `[c1, c2]`
  const TEMPLATES = {};
  Object.entries(TEMPLATE_SPECS).forEach(([k, v]) => { TEMPLATES[k] = v.accent; });

  const THEMES = {
    auto:          { name: 'Template Native', desc: 'Automatically uses your selected template’s distinct layout & surface' },
    executive:     { name: 'Executive',       desc: 'Authoritative vertical accent spine & structured directory' },
    minimal:       { name: 'Minimal',         desc: 'Clean Swiss typography & hairline dividers' },
    luxury:        { name: 'Luxury',          desc: 'Obsidian & champagne gold filigree crest' },
    glass:         { name: 'Glass',           desc: 'Translucent frosted layers over ambient light' },
    creator:       { name: 'Creator',         desc: 'Social-first hero stage & spotlight links' },
    developer:     { name: 'Developer',       desc: 'Terminal header chrome, dot-grid & mono syntax' },
    corporate:     { name: 'Corporate',       desc: 'Enterprise credential band & clean directory' },
    classic:       { name: 'Classic',         desc: 'Traditional fine-stationery calling card' },
    bento:         { name: 'Bento',           desc: 'Modular Apple-style Bento grid tiles' },
    gradient:      { name: 'Gradient',        desc: 'Contemporary multi-stop mesh gradient' },
    monochrome:    { name: 'Monochrome',      desc: 'Stark black-and-white architectural contrast' },
    editorial:     { name: 'Editorial',       desc: 'Magazine masthead serif & editorial rules' },
  };

  const FONTS = {
    auto:     { name: 'Template Default',   family: '' },
    jakarta:  { name: 'Plus Jakarta Sans',  family: "'Plus Jakarta Sans', -apple-system, sans-serif" },
    satoshi:  { name: 'Satoshi',            family: "'Satoshi', -apple-system, sans-serif" },
    clash:    { name: 'Clash Display',      family: "'Clash Display', 'Plus Jakarta Sans', sans-serif" },
    playfair: { name: 'Playfair Editorial', family: "Georgia, 'Playfair Display', serif" },
    mono:     { name: 'JetBrains Mono',     family: "ui-monospace, 'SF Mono', Menlo, monospace" },
  };

  const SOCIAL_LABELS = {
    linkedin:  'LinkedIn',
    instagram: 'Instagram',
    x:         'X',
    github:    'GitHub',
    youtube:   'YouTube',
    tiktok:    'TikTok',
    facebook:  'Facebook',
    spotify:   'Spotify',
    whatsapp:  'WhatsApp',
  };

  const SOCIAL_SVGS = {
    linkedin:  '<rect x="2" y="2" width="20" height="20" rx="3.5"/><path d="M7 10v7M7 7v.01M11 17v-4a2 2 0 0 1 4 0v4M11 17v-7"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/>',
    x:         '<path d="M4 4l16 16M20 4L4 20"/>',
    facebook:  '<path d="M14 8h2V5h-2a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2l1-3h-3V8a1 1 0 0 1 1-1z"/>',
    github:    '<path d="M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5a3 3 0 0 0-.9-2.5c3-.3 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.3a12.3 12.3 0 0 0-6 0C6 2.7 4.9 3 4.9 3a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.4 10c0 5 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V22"/>',
    youtube:   '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor" stroke="none"/>',
    tiktok:    '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>',
    spotify:   '<circle cx="12" cy="12" r="10"/><path d="M7.5 14.5c3-1 6-.8 8.5.7M7 11.3c3.5-1.1 7-.8 9.8 1M7.6 8.2c3.8-1 7.6-.6 10 1"/>',
    whatsapp:  '<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20l1.3-5.3A8.4 8.4 0 1 1 21 11.5z"/><path d="M9.2 9.2c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .4-.1.6l-.5.6c.5.9 1.3 1.7 2.2 2.2l.6-.5c.2-.1.4-.2.6-.1l1.4.6c.3.1.4.3.4.5v.5c0 .3-.1.6-.5.8-.5.3-1.3.4-2.1.1-1.9-.6-3.7-2.4-4.3-4.3-.3-.8-.2-1.6.1-2.3z"/>',
  };

  const ICONS = {
    phone:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    whatsapp:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SOCIAL_SVGS.whatsapp + '</svg>',
    mail:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    globe:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pin:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    link:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    ext:       '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>',
    addUser:   '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
    flip:      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2.1l4 4-4 4"/><path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4"/><path d="M21 11.8v2a4 4 0 0 1-4 4H4.2"/></svg>',
    arrow:     '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    spark:     '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.1L20.2 10l-6.1 2.1L12 18.2l-2.1-6.1L3.8 10l6.1-1.9L12 2z"/></svg>',
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* =========================================================================
     WCAG AA Relative Luminance & Semantic Token Calibration
     ========================================================================= */
  function hexToRgb(hex) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [parseInt(clean[0] + clean[0], 16), parseInt(clean[1] + clean[1], 16), parseInt(clean[2] + clean[2], 16)];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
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
    if (contrastRatio(hex, bg) >= 4.6) return hex;
    let lo = 0, hi = 1, best = target;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const cand = mixHex(hex, target, mid);
      if (contrastRatio(cand, bg) >= 4.6) {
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

  /* ---- Archetype, Surface, Font & Avatar Resolution ---- */
  function resolveArchetype(profile, layout) {
    const preset = (layout && layout.themePreset) || 'auto';
    if (preset === 'glassmorphism') return { archetype: 'glass', explicitPreset: true };
    if (preset === 'modern')        return { archetype: 'bento', explicitPreset: true };
    if (preset && preset !== 'auto' && TEMPLATE_SPECS[preset]) {
      return { archetype: TEMPLATE_SPECS[preset].archetype, explicitPreset: true };
    }
    const spec = TEMPLATE_SPECS[(profile && profile.template) || 'default'] || TEMPLATE_SPECS.default;
    return { archetype: spec.archetype, explicitPreset: false };
  }

  function resolveSurface(layout, profile) {
    const sm = (layout && layout.globalStyle && layout.globalStyle.surfaceMode) || 'auto';
    if (sm === 'light' || sm === 'dark') return sm;
    const { archetype, explicitPreset } = resolveArchetype(profile, layout);
    if (explicitPreset && TEMPLATE_SPECS[archetype]) {
      return TEMPLATE_SPECS[archetype].surface;
    }
    const spec = TEMPLATE_SPECS[(profile && profile.template) || 'default'] || TEMPLATE_SPECS.default;
    return spec.surface || 'dark';
  }

  function resolveFont(profile, layout) {
    const gf = (layout && layout.globalStyle && layout.globalStyle.fontFamily) || 'auto';
    if (gf && gf !== 'auto' && FONTS[gf]) return gf;
    const { archetype } = resolveArchetype(profile, layout);
    return (TEMPLATE_SPECS[archetype] && TEMPLATE_SPECS[archetype].font) || 'jakarta';
  }

  function resolveAvatarShape(profile, layout) {
    const ga = (layout && layout.globalStyle && layout.globalStyle.avatarShape) || 'auto';
    if (ga && ga !== 'auto') return ga;
    const { archetype } = resolveArchetype(profile, layout);
    return (TEMPLATE_SPECS[archetype] && TEMPLATE_SPECS[archetype].avatar) || 'circle';
  }

  function resolveColors(profile, layout) {
    const g = (layout && layout.globalStyle) || {};
    const spec = TEMPLATE_SPECS[(profile && profile.template) || 'default'] || TEMPLATE_SPECS.default;
    const { archetype, explicitPreset } = resolveArchetype(profile, layout);
    // If user chose Luxury or Monochrome preset explicitly without custom colors, adopt its signature accent
    const baseAcc = (explicitPreset && (archetype === 'luxury' || archetype === 'monochrome'))
      ? TEMPLATE_SPECS[archetype].accent
      : spec.accent;
    const a1 = g.accentColor || g.bgGradFrom || baseAcc[0];
    const a2 = g.bgGradTo || baseAcc[1];
    return [a1, a2];
  }

  function socialSvg(net) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SOCIAL_SVGS[net] || '<circle cx="12" cy="12" r="9"/>'}</svg>`;
  }

  function verifiedSeal(verified) {
    const label = verified ? 'Email verified' : 'Cardly member';
    const c1 = verified ? '#38bdf8' : '#60a5fa';
    const c2 = verified ? '#1d4ed8' : '#2563eb';
    return `<span class="cd-badge" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${c2}" d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12z"/><circle cx="12" cy="12" r="6.5" fill="${c1}" opacity="0.2"/><path d="M8.3 12.3l2.5 2.5 5.4-5.4" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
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
      mobile_9_16:    { align: 'left',   typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'gallery', 'cta', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      portrait_4_5:   { align: 'center', typeScale: 1, photoPos: 'center', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'gallery', 'cta', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      square_1_1:     { align: 'left',   typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'gallery', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      landscape_16_9: { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-left',  logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'gallery', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      print_85_55:    { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'qr'], offsets: {}, show: Object.assign({}, allShow, { gallery: false }) },
      classic_16_10:  { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'links', 'skills', 'gallery', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
      dual_16_10:     { align: 'split',  typeScale: 1, photoPos: 'left',   logoPos: 'top-right', logoScale: 1, frontAlign: 'left', backAlign: 'split', blocks: ['identity', 'bio', 'skills', 'branding'], backBlocks: ['contact', 'links', 'portfolio', 'gallery', 'socials', 'qr'], offsets: {}, show: Object.assign({}, allShow) },
    };
    return JSON.parse(JSON.stringify(map[dim] || map.classic_16_10));
  }

  function defaultLayout() {
    const dimensions = {};
    Object.keys(DIMENSIONS).forEach(k => { dimensions[k] = defaultDimConfig(k); });
    return {
      defaultDimension: 'mobile_9_16',
      themePreset: 'auto',
      globalStyle: {
        fontFamily: 'auto',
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
        borderRadius: 22,
        spacing: 'comfortable',
        avatarShape: 'auto',
        hideBranding: false,
      },
      dimensions,
    };
  }

  function normalizeLayout(raw) {
    const base = defaultLayout();
    if (!raw || typeof raw !== 'object') return base;
    let preset = raw.themePreset || 'auto';
    if (preset === 'glassmorphism') {
      // Legacy untouched default layouts had themePreset='glassmorphism', fontFamily='jakarta', avatarShape='circle'.
      // Preserve explicit custom styling while letting non-customized cards unlock template-native layouts!
      const gIn = raw.globalStyle || {};
      const untouchedDefault = (!gIn.accentColor && !gIn.bgGradFrom && (!gIn.bgMode || gIn.bgMode === 'theme'));
      preset = untouchedDefault ? 'auto' : 'glass';
    } else if (preset === 'modern') {
      preset = 'bento';
    } else if (!THEMES[preset]) {
      preset = 'auto';
    }

    const out = {
      defaultDimension: DIMENSIONS[raw.defaultDimension] ? raw.defaultDimension : base.defaultDimension,
      themePreset: preset,
      globalStyle: Object.assign({}, base.globalStyle, raw.globalStyle || {}),
      dimensions: {},
    };
    Object.keys(DIMENSIONS).forEach(k => {
      const dBase = defaultDimConfig(k);
      const dIn = (raw.dimensions && raw.dimensions[k]) || {};
      const mergedBlocks = Array.isArray(dIn.blocks) && dIn.blocks.length ? dIn.blocks.slice() : dBase.blocks.slice();
      dBase.blocks.forEach(defBk => { if (!mergedBlocks.includes(defBk)) mergedBlocks.push(defBk); });
      out.dimensions[k] = Object.assign({}, dBase, dIn, {
        blocks: mergedBlocks,
        offsets: Object.assign({}, dIn.offsets || {}),
        show: Object.assign({}, dBase.show, dIn.show || {}),
      });
      if (k === 'dual_16_10') {
        const mb = Array.isArray(dIn.backBlocks) && dIn.backBlocks.length ? dIn.backBlocks.slice() : dBase.backBlocks.slice();
        dBase.backBlocks.forEach(defBk => { if (!mb.includes(defBk)) mb.push(defBk); });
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

    let roleDisplay = designation;
    let subtitleDisplay = '';
    if (rawTagline) {
      if (!rawDesignation || rawTagline.toLowerCase().startsWith(rawDesignation.toLowerCase())) {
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
      tagline: rawTagline || [designation, company].filter(Boolean).join(' · '),
      about: (c.about || '').trim(),
      photo: c.photo || '',
      cover: c.cover || '',
      logo: c.logo || '',
      portfolio: (c.portfolio || '').trim(),
      verified: !!c.verified,
      memberBadge: c.memberBadge !== false,
      hideBranding: !!c.hideBranding,
      contact: Object.assign({ phone: '', phone2: '', email: '', whatsapp: '', website: '', address: '' }, c.contact || {}),
      socials: Object.assign({ linkedin: '', instagram: '', x: '', github: '', youtube: '', tiktok: '', facebook: '', spotify: '' }, c.socials || {}),
      skills: Array.isArray(c.skills) ? c.skills.map(s => String(s || '').trim()).filter(Boolean) : [],
      links: Array.isArray(c.links) ? c.links.filter(l => l && String(l.label || '').trim() && String(l.url || '').trim()) : [],
      gallery: Array.isArray(c.gallery) ? c.gallery.filter(Boolean) : [],
      sections: Object.assign({ about: true, contact: true, socials: true, skills: true, links: true, portfolio: true, gallery: true, map: true, qr: true }, c.sections || {}),
      cardUrl: url,
      qrUrl,
    };
  }

  function computeNameFit(name) {
    const len = Array.from(name || '').length;
    if (len <= 16) return 1;
    if (len <= 24) return 0.88;
    if (len <= 34) return 0.78;
    return 0.68;
  }

  function computeDensity(profile, dc) {
    let score = 0;
    if (profile.about && profile.sections.about && dc.show.bio) score += profile.about.length > 120 ? 2 : 1;
    if (profile.sections.contact && dc.show.contact) {
      ['phone', 'phone2', 'whatsapp', 'email', 'website', 'address'].forEach(k => { if (profile.contact[k]) score += 1; });
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) score += 1;
    if (profile.sections.links && dc.show.links !== false) score += Math.min(3, profile.links.length);
    if (profile.sections.skills && dc.show.skills && profile.skills.length) score += 1;
    if (profile.sections.gallery && dc.show.gallery !== false && profile.gallery.length) score += 2;
    if (score >= 7) return 'rich';
    if (score <= 2) return 'minimal-data';
    return 'balanced';
  }

  function cleanUrlDisplay(u) {
    return String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');
  }

  function compactProfileUrl(u) {
    const clean = cleanUrlDisplay(u);
    return clean.length > 38 ? clean.slice(0, 36) + '…' : clean;
  }

  function offsetStyle(dc, blockKey) {
    const o = dc.offsets && dc.offsets[blockKey];
    if (!o || (!o.x && !o.y)) return '';
    return `transform:translate(${Number(o.x).toFixed(1)}%, ${Number(o.y).toFixed(1)}%);`;
  }

  /* =========================================================================
     Reusable Modular Card Sub-Components (Section 4 Hierarchy)
     ========================================================================= */

  /**
   * 1 & 2. Name + Optically Locked Verification Seal
   * Wraps the trailing word and badge together so the seal NEVER orphans onto a new line.
   */
  function renderNameHtml(profile, showBadge, archetype) {
    const words = profile.name.split(/\s+/).filter(Boolean);
    const badge = (showBadge && profile.memberBadge !== false) ? verifiedSeal(profile.verified) : '';
    const noGradName = archetype === 'minimal' || archetype === 'classic' || archetype === 'monochrome' || archetype === 'corporate' || archetype === 'editorial';
    if (words.length <= 1) {
      return `<h2 class="cd-name"><span class="cd-name-tail">${esc(profile.name)}${badge}</span></h2>`;
    }
    const last = words.pop();
    const first = words.join(' ');
    const lastSpan = noGradName ? esc(last) : `<span class="cd-name-accent">${esc(last)}</span>`;
    return `<h2 class="cd-name">${esc(first)} <span class="cd-name-tail">${lastSpan}${badge}</span></h2>`;
  }

  function renderAvatarHtml(profile, dc) {
    if (dc.photoPos === 'hidden') return '';
    const initial = Array.from(profile.name || '?')[0].toUpperCase();
    return `<div class="cd-avatar">${profile.photo ? `<img src="${esc(profile.photo)}" alt="${esc(profile.name)}" loading="eager" decoding="async">` : `<span>${esc(initial)}</span>`}</div>`;
  }

  function renderTemplateHeaderChrome(profile, dc, archetype) {
    const slugLabel = profile.slug || 'profile';
    if (archetype === 'developer') {
      return `
        <div class="cd-chrome-dev" aria-hidden="true">
          <span class="cd-chrome-dots"><i></i><i></i><i></i></span>
          <span class="cd-chrome-path">~/${esc(slugLabel)}.card</span>
          <span class="cd-chrome-tag">UTF-8</span>
        </div>`;
    }
    if (archetype === 'editorial') {
      return `
        <div class="cd-chrome-editorial">
          <span>PROFILE · DIGITAL EDITION</span>
          ${profile.company ? `<span>${esc(profile.company.toUpperCase())}</span>` : '<span>CARDLY</span>'}
        </div>`;
    }
    if (archetype === 'corporate') {
      const hasInlineLogo = profile.logo && dc.show.logo && dc.logoPos !== 'hidden';
      return `
        <div class="cd-chrome-corp">
          <span class="cd-brand-stamp">${esc(profile.company || 'PROFESSIONAL CREDENTIAL')}</span>
          ${hasInlineLogo ? `<img class="cd-chrome-corp__logo" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Company logo')}">` : ''}
        </div>`;
    }
    if (archetype === 'monochrome') {
      return `
        <div class="cd-chrome-mono">
          <span>IDENTITY</span>
          <span>${esc(compactProfileUrl(profile.cardUrl))}</span>
        </div>`;
    }
    return '';
  }

  /**
   * 1–4. Identity Block: Avatar + Full Name + Badge + Designation + Company
   */
  function renderIdentityBlock(profile, dc, archetype, forceCenter) {
    const archForceCenter = archetype === 'luxury' || archetype === 'creator' || archetype === 'classic';
    const isCenter = forceCenter || (archForceCenter && dc.align !== 'left') || dc.photoPos === 'center' || dc.align === 'center';
    const isRight = !isCenter && dc.photoPos === 'right';
    const cls = isCenter ? 'cd-id cd-id--center' : (isRight ? 'cd-id cd-id--right' : 'cd-id');
    const inlineLogo = profile.logo && dc.show.logo && (dc.logoPos === 'inline' || archetype === 'executive');
    const showCompany = profile.company && (!profile.roleDisplay || !profile.roleDisplay.toLowerCase().includes(profile.company.toLowerCase()) || inlineLogo);
    const devPrefix = archetype === 'developer' ? '<span class="cd-dev-prompt" aria-hidden="true">&gt; </span>' : '';

    return `
      <div class="${cls}" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
        ${renderAvatarHtml(profile, dc)}
        <div class="cd-id-text">
          ${renderNameHtml(profile, dc.show.badge !== false, archetype)}
          ${profile.roleDisplay ? `<div class="cd-role">${devPrefix}${esc(profile.roleDisplay)}</div>` : ''}
          ${profile.subtitleDisplay ? `<div class="cd-subrole">${esc(profile.subtitleDisplay)}</div>` : ''}
          ${showCompany ? `<div class="cd-company-row">${inlineLogo && profile.logo ? `<img src="${esc(profile.logo)}" alt="">` : ''}<span>${esc(profile.company)}</span></div>` : ''}
          ${archetype === 'luxury' ? `<div class="cd-luxury-ornament" aria-hidden="true"><span></span><i>◆</i><span></span></div>` : ''}
          ${archetype === 'classic' ? `<div class="cd-classic-rule" aria-hidden="true"></div>` : ''}
        </div>
      </div>`;
  }

  function renderPinnedLogo(profile, dc, archetype) {
    if (archetype === 'corporate') return ''; // Rendered cleanly inside corporate credential bar
    if (!profile.logo || !dc.show.logo || dc.logoPos === 'hidden' || dc.logoPos === 'inline' || archetype === 'executive') return '';
    return `<div class="cd-logo-pin cd-logo-pin--${esc(dc.logoPos)}" style="--cd-logo-scale:${Number(dc.logoScale || 1)}"><img class="cd-logo-img" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Company logo')}"></div>`;
  }

  /** 5. Short Professional Bio (auto-hidden when empty) */
  function renderBioBlock(profile, dc, centered) {
    if (!profile.sections.about || !dc.show.bio || !profile.about) return '';
    return `<p class="cd-bio ${centered ? 'cd-bio--center' : ''}" data-cd-block="bio" style="${offsetStyle(dc, 'bio')}">${esc(profile.about)}</p>`;
  }

  /** 6. Primary Contact Actions (auto-hidden when empty; recognizable icons) */
  function renderContactsBlock(profile, dc, opts, stacked, centered) {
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
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean, c.phone)} aria-label="Call ${esc(c.phone)}" title="${esc(c.phone)}" data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Call' : esc(c.phone)}</span></a>`);
      }
      if (c.phone2) {
        const clean2 = 'tel:' + c.phone2.replace(/[^0-9+]/g, '');
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean2, c.phone2)} aria-label="Secondary phone ${esc(c.phone2)}" title="${esc(c.phone2)}" data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Work phone' : esc(c.phone2)}</span></a>`);
      }
      if (c.whatsapp) {
        const waDigits = c.whatsapp.replace(/[^0-9]/g, '');
        if (waDigits) {
          const waHref = 'https://wa.me/' + waDigits;
          const waLabel = c.phone && c.phone.replace(/[^0-9]/g, '') === waDigits ? 'WhatsApp' : c.whatsapp;
          pills.push(`<a class="cd-contact-pill cd-contact-pill--wa" ${makePrivAttr(waHref, waLabel)} target="_blank" rel="noopener" aria-label="WhatsApp ${esc(c.whatsapp)}" title="WhatsApp: ${esc(c.whatsapp)}" data-cd-social="whatsapp">${ICONS.whatsapp}<span>${mask ? 'WhatsApp' : esc(waLabel)}</span></a>`);
        }
      }
      if (c.email) {
        pills.push(`<a class="cd-contact-pill" ${makePrivAttr('mailto:' + c.email, c.email)} aria-label="Email ${esc(c.email)}" title="${esc(c.email)}" data-cd-social="email">${ICONS.mail}<span>${mask ? 'Email' : esc(c.email)}</span></a>`);
      }
      if (c.website) {
        const disp = cleanUrlDisplay(c.website);
        pills.push(`<a class="cd-contact-pill" href="${esc(c.website)}" target="_blank" rel="noopener" aria-label="Website ${esc(disp)}" title="${esc(c.website)}" data-cd-social="website">${ICONS.globe}<span>${esc(disp)}</span></a>`);
      }
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) {
      const pDisp = cleanUrlDisplay(profile.portfolio);
      pills.push(`<a class="cd-contact-pill" href="${esc(profile.portfolio)}" target="_blank" rel="noopener" aria-label="Portfolio ${esc(pDisp)}" title="${esc(profile.portfolio)}" data-cd-social="portfolio">${ICONS.briefcase}<span>${esc(pDisp)}</span></a>`);
    }
    if (profile.sections.contact && dc.show.contact && c.address) {
      const mapUrl = 'https://maps.google.com/?q=' + encodeURIComponent(c.address);
      pills.push(`<a class="cd-contact-pill" href="${esc(mapUrl)}" target="_blank" rel="noopener" aria-label="Location ${esc(c.address)}" title="${esc(c.address)}" data-cd-social="map">${ICONS.pin}<span>${esc(c.address)}</span></a>`);
    }

    if (!pills.length) return '';
    const cls = ['cd-contacts', stacked ? 'cd-contacts--stack' : '', centered ? 'cd-contacts--center' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}" data-cd-block="contact" style="${offsetStyle(dc, 'contact')}">${pills.join('')}</div>`;
  }

  /** 7. Social Media Links (recognizable platform icons; only configured platforms shown) */
  function renderSocialsBlock(profile, dc, center) {
    if (!profile.sections.socials || !dc.show.socials) return '';
    const order = ['linkedin', 'instagram', 'x', 'github', 'youtube', 'tiktok', 'facebook', 'spotify'];
    const entries = order.filter(k => profile.socials[k]).map(k => [k, profile.socials[k]]);
    if (!entries.length) return '';
    return `
      <div class="cd-socials ${center ? 'cd-socials--center' : ''}" data-cd-block="socials" style="${offsetStyle(dc, 'socials')}">
        ${entries.map(([net, href]) => {
          const lbl = SOCIAL_LABELS[net] || net;
          return `<a class="cd-soc" href="${esc(href)}" target="_blank" rel="noopener" data-cd-social="${esc(net)}" title="${esc(lbl)}" aria-label="${esc(lbl)}">${socialSvg(net)}</a>`;
        }).join('')}
      </div>`;
  }

  /** 8a. Custom Links (auto-hidden when empty) */
  function renderLinksBlock(profile, dc, stacked, centered) {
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
      <div class="cd-links-grid ${centered ? 'cd-links-grid--center' : ''}" data-cd-block="links" style="${offsetStyle(dc, 'links')}">
        ${profile.links.map(l => `
          <a class="cd-link-chip" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)} — ${esc(l.url)}" data-cd-social="link">
            ${ICONS.link}
            <span class="cd-link-chip__lbl">${esc(l.label)}</span>
            ${ICONS.ext}
          </a>`).join('')}
      </div>`;
  }

  /** 8b. Skills & Expertise (auto-hidden when empty) */
  function renderSkillsBlock(profile, dc, center, archetype) {
    if (!profile.sections.skills || !dc.show.skills || !profile.skills.length) return '';
    const prefix = archetype === 'developer' ? '#' : '';
    return `
      <div class="cd-skills ${center ? 'cd-skills--center' : ''}" data-cd-block="skills" style="${offsetStyle(dc, 'skills')}">
        ${profile.skills.map(sk => `<span class="cd-skill" title="${esc(sk)}">${esc(prefix + sk)}</span>`).join('')}
      </div>`;
  }

  /** 8c. Portfolio Gallery (auto-hidden when empty) */
  function renderGalleryBlock(profile, dc, gridMode) {
    if (!profile.sections.gallery || dc.show.gallery === false || !profile.gallery.length) return '';
    return `
      <div class="cd-gallery ${gridMode ? 'cd-gallery--grid' : 'cd-gallery--strip'}" data-cd-block="gallery" style="${offsetStyle(dc, 'gallery')}">
        ${profile.gallery.map((src, idx) => `
          <button type="button" class="cd-gallery__item" data-cd-gallery-src="${esc(src)}" aria-label="View gallery photo ${idx + 1} of ${profile.gallery.length}">
            <img src="${esc(src)}" alt="${esc(profile.name)} photo ${idx + 1}" loading="lazy" decoding="async">
          </button>`).join('')}
      </div>`;
  }

  /** Interactive Save Contact CTA (omitted automatically when opts.staticExport is true) */
  function renderSaveCtaBlock(profile, dc, opts, fullWidth, centerWrap) {
    if (opts.staticExport) return '';
    if (!opts.onSaveContact && !opts.editable && !profile.contact.website) return '';
    const inner = opts.onSaveContact || opts.editable
      ? `<button type="button" class="cd-cta-btn" ${fullWidth ? 'style="width:100%"' : ''} data-cd-save="1">${ICONS.addUser}<span>Save Contact</span>${ICONS.arrow}</button>`
      : `<a class="cd-cta-btn" ${fullWidth ? 'style="width:100%"' : ''} href="${esc(profile.contact.website)}" target="_blank" rel="noopener" data-cd-social="cta">${ICONS.globe}<span>Visit Website</span>${ICONS.arrow}</a>`;
    return `<div class="cd-cta-wrap ${centerWrap ? 'cd-cta-wrap--center' : ''}" data-cd-block="cta" style="${offsetStyle(dc, 'cta')}">${inner}</div>`;
  }

  /** 9. High-Contrast Quiet-Zone QR Code Component */
  function renderQrBlock(profile, dc, caption) {
    if (!profile.sections.qr || !dc.show.qr) return '';
    return `
      <div class="cd-qr-box" data-cd-block="qr" style="${offsetStyle(dc, 'qr')}">
        <div class="cd-qr-mount" data-qr-url="${esc(profile.qrUrl)}"></div>
        ${caption !== false ? `<span class="cd-qr-cap">${esc(caption || 'Scan to Connect')}</span>` : ''}
      </div>`;
  }

  /** 10. Subtle Cardly Platform Branding (supports hideBranding for future Pro plans) */
  function renderBrandMark(profile, layout) {
    if (profile.hideBranding || (layout.globalStyle && layout.globalStyle.hideBranding)) return '';
    return `<span class="cd-powered">${ICONS.spark}<span>Powered by <b>Cardly</b></span></span>`;
  }

  function renderBgLayers(profile, layout) {
    const g = layout.globalStyle;
    const surface = resolveSurface(layout, profile);
    const { archetype } = resolveArchetype(profile, layout);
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
      const op = Math.max(0.22, Math.min(0.92, Number(g.bgImageOpacity ?? 45) / 100));
      const scrimRgb = surface === 'light' ? '248,250,252' : '8,12,22';
      return `<div class="cd-bg-layer" style="background-image:url('${esc(img)}')"></div><div class="cd-bg-scrim" style="background:rgba(${scrimRgb},${op})"></div>`;
    }

    if (profile.cover && surface === 'dark' && archetype !== 'monochrome' && archetype !== 'developer') {
      return `<div class="cd-bg-cover-wash" style="background-image:url('${esc(profile.cover)}')"></div>`;
    }
    return '';
  }

  function cardShellAttrs(dimKey, profile, layout, dc, opts, extraCls) {
    const g = layout.globalStyle;
    const { archetype } = resolveArchetype(profile, layout);
    const surface = resolveSurface(layout, profile);
    const fontKey = resolveFont(profile, layout);
    const avatarShape = resolveAvatarShape(profile, layout);
    const [a1, a2] = resolveColors(profile, layout);
    const pal = ensureContrastPair(a1, a2, surface);
    const nameFit = computeNameFit(profile.name);
    const density = computeDensity(profile, dc);
    const textOverride = g.textColor ? `--cd-text:${esc(g.textColor)};` : '';
    const cls = ['cd-card', `cd-card--${dimKey}`, opts.editable ? 'cd-card--editable' : '', extraCls || ''].filter(Boolean).join(' ');
    return `class="${cls}" data-archetype="${esc(archetype)}" data-theme-preset="${esc(archetype)}" data-surface="${esc(surface)}" data-density="${density}" data-font="${esc(fontKey)}" data-border="${esc(g.borderStyle)}" data-spacing="${esc(g.spacing)}" data-avatar="${esc(avatarShape)}" style="--cd-a1:${esc(a1)};--cd-a2:${esc(a2)};--cd-a1-ink:${esc(pal.ink1)};--cd-a2-ink:${esc(pal.ink2)};--cd-glow-1:${esc(pal.glow1)};--cd-glow-2:${esc(pal.glow2)};--cd-btn-1:${esc(pal.btn1)};--cd-btn-2:${esc(pal.btn2)};--cd-radius:${Number(g.borderRadius ?? 22)}px;--cd-type-scale:${Number(dc.typeScale || 1)};--cd-name-fit:${nameFit};${textOverride}"`;
  }

  function orderBlocks(dc, map, excludeKeys, archetype) {
    const ex = new Set(excludeKeys || []);
    const seen = new Set();
    const out = [];
    // Creator archetype prioritizes social icons right under bio for social-first impact
    const baseOrder = archetype === 'creator'
      ? ['identity', 'socials', 'bio', 'cta', 'links', 'contact', 'skills', 'gallery']
      : (dc.blocks || []);
    baseOrder.forEach(k => {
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

  function wrapBentoCells(blocksArray) {
    return blocksArray.filter(Boolean).map(html => `<div class="cd-bento-cell">${html}</div>`).join('');
  }

  /* =========================================================================
     Adaptive Dimension Compositions Across All 12 Template Archetypes
     ========================================================================= */

  /* 1. Horizontal Cards: Classic 16:10 & Physical Business Card 85×55 mm */
  function buildHorizontal(dimKey, profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const isCenter = dc.align === 'center';
    const chrome = renderTemplateHeaderChrome(profile, dc, archetype);

    const partsMap = {
      identity: renderIdentityBlock(profile, dc, archetype, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false, isCenter),
      socials:  isCenter ? renderSocialsBlock(profile, dc, true) : '',
      links:    renderLinksBlock(profile, dc, false, isCenter),
      skills:   renderSkillsBlock(profile, dc, isCenter, archetype),
      gallery:  dimKey === 'print_85_55' ? '' : renderGalleryBlock(profile, dc, false),
    };

    const mainContent = archetype === 'bento'
      ? `<div class="cd-bento-stack">${wrapBentoCells([partsMap.identity, partsMap.bio, partsMap.contact, partsMap.links, partsMap.skills])}</div>`
      : orderBlocks(dc, partsMap, ['qr', 'cta', 'branding'], archetype);

    const asideSocials = !isCenter ? renderSocialsBlock(profile, dc, true) : '';
    const asideSave = (!opts.staticExport && (opts.onSaveContact || opts.editable))
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';
    const hasQr = profile.sections.qr && dc.show.qr;

    return `
      <div ${cardShellAttrs(dimKey, profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc, archetype)}
        <div class="cd-inner">
          ${chrome}
          <div class="cd-layout-classic ${isCenter ? 'cd-layout-classic--center' : ''}">
            <div class="cd-classic-main cd-scroll-zone">${mainContent}</div>
            <div class="cd-classic-aside">
              ${hasQr ? renderQrBlock(profile, dc, 'Scan to Connect') : ''}
              ${asideSocials}
              ${asideSave}
              <div class="cd-aside-meta">
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(compactProfileUrl(profile.cardUrl))}</span>
                ${renderBrandMark(profile, layout)}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 2. Square (1:1) — Balanced Modular Composition */
  function buildSquare(profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const isCenter = dc.align === 'center' || archetype === 'luxury' || archetype === 'classic';
    const chrome = renderTemplateHeaderChrome(profile, dc, archetype);

    const topParts = {
      identity: renderIdentityBlock(profile, dc, archetype, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false, isCenter),
      links:    renderLinksBlock(profile, dc, false, isCenter),
      skills:   renderSkillsBlock(profile, dc, isCenter, archetype),
      gallery:  renderGalleryBlock(profile, dc, false),
    };

    const orderedMain = archetype === 'bento'
      ? `<div class="cd-bento-stack">${wrapBentoCells([topParts.identity, topParts.bio, topParts.contact, topParts.links, topParts.skills])}</div>`
      : orderBlocks(dc, topParts, ['qr', 'socials', 'cta', 'branding'], archetype);

    const savePill = (!opts.staticExport && (opts.onSaveContact || opts.editable))
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';
    const socialsHtml = renderSocialsBlock(profile, dc, false);
    const qrHtml = renderQrBlock(profile, dc, 'Scan to Connect');

    return `
      <div ${cardShellAttrs('square_1_1', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc, archetype)}
        <div class="cd-inner">
          ${chrome}
          <div class="cd-layout-square">
            <div class="cd-square-top cd-scroll-zone">${orderedMain}</div>
            <div class="cd-square-bento">
              <div class="cd-square-bento-left">
                ${(savePill || socialsHtml) ? `<div class="cd-bento-actions">${savePill}${socialsHtml}</div>` : ''}
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(compactProfileUrl(profile.cardUrl))}</span>
                ${renderBrandMark(profile, layout)}
              </div>
              ${qrHtml}
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 3. Portrait (4:5) — Cohesive Vertical Rhythm (Zero Dead Gap!) */
  function buildPortrait(profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const isCenter = (dc.align === 'center' || archetype === 'luxury' || archetype === 'creator' || archetype === 'classic') && archetype !== 'developer' && archetype !== 'executive' && archetype !== 'minimal';
    const chrome = renderTemplateHeaderChrome(profile, dc, archetype);
    const showCoverStrip = (profile.cover || archetype === 'creator') && layout.globalStyle.bgMode === 'theme' && archetype !== 'minimal' && archetype !== 'monochrome' && archetype !== 'developer';

    const bodyBlocks = {
      identity: renderIdentityBlock(profile, dc, archetype, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      contact:  renderContactsBlock(profile, dc, opts, false, isCenter),
      socials:  renderSocialsBlock(profile, dc, isCenter),
      links:    renderLinksBlock(profile, dc, false, isCenter),
      skills:   renderSkillsBlock(profile, dc, isCenter, archetype),
      gallery:  renderGalleryBlock(profile, dc, false),
      cta:      renderSaveCtaBlock(profile, dc, opts, false, isCenter),
    };

    const orderedBody = archetype === 'bento'
      ? `<div class="cd-bento-stack">${wrapBentoCells([bodyBlocks.identity, bodyBlocks.bio, bodyBlocks.contact, bodyBlocks.socials, bodyBlocks.links, bodyBlocks.skills, bodyBlocks.cta])}</div>`
      : orderBlocks(dc, bodyBlocks, ['qr', 'branding'], archetype);

    const qrHtml = renderQrBlock(profile, dc, false);

    return `
      <div ${cardShellAttrs('portrait_4_5', profile, layout, dc, opts, showCoverStrip && profile.cover ? 'cd-card--has-strip' : '')}>
        ${renderBgLayers(profile, layout)}
        ${showCoverStrip && profile.cover ? `<div class="cd-portrait-banner" style="background-image:url('${esc(profile.cover)}')"></div>` : ''}
        ${renderPinnedLogo(profile, dc, archetype)}
        <div class="cd-inner">
          ${chrome}
          <div class="cd-layout-portrait">
            <div class="cd-portrait-body cd-scroll-zone">${orderedBody}</div>
            ${qrHtml ? `
            <div class="cd-portrait-dock">
              <div class="cd-portrait-dock-info">
                <b>Scan to Connect</b>
                <span>${esc(compactProfileUrl(profile.cardUrl))}</span>
                ${renderBrandMark(profile, layout)}
              </div>
              ${qrHtml}
            </div>` : `<div class="cd-foot-inline">${renderBrandMark(profile, layout)}</div>`}
          </div>
        </div>
      </div>`;
  }

  /* 4. Mobile Profile (9:16) — Content-Adaptive Responsive Identity */
  function buildMobile(profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const isCenter = (dc.align === 'center' || archetype === 'luxury' || archetype === 'creator' || archetype === 'classic') && archetype !== 'developer' && archetype !== 'executive';
    const chrome = renderTemplateHeaderChrome(profile, dc, archetype);
    const heroImg = profile.cover || (archetype === 'creator' ? profile.photo : '');
    const hasHeroBanner = !!heroImg && layout.globalStyle.bgMode === 'theme' && archetype !== 'minimal' && archetype !== 'monochrome' && archetype !== 'developer';

    const stackMap = {
      identity: renderIdentityBlock(profile, dc, archetype, isCenter),
      bio:      renderBioBlock(profile, dc, isCenter),
      cta:      renderSaveCtaBlock(profile, dc, opts, true, false),
      contact:  renderContactsBlock(profile, dc, opts, true, false),
      socials:  renderSocialsBlock(profile, dc, isCenter),
      links:    renderLinksBlock(profile, dc, true, false),
      skills:   renderSkillsBlock(profile, dc, isCenter, archetype),
      gallery:  renderGalleryBlock(profile, dc, true),
    };

    const orderedStack = archetype === 'bento'
      ? `<div class="cd-bento-stack">${wrapBentoCells([stackMap.identity, stackMap.bio, stackMap.cta, stackMap.contact, stackMap.socials, stackMap.links, stackMap.skills, stackMap.gallery])}</div>`
      : orderBlocks(dc, stackMap, ['qr', 'branding'], archetype);

    const qrHtml = renderQrBlock(profile, dc, false);

    return `
      <div ${cardShellAttrs('mobile_9_16', profile, layout, dc, opts, hasHeroBanner ? 'cd-card--has-banner' : '')}>
        ${renderBgLayers(profile, layout)}
        ${hasHeroBanner ? `<div class="cd-mobile-banner" style="background-image:url('${esc(heroImg)}')"></div>` : ''}
        ${renderPinnedLogo(profile, dc, archetype)}
        <div class="cd-inner">
          ${chrome}
          <div class="cd-layout-mobile cd-scroll-zone">
            <div class="cd-mobile-stack">${orderedStack}</div>
            ${qrHtml ? `
              <div class="cd-mobile-qr-bar" data-cd-block="qr" style="${offsetStyle(dc, 'qr')}">
                ${qrHtml}
                <div class="cd-portrait-dock-info">
                  <b>Scan to Connect</b>
                  <span>${esc(compactProfileUrl(profile.cardUrl))}</span>
                  ${renderBrandMark(profile, layout)}
                </div>
              </div>` : `<div class="cd-foot-inline">${renderBrandMark(profile, layout)}</div>`}
          </div>
        </div>
      </div>`;
  }

  /* 5. Landscape (16:9) — Balanced Two-Column Widescreen Composition */
  function buildLandscape(profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const chrome = renderTemplateHeaderChrome(profile, dc, archetype);
    const savePill = (!opts.staticExport && (opts.onSaveContact || opts.editable))
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    const leftMap = {
      identity: renderIdentityBlock(profile, dc, archetype, false),
      bio:      renderBioBlock(profile, dc, false),
      contact:  renderContactsBlock(profile, dc, opts, false, false),
      links:    renderLinksBlock(profile, dc, false, false),
      skills:   renderSkillsBlock(profile, dc, false, archetype),
      gallery:  renderGalleryBlock(profile, dc, false),
    };

    const leftBody = archetype === 'bento'
      ? `<div class="cd-bento-stack">${wrapBentoCells([leftMap.identity, leftMap.bio, leftMap.contact, leftMap.links, leftMap.skills])}</div>`
      : orderBlocks(dc, leftMap, ['socials', 'qr', 'cta', 'branding'], archetype);

    return `
      <div ${cardShellAttrs('landscape_16_9', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc, archetype)}
        <div class="cd-inner">
          ${chrome}
          <div class="cd-layout-landscape">
            <div class="cd-landscape-main cd-scroll-zone">
              ${leftBody}
            </div>
            <div class="cd-landscape-aside">
              ${renderQrBlock(profile, dc, 'Scan to Connect')}
              ${renderSocialsBlock(profile, dc, true)}
              ${savePill}
              <div class="cd-aside-meta">
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(compactProfileUrl(profile.cardUrl))}</span>
                ${renderBrandMark(profile, layout)}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* 6. Dual-Sided 3D Card (16:10 Front & Back) */
  function buildDual3D(profile, layout, dc, opts) {
    const { archetype } = resolveArchetype(profile, layout);
    const frontCenter = (dc.frontAlign || dc.align) === 'center' || archetype === 'luxury' || archetype === 'classic';
    const savePill = (!opts.staticExport && (opts.onSaveContact || opts.editable))
      ? `<button type="button" class="cd-cta-btn cd-cta-btn--sm" data-cd-save="1">${ICONS.addUser}<span>Save Contact</span></button>`
      : '';

    const frontFace = `
      <div class="cd-3d-face cd-3d-face--front" data-face="front">
        <div ${cardShellAttrs('dual_16_10', profile, layout, dc, opts)}>
          ${renderBgLayers(profile, layout)}
          <div class="cd-inner">
            ${renderTemplateHeaderChrome(profile, dc, archetype)}
            <div class="cd-dual-front">
              <div class="cd-dual-front-top">
                <span class="cd-brand-stamp">${esc(profile.company || 'DIGITAL IDENTITY')}</span>
                ${(profile.logo && dc.show.logo && dc.logoPos !== 'hidden')
                  ? `<img class="cd-logo-img" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Logo')}" style="--cd-logo-scale:${Number(dc.logoScale || 1)}">`
                  : renderBrandMark(profile, layout)}
              </div>
              <div class="cd-dual-front-body cd-scroll-zone ${frontCenter ? 'cd-dual-front-body--center' : ''}">
                ${renderIdentityBlock(profile, dc, archetype, frontCenter)}
                ${renderBioBlock(profile, dc, frontCenter)}
                ${renderSkillsBlock(profile, dc, frontCenter, archetype)}
              </div>
              <div class="cd-dual-front-foot" data-cd-block="branding" style="${offsetStyle(dc, 'branding')}">
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(compactProfileUrl(profile.cardUrl))}</span>
                <button type="button" class="cd-dual-flip-hint" data-cd-inline-flip="1">Flip for Contact &amp; QR →</button>
              </div>
            </div>
          </div>
          <span class="cd-3d-sheen" aria-hidden="true"></span>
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
                ${renderContactsBlock(profile, dc, opts, false, false)}
                ${renderLinksBlock(profile, dc, false, false)}
                ${renderGalleryBlock(profile, dc, false)}
                ${renderSocialsBlock(profile, dc, false)}
              </div>
              <div class="cd-dual-back-right">
                ${renderQrBlock(profile, dc, 'Scan to Connect')}
                <span class="cd-url-pill" title="${esc(profile.cardUrl)}">${esc(compactProfileUrl(profile.cardUrl))}</span>
                <button type="button" class="cd-dual-flip-hint" data-cd-inline-flip="1">← Front Side</button>
              </div>
            </div>
          </div>
          <span class="cd-3d-sheen" aria-hidden="true"></span>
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

  /* ---- Accessible Lightbox for Gallery Thumbnails ---- */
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

  /* ---- Hydrate High-Contrast Quiet-Zone QR Codes & Interactive Handlers ---- */
  function hydrateCard(container, dimKey, profile, layout, opts) {
    // 1. Mount ISO Quiet-Zone High-Contrast QR Codes (margin=4 modules, #090d16 on #ffffff)
    container.querySelectorAll('.cd-qr-mount').forEach(mount => {
      const qrText = mount.getAttribute('data-qr-url') || profile.qrUrl;
      mount.innerHTML = '';
      if (window.OmniLib && window.OmniLib.QR) {
        try {
          const qr = window.OmniLib.QR.encode(qrText, 'MEDIUM');
          const canvas = window.OmniLib.qrToCanvas(qr, 6, 4, '#090d16', '#ffffff');
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', `QR code for ${profile.name}`);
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

    // 6. Dual-Sided 3D Flip Wiring
    //    Ways to flip: Front/Back switch, the in-card buttons, keyboard, tapping an
    //    empty part of the card, or dragging it sideways (the card follows the finger).
    //    Mouse hover tilts the card and moves a light sheen; a first visit can play a
    //    short "peek". Tilt, drag-rotation and peek are skipped for reduced motion.
    if (dimKey === 'dual_16_10') {
      const scene = container.querySelector('.cd-3d-scene');
      const sideBtns = container.querySelectorAll('[data-cd-side]');
      const sideSwitch = container.querySelector('.cd-side-switch');
      const sidePill = container.querySelector('[data-cd-side-pill]');
      const frontEl = scene && scene.querySelector('[data-face="front"]');
      const backEl  = scene && scene.querySelector('[data-face="back"]');
      const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      const live = !opts.editable && !opts.staticExport;
      let angle = opts.flipped ? 180 : 0;   // cumulative, so a drag flips in the direction of the finger
      let turningTimer = 0;

      const setFace = (el, hidden) => {
        if (!el) return;
        if (hidden) { el.setAttribute('aria-hidden', 'true'); el.setAttribute('inert', ''); }
        else { el.removeAttribute('aria-hidden'); el.removeAttribute('inert'); }
      };
      const isFlippedNow = () => !!scene && scene.classList.contains('is-flipped');

      const applyFlipState = (flipped, notify, dir) => {
        if (!scene) return;
        const changed = flipped !== isFlippedNow();
        if (changed) {
          angle += 180 * (dir || (flipped ? 1 : -1));
          scene.classList.remove('is-tilting', 'is-peek');
          scene.classList.add('is-turning');
          clearTimeout(turningTimer);
          turningTimer = setTimeout(() => scene.classList.remove('is-turning'), 720);
        }
        scene.style.setProperty('--cd-flip-deg', angle + 'deg');
        scene.classList.toggle('is-flipped', flipped);
        setFace(frontEl, flipped);
        setFace(backEl, !flipped);
        sideBtns.forEach(b => b.setAttribute('aria-pressed', String((b.getAttribute('data-cd-side') === 'back') === flipped)));
        if (sideSwitch) sideSwitch.classList.toggle('is-back', flipped);
        if (sidePill) sidePill.textContent = flipped ? 'Showing the back of the card' : 'Showing the front of the card';
        if (notify && changed) {
          if (!reduceMotion && navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
          if (typeof opts.onFlip === 'function') opts.onFlip(flipped);
        }
      };

      applyFlipState(!!opts.flipped, false);

      sideBtns.forEach(b => b.addEventListener('click', () => applyFlipState(b.getAttribute('data-cd-side') === 'back', true)));
      container.querySelectorAll('[data-cd-inline-flip]').forEach(ib => {
        ib.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          applyFlipState(!isFlippedNow(), true);
        });
      });

      if (scene) {
        scene.addEventListener('keydown', e => {
          if (e.target !== scene) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'f' || e.key === 'F' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = e.key === 'ArrowRight' ? true : (e.key === 'ArrowLeft' ? false : !isFlippedNow());
            applyFlipState(next, true);
          }
        });
      }

      if (scene && live) {
        const NO_GESTURE = 'a, button, input, textarea, select, label, [role="button"], [data-cd-gallery-src]';
        let press = null;        // { x, y, t, id }
        let dragging = false;
        let lastX = 0, lastT = 0, vx = 0;
        const width = () => scene.getBoundingClientRect().width || 1;
        const clearTilt = () => {
          ['--cd-tilt-x', '--cd-tilt-y', '--cd-sheen-x', '--cd-sheen-y'].forEach(k => scene.style.removeProperty(k));
          scene.classList.remove('is-tilting');
        };
        const hasSelection = () => { try { return String(window.getSelection() || '').length > 0; } catch (_) { return false; } };

        scene.addEventListener('pointerdown', e => {
          if (e.button !== 0 || e.target.closest(NO_GESTURE)) return;
          scene.classList.remove('is-peek');
          press = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
          lastX = e.clientX; lastT = press.t; vx = 0; dragging = false;
        });

        scene.addEventListener('pointermove', e => {
          if (press && e.pointerId === press.id) {
            const dx = e.clientX - press.x, dy = e.clientY - press.y;
            if (!dragging) {
              if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                dragging = true;
                clearTilt();
                scene.classList.add('is-dragging');
                try { scene.setPointerCapture(e.pointerId); } catch (_) {}
              } else if (Math.abs(dy) > 10) {
                press = null;      // vertical: let the page scroll
                return;
              }
            }
            if (dragging) {
              const now = performance.now();
              vx = (e.clientX - lastX) / Math.max(1, now - lastT);
              lastX = e.clientX; lastT = now;
              const deg = reduceMotion ? 0 : Math.max(-180, Math.min(180, dx / width() * 180));
              scene.style.setProperty('--cd-drag-deg', deg.toFixed(1) + 'deg');
              e.preventDefault();
            }
            return;
          }
          if (e.pointerType !== 'mouse' || reduceMotion || scene.classList.contains('is-turning')) return;
          const r = scene.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          scene.style.setProperty('--cd-tilt-y', (px * 10).toFixed(2) + 'deg');
          scene.style.setProperty('--cd-tilt-x', (-py * 8).toFixed(2) + 'deg');
          // The back face is mirrored in 3D space, so its sheen x runs the other way.
          const sx = (px + 0.5) * 100;
          scene.style.setProperty('--cd-sheen-x', (isFlippedNow() ? 100 - sx : sx).toFixed(1) + '%');
          scene.style.setProperty('--cd-sheen-y', ((py + 0.5) * 100).toFixed(1) + '%');
          scene.classList.add('is-tilting');
        });

        const endPress = (e, cancelled) => {
          if (!press || e.pointerId !== press.id) return;
          const p = press;
          press = null;
          const dx = e.clientX - p.x;
          if (dragging) {
            dragging = false;
            scene.classList.remove('is-dragging');
            scene.style.removeProperty('--cd-drag-deg');
            const flick = Math.abs(vx) > 0.6 && Math.sign(vx) === Math.sign(dx);
            if (!cancelled && (Math.abs(dx) > width() * 0.28 || flick)) {
              applyFlipState(!isFlippedNow(), true, dx > 0 ? 1 : -1);
            }
            return;
          }
          if (cancelled) return;
          const moved = Math.hypot(dx, e.clientY - p.y);
          if (moved < 8 && performance.now() - p.t < 450 && !hasSelection()) {
            applyFlipState(!isFlippedNow(), true);
          }
        };
        scene.addEventListener('pointerup', e => endPress(e, false));
        scene.addEventListener('pointercancel', e => endPress(e, true));
        scene.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !dragging) clearTilt(); });

        if (opts.peekHint && !reduceMotion && !opts.flipped) {
          let seen = false;
          try { seen = sessionStorage.getItem('cardly-peek-seen') === '1'; } catch (_) {}
          if (!seen) {
            setTimeout(() => {
              if (!scene.isConnected || press || isFlippedNow()) return;
              try { sessionStorage.setItem('cardly-peek-seen', '1'); } catch (_) {}
              scene.classList.add('is-peek');
              setTimeout(() => scene.classList.remove('is-peek'), 1700);
            }, 900);
          }
        }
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
      case 'classic_16_10':
      case 'print_85_55':    cardHtml = buildHorizontal(dimKey, profile, layout, dc, opts); break;
      case 'square_1_1':     cardHtml = buildSquare(profile, layout, dc, opts); break;
      case 'portrait_4_5':   cardHtml = buildPortrait(profile, layout, dc, opts); break;
      case 'landscape_16_9': cardHtml = buildLandscape(profile, layout, dc, opts); break;
      case 'dual_16_10':     cardHtml = buildDual3D(profile, layout, dc, opts); break;
      case 'mobile_9_16':
      default:               cardHtml = buildMobile(profile, layout, dc, opts); break;
    }

    const flipControls = dimKey === 'dual_16_10' ? `
      <div class="cd-flip-bar">
        <div class="cd-side-switch ${opts.flipped ? 'is-back' : ''}" role="group" aria-label="Card side">
          <span class="cd-side-switch__thumb" aria-hidden="true"></span>
          <button type="button" class="cd-side-switch__btn" data-cd-side="front" aria-pressed="${opts.flipped ? 'false' : 'true'}">Front</button>
          <button type="button" class="cd-side-switch__btn" data-cd-side="back" aria-pressed="${opts.flipped ? 'true' : 'false'}">Back</button>
        </div>
        ${(!opts.editable && !opts.staticExport) ? `<span class="cd-flip-tip" aria-hidden="true">${ICONS.flip}<span>Tap or drag the card</span></span>` : ''}
        <span class="cd-sr-only" data-cd-side-pill role="status" aria-live="polite">${opts.flipped ? 'Showing the back of the card' : 'Showing the front of the card'}</span>
      </div>` : '';

    const fluidCls = (opts.fluidMobile && (dimKey === 'mobile_9_16' || dimKey === 'portrait_4_5')) ? 'cd-frame--fluid' : '';
    container.innerHTML = `
      <div class="cd-viewport">
        <div class="cd-frame cd-frame--${esc(dimKey)} ${fluidCls}">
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
    TEMPLATE_SPECS,
    SOCIAL_SVGS,
    SOCIAL_LABELS,
    defaultLayout,
    defaultDimConfig,
    normalizeLayout,
    normalizeProfile,
    resolveArchetype,
    resolveColors,
    resolveSurface,
    resolveFont,
    resolveAvatarShape,
    ensureContrastPair,
    contrastRatio,
    render,
    renderSwitcher,
  };
})();
