/* =========================================================================
   Cardly 2.0 — Multi-Dimensional Card Rendering Engine
   Shared across Card Editor, Public Card Page, and Export Preview.
   One Single Source of Truth for profile data; distinct optimized
   compositions for every aspect ratio.
   ========================================================================= */
(function () {
  'use strict';

  const DIMENSIONS = {
    classic_16_10: { id: 'classic_16_10', name: 'Classic Business Card', short: 'Classic', ratio: '16:10', width: 1600, height: 1000, dual: false },
    square_1_1:    { id: 'square_1_1',    name: 'Square',                short: 'Square',  ratio: '1:1',   width: 1080, height: 1080, dual: false },
    portrait_4_5:  { id: 'portrait_4_5',  name: 'Portrait',              short: 'Portrait',ratio: '4:5',   width: 1080, height: 1350, dual: false },
    mobile_9_16:   { id: 'mobile_9_16',   name: 'Full-screen Mobile',    short: 'Mobile',  ratio: '9:16',  width: 1080, height: 1920, dual: false },
    landscape_16_9:{ id: 'landscape_16_9',name: 'Landscape',             short: 'Landscape',ratio:'16:9',  width: 1920, height: 1080, dual: false },
    dual_16_10:    { id: 'dual_16_10',    name: 'Dual-sided 3D Card',    short: 'Dual 3D', ratio: '16:10', width: 1600, height: 1000, dual: true },
  };

  const THEMES = {
    glassmorphism: { name: 'Glassmorphism', desc: 'Frosted translucent layers over ambient light' },
    minimal:       { name: 'Minimal',       desc: 'Clean architectural surface with crisp hairlines' },
    corporate:     { name: 'Corporate',     desc: 'Structured executive hierarchy with brand accent band' },
    luxury:        { name: 'Luxury',        desc: 'Obsidian & metallic double-frame with serif accents' },
    modern:        { name: 'Modern Bento',  desc: 'Modular Bento tiles and bold display contrast' },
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
    mail:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    globe:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pin:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    flip:      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2.1l4 4-4 4"/><path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4"/><path d="M21 11.8v2a4 4 0 0 1-4 4H4.2"/></svg>',
    arrow:     '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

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
    let role = parts[0] ? parts[0].replace(/\s*@.*$/, '').trim() : t;
    let comp = '';
    const mAt = t.match(/@\s*([A-Za-z0-9][\w .&'-]{1,40})/);
    const mWord = t.match(/\bat\s+([A-Z][\w .&'-]{1,40})/);
    if (mAt) comp = mAt[1].trim();
    else if (mWord) comp = mWord[1].trim();
    comp = comp.replace(/\s*[|/,•·].*$/, '').trim();
    return [role, comp];
  }

  function defaultDimConfig(dim) {
    const map = {
      classic_16_10: { align: 'split', typeScale: 1, photoPos: 'left', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'contact', 'socials', 'qr'], offsets: {}, show: { qr: true, bio: true, socials: true, contact: true, skills: false, logo: true, badge: true, portfolio: true } },
      square_1_1:    { align: 'center', typeScale: 1, photoPos: 'center', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'skills', 'socials', 'qr'], offsets: {}, show: { qr: true, bio: true, socials: true, contact: true, skills: true, logo: true, badge: true, portfolio: true } },
      portrait_4_5:  { align: 'center', typeScale: 1, photoPos: 'center', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'cta', 'skills', 'socials', 'contact', 'qr'], offsets: {}, show: { qr: true, bio: true, socials: true, contact: true, skills: true, logo: true, badge: true, portfolio: true } },
      mobile_9_16:   { align: 'left', typeScale: 1, photoPos: 'left', logoPos: 'top-right', logoScale: 1, blocks: ['identity', 'bio', 'socials', 'cta', 'contact', 'links', 'skills', 'gallery', 'qr'], offsets: {}, show: { qr: true, bio: true, socials: true, contact: true, skills: true, logo: true, badge: true, portfolio: true } },
      landscape_16_9:{ align: 'split', typeScale: 1, photoPos: 'left', logoPos: 'top-left', logoScale: 1, blocks: ['identity', 'bio', 'skills', 'contact', 'socials', 'qr'], offsets: {}, show: { qr: true, bio: true, socials: true, contact: true, skills: true, logo: true, badge: true, portfolio: true } },
      dual_16_10:    { align: 'split', typeScale: 1, photoPos: 'left', logoPos: 'top-right', logoScale: 1, frontAlign: 'left', backAlign: 'split', blocks: ['identity', 'branding'], backBlocks: ['contact', 'portfolio', 'socials', 'qr'], offsets: {}, show: { qr: true, bio: false, socials: true, contact: true, skills: false, logo: true, badge: true, portfolio: true } },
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
      out.dimensions[k] = Object.assign({}, dBase, dIn, {
        blocks: Array.isArray(dIn.blocks) && dIn.blocks.length ? dIn.blocks.slice() : dBase.blocks,
        offsets: Object.assign({}, dIn.offsets || {}),
        show: Object.assign({}, dBase.show, dIn.show || {}),
      });
      if (k === 'dual_16_10') {
        out.dimensions[k].backBlocks = Array.isArray(dIn.backBlocks) && dIn.backBlocks.length
          ? dIn.backBlocks.slice() : dBase.backBlocks;
      }
    });
    return out;
  }

  function normalizeProfile(c, cardUrl) {
    c = c || {};
    const [parsedRole, parsedCompany] = parseRoleCompany(c.tagline || '');
    const designation = (c.designation || '').trim() || parsedRole;
    const company = (c.company || '').trim() || parsedCompany;
    const url = c.cardUrl || cardUrl || location.href.split('?')[0];
    const qrUrl = c.qrUrl || (url + (url.includes('?') ? '&' : '?') + 'src=qr');
    return {
      slug: c.slug || '',
      template: c.template || 'default',
      name: (c.name || '').trim() || 'Your Name',
      designation,
      company,
      tagline: (c.tagline || '').trim() || [designation, company].filter(Boolean).join(' @ '),
      about: (c.about || '').trim(),
      photo: c.photo || '',
      cover: c.cover || '',
      logo: c.logo || '',
      portfolio: c.portfolio || '',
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

  function cleanUrlDisplay(u) {
    return String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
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

  function resolveSurface(layout) {
    const sm = layout.globalStyle.surfaceMode || 'auto';
    if (sm === 'light' || sm === 'dark') return sm;
    if (layout.themePreset === 'minimal' || layout.themePreset === 'corporate') {
      const docTheme = document.documentElement.getAttribute('data-theme');
      return docTheme === 'dark' ? 'dark' : 'light';
    }
    return 'dark';
  }

  /* ---- Reusable Sub-Component Builders ---- */
  function renderNameHtml(profile, showBadge) {
    const parts = profile.name.split(/\s+/).filter(Boolean);
    const last = parts.length > 1 ? parts.pop() : '';
    const first = parts.join(' ') || profile.name;
    const badge = showBadge ? verifiedSeal(profile.verified) : '';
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
    const roleText = profile.designation || (!profile.company ? profile.tagline : '');
    return `
      <div class="${cls}" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
        ${renderAvatarHtml(profile, dc)}
        <div class="cd-id-text">
          ${renderNameHtml(profile, dc.show.badge !== false)}
          ${roleText ? `<div class="cd-role">${esc(roleText)}</div>` : ''}
          ${profile.company ? `<div class="cd-company-row">${inlineLogo ? `<img src="${esc(profile.logo)}" alt="">` : ''}<span>${esc(profile.company)}</span></div>` : ''}
        </div>
      </div>`;
  }

  function renderPinnedLogo(profile, dc) {
    if (!profile.logo || !dc.show.logo || dc.logoPos === 'hidden' || dc.logoPos === 'inline') return '';
    return `<div class="cd-logo-pin cd-logo-pin--${esc(dc.logoPos)}" style="--cd-logo-scale:${Number(dc.logoScale || 1)}"><img class="cd-logo-img" src="${esc(profile.logo)}" alt="${esc(profile.company || 'Company logo')}"></div>`;
  }

  function renderSocialsBlock(profile, dc, center) {
    if (!profile.sections.socials || !dc.show.socials) return '';
    const entries = Object.entries(profile.socials).filter(([, v]) => v);
    if (!entries.length) return '';
    return `
      <div class="cd-socials ${center ? 'cd-socials--center' : ''}" data-cd-block="socials" style="${offsetStyle(dc, 'socials')}">
        ${entries.map(([net, href]) => `<a class="cd-soc" href="${esc(href)}" target="_blank" rel="noopener" data-cd-social="${esc(net)}" aria-label="${esc(net)}">${socialSvg(net)}</a>`).join('')}
      </div>`;
  }

  function renderSkillsBlock(profile, dc, maxCount, center) {
    if (!profile.sections.skills || !dc.show.skills || !profile.skills.length) return '';
    const slice = profile.skills.slice(0, maxCount || 5);
    return `
      <div class="cd-skills ${center ? 'cd-skills--center' : ''}" data-cd-block="skills" style="${offsetStyle(dc, 'skills')}">
        ${slice.map(sk => `<span class="cd-skill">${esc(sk)}</span>`).join('')}
      </div>`;
  }

  function renderContactsBlock(profile, dc, opts, maxItems, stacked) {
    if (!profile.sections.contact || !dc.show.contact) return '';
    const c = profile.contact;
    const pills = [];
    const mask = !!opts.maskPrivate;

    const makePrivAttr = (href, label) => {
      if (mask) {
        return `href="#" rel="nofollow" data-cd-priv="${esc(btoa(href))}" data-cd-label="${esc(btoa(label))}"`;
      }
      return `href="${esc(href)}"`;
    };

    if (c.phone) {
      const clean = 'tel:' + c.phone.replace(/[^0-9+]/g, '');
      pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean, c.phone)} data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Call' : esc(c.phone)}</span></a>`);
    }
    if (c.phone2 && maxItems >= 4) {
      const clean2 = 'tel:' + c.phone2.replace(/[^0-9+]/g, '');
      pills.push(`<a class="cd-contact-pill" ${makePrivAttr(clean2, c.phone2)} data-cd-social="phone">${ICONS.phone}<span>${mask ? 'Work phone' : esc(c.phone2)}</span></a>`);
    }
    if (c.email) {
      pills.push(`<a class="cd-contact-pill" ${makePrivAttr('mailto:' + c.email, c.email)} data-cd-social="email">${ICONS.mail}<span>${mask ? 'Email' : esc(c.email)}</span></a>`);
    }
    if (c.website) {
      pills.push(`<a class="cd-contact-pill" href="${esc(c.website)}" target="_blank" rel="noopener" data-cd-social="website">${ICONS.globe}<span>${esc(cleanUrlDisplay(c.website))}</span></a>`);
    }
    if (profile.portfolio && profile.sections.portfolio && dc.show.portfolio) {
      pills.push(`<a class="cd-contact-pill" href="${esc(profile.portfolio)}" target="_blank" rel="noopener" data-cd-social="portfolio">${ICONS.briefcase}<span>Portfolio</span></a>`);
    }
    if (c.address && maxItems >= 5) {
      pills.push(`<span class="cd-contact-pill">${ICONS.pin}<span>${esc(c.address)}</span></span>`);
    }

    const shown = pills.slice(0, maxItems || 3);
    if (!shown.length) return '';
    return `<div class="cd-contacts ${stacked ? 'cd-contacts--stack' : ''}" data-cd-block="contact" style="${offsetStyle(dc, 'contact')}">${shown.join('')}</div>`;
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
    const [a1, a2] = resolveColors(profile, layout);
    if (g.bgMode === 'solid') {
      return `<div class="cd-bg-layer" style="background:${esc(g.bgSolid || '#0b1220')}"></div>`;
    }
    if (g.bgMode === 'gradient') {
      return `<div class="cd-bg-layer" style="background:linear-gradient(${Number(g.bgGradAngle || 135)}deg, ${esc(a1)}, ${esc(a2)})"></div>`;
    }
    if (g.bgMode === 'image' && (profile.cover || profile.photo)) {
      const img = profile.cover || profile.photo;
      const op = Math.max(0.15, Math.min(0.92, Number(g.bgImageOpacity ?? 45) / 100));
      return `<div class="cd-bg-layer" style="background-image:url('${esc(img)}')"></div><div class="cd-bg-scrim" style="background:rgba(8,12,22,${op})"></div>`;
    }
    return '';
  }

  function cardShellAttrs(dimKey, profile, layout, dc, opts, extraCls) {
    const g = layout.globalStyle;
    const [a1, a2] = resolveColors(profile, layout);
    const surface = resolveSurface(layout);
    const nameFit = computeNameFit(profile.name);
    const textOverride = g.textColor ? `--cd-text:${esc(g.textColor)};` : '';
    const cls = ['cd-card', `cd-card--${dimKey}`, opts.editable ? 'cd-card--editable' : '', extraCls || ''].filter(Boolean).join(' ');
    return `class="${cls}" data-theme-preset="${esc(layout.themePreset)}" data-surface="${esc(surface)}" data-font="${esc(g.fontFamily)}" data-border="${esc(g.borderStyle)}" data-spacing="${esc(g.spacing)}" data-avatar="${esc(g.avatarShape)}" style="--cd-a1:${esc(a1)};--cd-a2:${esc(a2)};--cd-radius:${Number(g.borderRadius ?? 24)}px;--cd-type-scale:${Number(dc.typeScale || 1)};--cd-name-fit:${nameFit};${textOverride}"`;
  }

  /* ---- 6 Dedicated Aspect-Ratio Composition Builders ---- */
  function buildClassic(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const bioHtml = (profile.sections.about && dc.show.bio && profile.about)
      ? `<p class="cd-bio" data-cd-block="bio" style="${offsetStyle(dc, 'bio')}">${esc(profile.about)}</p>` : '';

    const partsMap = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio: bioHtml,
      contact: renderContactsBlock(profile, dc, opts, 3, false),
      socials: renderSocialsBlock(profile, dc, isCenter),
    };
    const orderedLeft = dc.blocks.filter(b => b !== 'qr' && partsMap[b]).map(b => partsMap[b]).join('');

    return `
      <div ${cardShellAttrs('classic_16_10', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-classic ${isCenter ? 'cd-layout-classic--center' : ''}">
            <div class="cd-classic-main">${orderedLeft}</div>
            <div class="cd-classic-aside">
              <span class="cd-brand-stamp">CARDLY</span>
              ${renderQrBlock(profile, dc, 'Scan to Connect')}
              <span class="cd-brand-stamp" style="letter-spacing:.03em;text-transform:none">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  function buildSquare(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const bioHtml = (profile.sections.about && dc.show.bio && profile.about)
      ? `<p class="cd-bio" style="${isCenter ? 'text-align:center;' : ''}${offsetStyle(dc, 'bio')}" data-cd-block="bio">${esc(profile.about)}</p>` : '';

    return `
      <div ${cardShellAttrs('square_1_1', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-square">
            <div class="cd-square-top">
              ${renderIdentityBlock(profile, dc, isCenter)}
              ${bioHtml}
              ${renderSkillsBlock(profile, dc, 4, isCenter)}
            </div>
            <div class="cd-square-bento">
              <div class="cd-square-bento-left">
                ${renderContactsBlock(profile, dc, opts, 2, false)}
                ${renderSocialsBlock(profile, dc, false)}
                <span class="cd-brand-stamp" style="letter-spacing:.04em;text-transform:none">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
              </div>
              ${renderQrBlock(profile, dc, 'Scan')}
            </div>
          </div>
        </div>
      </div>`;
  }

  function buildPortrait(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const bioHtml = (profile.sections.about && dc.show.bio && profile.about)
      ? `<p class="cd-bio" style="${isCenter ? 'text-align:center;' : ''}${offsetStyle(dc, 'bio')}" data-cd-block="bio">${esc(profile.about)}</p>` : '';
    const saveBtn = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn" data-cd-save="1" data-cd-block="cta" style="${offsetStyle(dc, 'cta')}">Save Contact ${ICONS.arrow}</button>`
      : (profile.contact.website ? `<a class="cd-cta-btn" href="${esc(profile.contact.website)}" target="_blank" rel="noopener" data-cd-social="cta" data-cd-block="cta" style="${offsetStyle(dc, 'cta')}">Visit Website ${ICONS.arrow}</a>` : '');

    const bodyBlocks = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio: bioHtml,
      cta: saveBtn ? `<div style="${isCenter ? 'text-align:center' : ''}">${saveBtn}</div>` : '',
      skills: renderSkillsBlock(profile, dc, 5, isCenter),
      contact: renderContactsBlock(profile, dc, opts, 3, false),
      socials: renderSocialsBlock(profile, dc, isCenter),
    };
    const orderedBody = dc.blocks.filter(b => b !== 'qr' && bodyBlocks[b]).map(b => bodyBlocks[b]).join('');

    return `
      <div ${cardShellAttrs('portrait_4_5', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-portrait">
            <div class="cd-portrait-body">${orderedBody}</div>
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

  function buildMobile(profile, layout, dc, opts) {
    const isCenter = dc.align === 'center';
    const bioHtml = (profile.sections.about && dc.show.bio && profile.about)
      ? `<p class="cd-bio" style="${isCenter ? 'text-align:center;' : ''}${offsetStyle(dc, 'bio')}" data-cd-block="bio">${esc(profile.about)}</p>` : '';
    const ctaHtml = opts.onSaveContact
      ? `<button type="button" class="cd-cta-btn" style="width:100%" data-cd-save="1" data-cd-block="cta">Save Contact ${ICONS.arrow}</button>`
      : `<div class="cd-cta-btn" style="width:100%" data-cd-block="cta">Save Contact ${ICONS.arrow}</div>`;

    const customLinks = (profile.sections.links && profile.links.length)
      ? `<div class="cd-mobile-links" data-cd-block="links" style="${offsetStyle(dc, 'links')}">
          ${profile.links.slice(0, 4).map(l => `<a class="cd-mobile-link" href="${esc(l.url)}" target="_blank" rel="noopener" data-cd-social="link"><span>${esc(l.label)}</span>${ICONS.arrow}</a>`).join('')}
        </div>` : '';

    const stackMap = {
      identity: renderIdentityBlock(profile, dc, isCenter),
      bio: bioHtml,
      socials: renderSocialsBlock(profile, dc, isCenter),
      cta: ctaHtml,
      contact: renderContactsBlock(profile, dc, opts, 4, true),
      links: customLinks,
      skills: renderSkillsBlock(profile, dc, 6, isCenter),
    };
    const orderedStack = dc.blocks.filter(b => b !== 'qr' && stackMap[b]).map(b => stackMap[b]).join('');

    return `
      <div ${cardShellAttrs('mobile_9_16', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-mobile">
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

  function buildLandscape(profile, layout, dc, opts) {
    const bioHtml = (profile.sections.about && dc.show.bio && profile.about)
      ? `<p class="cd-bio" data-cd-block="bio" style="${offsetStyle(dc, 'bio')}">${esc(profile.about)}</p>` : '';
    const roleLine = [profile.designation, profile.company].filter(Boolean).join(' · ') || profile.tagline;

    return `
      <div ${cardShellAttrs('landscape_16_9', profile, layout, dc, opts)}>
        ${renderBgLayers(profile, layout)}
        ${renderPinnedLogo(profile, dc)}
        <div class="cd-inner">
          <div class="cd-layout-landscape">
            <div class="cd-landscape-left" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
              ${renderAvatarHtml(profile, dc)}
              <span class="cd-brand-stamp">CARDLY ID</span>
            </div>
            <div class="cd-landscape-center">
              <div>
                ${renderNameHtml(profile, dc.show.badge !== false)}
                ${roleLine ? `<div class="cd-role">${esc(roleLine)}</div>` : ''}
              </div>
              ${bioHtml}
              ${renderSkillsBlock(profile, dc, 5, false)}
              ${renderContactsBlock(profile, dc, opts, 3, false)}
              ${renderSocialsBlock(profile, dc, false)}
            </div>
            <div class="cd-landscape-right">
              ${renderQrBlock(profile, dc, 'Scan Profile')}
              <span class="cd-brand-stamp" style="letter-spacing:.02em;text-transform:none">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  function buildDual3D(profile, layout, dc, opts) {
    const frontCenter = (dc.frontAlign || dc.align) === 'center';
    const roleText = profile.designation || profile.tagline;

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
              <div class="cd-dual-front-main ${frontCenter ? 'cd-dual-front-main--center' : ''}" data-cd-block="identity" style="${offsetStyle(dc, 'identity')}">
                ${renderAvatarHtml(profile, dc)}
                <div class="cd-id-text">
                  ${renderNameHtml(profile, dc.show.badge !== false)}
                  ${roleText ? `<div class="cd-role">${esc(roleText)}</div>` : ''}
                  ${profile.company ? `<div class="cd-company-row"><span>${esc(profile.company)}</span></div>` : ''}
                </div>
              </div>
              <div class="cd-dual-front-foot" data-cd-block="branding" style="${offsetStyle(dc, 'branding')}">
                <span class="cd-brand-stamp" style="letter-spacing:.04em;text-transform:none">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
                <span class="cd-brand-stamp">TAP OR FLIP FOR CONTACT →</span>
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
              <div class="cd-dual-back-left">
                <div>
                  <span class="cd-brand-stamp">DIRECT CONTACT &amp; LINKS</span>
                  <div style="font-weight:700;font-size:clamp(14px,3.2cqw,20px);margin-top:4px">${esc(profile.name)}</div>
                </div>
                ${renderContactsBlock(profile, dc, opts, 5, true)}
                ${renderSocialsBlock(profile, dc, false)}
              </div>
              <div class="cd-dual-back-right">
                ${renderQrBlock(profile, dc, 'Scan to Save')}
                <span class="cd-brand-stamp" style="letter-spacing:.03em;text-transform:none">${esc(cleanUrlDisplay(profile.cardUrl))}</span>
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

    // 5. Dual-Sided 3D Flip Wiring (Button + Touch Swipe + Keyboard + Inert Face Management)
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
          const next = !scene.classList.contains('is-flipped');
          applyFlipState(next, true);
        });
      }

      if (scene) {
        scene.addEventListener('keydown', e => {
          if (e.target !== scene) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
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

    // 6. Editor Drag-to-Position Blocks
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
   * @param {HTMLElement} container
   * @param {object} rawCard
   * @param {object} rawLayout
   * @param {object} opts { dimension, flipped, editable, maskPrivate, onFlip, onSocialClick, onSaveContact, onOffsetChange }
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
        <span class="cd-flip-side-pill" data-cd-side-pill>${opts.flipped ? 'Showing: Back' : 'Showing: Front'}</span>
      </div>` : '';

    container.innerHTML = `
      <div class="cd-viewport">
        <div class="cd-frame cd-frame--${esc(dimKey)}">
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
    render,
    renderSwitcher,
  };
})();
