// Cardly landing page motion (cardly.php only). Progressive enhancement:
// the page is complete without this file, and nothing runs when the visitor
// prefers reduced motion (the inline bootstrap never adds .lp-motion then).
import { animate, inView, scroll, stagger, hover } from 'https://cdn.jsdelivr.net/npm/motion@15.0.0/+esm';

const root = document.documentElement;
const EASE = [0.22, 1, 0.36, 1];

function run() {
  const stage = document.getElementById('lpStage');
  if (stage) heroSequence(stage);
  reveals();
}

/* ---------------------------------------------------------------- Hero */

// Resting pose of the card in 3D (matches the no-JS CSS pose).
const REST = { rotateX: 9, rotateY: -16, rotateZ: -2 };

function heroSequence(stage) {
  const card = stage.querySelector('.lp-stage__card');
  const glare = stage.querySelector('.lp-stage__glare');
  const phone = stage.querySelector('.lp-phone');
  const cam = stage.querySelector('.lp-phone__cam');
  const frame = stage.querySelector('.lp-phone__frame');
  const beam = stage.querySelector('.lp-phone__beam');
  const sheet = stage.querySelector('.lp-phone__sheet');
  const av = stage.querySelector('.lp-phone__av');
  const lines = stage.querySelectorAll('.lp-phone__name, .lp-phone__role, .lp-phone__row');
  const saved = stage.querySelector('.lp-phone__saved');
  const tick = stage.querySelector('.lp-phone__saved path');
  const travel = cam.offsetHeight * 0.3;

  // One orchestrated moment: the card arrives, the phone scans its QR code,
  // and the contact lands in the phone.
  const sequence = animate([
    [card, {
      opacity: [0, 1], y: [48, 0],
      rotateX: [24, REST.rotateX], rotateY: [-38, REST.rotateY], rotateZ: [-8, REST.rotateZ],
    }, { duration: 0.95, ease: EASE, at: 0 }],
    [phone, { opacity: [0, 1], y: [70, 0] }, { type: 'spring', bounce: 0.2, visualDuration: 0.7, at: 0.3 }],
    [beam, { opacity: [0, 1, 1, 0], y: [0, travel] }, { duration: 0.8, ease: 'easeInOut', at: 1.0 }],
    [frame, { scale: [1, 0.92, 1] }, { duration: 0.35, ease: EASE, at: 1.7 }],
    [sheet, { y: ['105%', '0%'] }, { type: 'spring', bounce: 0.18, visualDuration: 0.5, at: 1.9 }],
    [av, { scale: [0.5, 1], opacity: [0, 1] }, { type: 'spring', bounce: 0.35, visualDuration: 0.4, at: 2.05 }],
    [lines, { opacity: [0, 1], y: [8, 0] }, { duration: 0.35, delay: stagger(0.06), ease: EASE, at: 2.15 }],
    [saved, { opacity: [0, 1], scale: [0.88, 1] }, { type: 'spring', bounce: 0.4, visualDuration: 0.35, at: 2.5 }],
    [tick, { strokeDashoffset: [1, 0] }, { duration: 0.35, ease: 'easeOut', at: 2.65 }],
  ]);

  // After the sequence, the card answers the pointer: a spring tilt with a
  // moving highlight, and the phone drifts the other way for depth.
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer) {
    sequence.then(() => pointerTilt(stage, card, glare, phone));
  }

  // Scroll-linked depth as the hero leaves: the phone rises faster than the card.
  const hero = stage.closest('.lp-hero');
  const cardWrap = stage.querySelector('.lp-stage__cardwrap');
  const phoneWrap = stage.querySelector('.lp-stage__phonewrap');
  const opts = { target: hero, offset: ['start start', 'end start'] };
  scroll(animate(cardWrap, { y: [0, -30] }, { ease: 'linear' }), opts);
  scroll(animate(phoneWrap, { y: [0, -90] }, { ease: 'linear' }), opts);
}

function pointerTilt(stage, card, glare, phone) {
  const spring = { type: 'spring', stiffness: 170, damping: 20, mass: 0.6 };
  let rect = null;

  stage.addEventListener('pointerenter', () => { rect = stage.getBoundingClientRect(); });
  stage.addEventListener('pointermove', (e) => {
    if (!rect) rect = stage.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const dy = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    animate(card, { rotateY: REST.rotateY + dx * 12, rotateX: REST.rotateX - dy * 9 }, spring);
    animate(phone, { x: dx * -10, y: dy * -8 }, spring);
    glare.style.setProperty('--gx', ((dx + 1) * 50).toFixed(1) + '%');
    glare.style.setProperty('--gy', ((dy + 1) * 50).toFixed(1) + '%');
    glare.style.opacity = '1';
  });
  stage.addEventListener('pointerleave', () => {
    rect = null;
    animate(card, { rotateY: REST.rotateY, rotateX: REST.rotateX }, { type: 'spring', bounce: 0.25, visualDuration: 0.6 });
    animate(phone, { x: 0, y: 0 }, { type: 'spring', bounce: 0.25, visualDuration: 0.6 });
    glare.style.opacity = '0';
  });
  window.addEventListener('resize', () => { rect = null; }, { passive: true });
}

/* ------------------------------------------------------------- Sections */

function reveals() {
  // Section headings and plain blocks rise in once as they enter.
  inView('.lp-head, .lp-features > div, .lp-plan, .lp-close__inner', (el) => {
    animate(el, { opacity: [0, 1], y: [24, 0] }, { duration: 0.6, ease: EASE });
  }, { margin: '0px 0px -12% 0px' });

  // Designs: each row arrives left to right.
  const tpls = Array.from(document.querySelectorAll('.lp-tpl'));
  inView('.lp-tpl', (el) => {
    const col = window.innerWidth > 1000 ? tpls.indexOf(el) % 3 : window.innerWidth > 640 ? tpls.indexOf(el) % 2 : 0;
    animate(el, { opacity: [0, 1], y: [32, 0], scale: [0.97, 1] }, { duration: 0.7, delay: col * 0.09, ease: EASE });
  }, { margin: '0px 0px -8% 0px' });

  // Real proof: numbers, then the people, in reading order.
  inView('.lp-stats', (list) => {
    animate(Array.from(list.children), { opacity: [0, 1], y: [16, 0] }, { duration: 0.55, delay: stagger(0.1), ease: EASE });
  }, { margin: '0px 0px -10% 0px' });
  inView('.lp-people', (list) => {
    animate(Array.from(list.children), { opacity: [0, 1], y: [18, 0] }, { duration: 0.5, delay: stagger(0.05), ease: EASE });
  }, { margin: '0px 0px -10% 0px' });
  inView('.lp-quote', (el) => {
    animate(el, { opacity: [0, 1], y: [20, 0] }, { duration: 0.6, ease: EASE });
  }, { margin: '0px 0px -10% 0px' });

  // Steps are a sequence, so their rules draw one after another.
  inView('.lp-steps', (list) => {
    const items = list.querySelectorAll('li');
    animate(list.querySelectorAll('.lp-steps__rule'), { scaleX: [0, 1] }, { duration: 0.7, delay: stagger(0.22), ease: EASE });
    animate(items, { opacity: [0, 1], y: [16, 0] }, { duration: 0.55, delay: stagger(0.22, { startDelay: 0.1 }), ease: EASE });
  }, { margin: '0px 0px -15% 0px' });

  // Design previews tilt a little toward the pointer.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    hover('.lp-tpl', (el) => {
      const img = el.querySelector('img');
      const spring = { type: 'spring', stiffness: 220, damping: 22 };
      const move = (e) => {
        const r = el.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const dy = ((e.clientY - r.top) / r.height) * 2 - 1;
        animate(img, { rotateY: dx * 6, rotateX: -dy * 6, y: -4 }, spring);
      };
      el.addEventListener('pointermove', move);
      return () => {
        el.removeEventListener('pointermove', move);
        animate(img, { rotateY: 0, rotateX: 0, y: 0 }, { type: 'spring', bounce: 0.2, visualDuration: 0.4 });
      };
    });
  }
}

if (root.classList.contains('lp-motion')) {
  root.classList.add('lp-motion-on');
  try {
    run();
  } catch (err) {
    // Never leave content hidden: fall back to the static page.
    root.classList.remove('lp-motion', 'lp-motion-on');
    throw err;
  }
}
