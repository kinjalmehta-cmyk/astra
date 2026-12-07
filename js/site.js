/* Astra — site interactions (nav menus, mobile drawer, link destinations).
 *
 * DESTINATIONS: the Figma file defines labels but no URLs and no contents for
 * the Product / Pentest dropdowns. Every destination lives in LINKS / MENUS
 * below so they can be filled in one place. A dropdown with no items behaves
 * as a plain link to LINKS[<menu>] instead of opening an empty panel.
 */
(function () {
  'use strict';

  const LINKS = {
    product: '/product',
    pentest: '/pentest',
    pricing: '/pricing',
    customers: '/customers',
    partners: '/partners',
    signIn: '/login',
    sales: '/contact-sales',
    demo: '/book-a-demo',
    signup: '/signup',
  };

  // Dropdown contents — not present in the Figma design. Add {label, href} items.
  const MENUS = {
    product: [],
    pentest: [],
  };

  // Licensed Matter files present? Then restore the design's native tracking.
  if (document.fonts && document.fonts.load) {
    document.fonts.load('500 56px Matter').then((f) => {
      if (f.some((x) => x.family.replace(/"/g, '') === 'Matter')) document.documentElement.classList.remove('no-matter');
    }, () => {});
  }

  document.querySelectorAll('[data-link]').forEach((a) => {
    const href = LINKS[a.dataset.link];
    if (href) a.setAttribute('href', href);
  });

  const nav = document.querySelector('.nav');
  const triggers = [...document.querySelectorAll('.nav__trigger')];

  function closeAll(except) {
    triggers.forEach((t) => {
      if (t === except) return;
      t.setAttribute('aria-expanded', 'false');
      const m = document.getElementById(t.getAttribute('aria-controls'));
      if (m) m.hidden = true;
    });
  }

  triggers.forEach((t) => {
    const key = t.dataset.menu;
    const menu = document.getElementById(t.getAttribute('aria-controls'));
    const items = MENUS[key] || [];
    if (!items.length) {
      // No menu content defined: act as a normal link.
      t.removeAttribute('aria-expanded');
      t.removeAttribute('aria-controls');
      t.addEventListener('click', () => { window.location.href = LINKS[key]; });
      return;
    }
    menu.innerHTML = items.map((i) => `<a href="${i.href}">${i.label}</a>`).join('');
    t.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = t.getAttribute('aria-expanded') !== 'true';
      closeAll(t);
      t.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      if (open) menu.querySelector('a')?.focus({ preventScroll: true });
    });
    menu.addEventListener('keydown', (e) => {
      const links = [...menu.querySelectorAll('a')];
      const i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); links[(i - 1 + links.length) % links.length].focus(); }
    });
  });

  document.addEventListener('click', (e) => { if (!e.target.closest('.nav__item')) closeAll(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = triggers.find((t) => t.getAttribute('aria-expanded') === 'true');
    closeAll();
    if (open) open.focus();
    if (nav.classList.contains('nav--open')) toggleDrawer(false);
  });

  // Mobile drawer
  const burger = document.querySelector('.nav__burger');
  function toggleDrawer(open) {
    nav.classList.toggle('nav--open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', () => toggleDrawer(!nav.classList.contains('nav--open')));
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) toggleDrawer(false); });

  /* ---------- Hero headline: typewriter first line, then the rest fades up ----------
   * The first *visual* line is measured after the fonts load (it differs per screen
   * width). When it is typed, html.intro-go releases the rest of the opening sequence
   * (see "Hero opening sequence" in styles.css; hero.js listens for 'astra:intro').
   * Once everything is in, the original headline markup is restored untouched. */
  (function heroIntro() {
    const root = document.documentElement;
    const title = document.querySelector('.hero__title');
    const go = () => {
      if (root.classList.contains('intro-go')) return;
      window.__astraIntroAt = performance.now();
      root.classList.add('intro-go');
      window.dispatchEvent(new Event('astra:intro'));
    };
    const skip = !title || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || new URLSearchParams(location.search).has('t');
    if (skip) { root.classList.add('intro-skip'); go(); return; }

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const fontsReady = document.fonts ? Promise.race([document.fonts.ready, wait(900)]) : Promise.resolve();
    fontsReady.then(() => {
      const original = title.innerHTML;
      const label = title.textContent;
      const chars = [];
      (function split(node) {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 1) return split(n);
          if (n.nodeType !== 3) return;
          const frag = document.createDocumentFragment();
          for (const ch of n.textContent) {
            const c = document.createElement('span');
            c.className = 'ty-c';
            c.textContent = ch;
            frag.appendChild(c);
            chars.push(c);
          }
          n.replaceWith(frag);
        });
      })(title);
      title.setAttribute('aria-label', label);
      title.classList.add('is-typing');

      // first visual line = characters on the first character's line box
      const lh = parseFloat(getComputedStyle(title).lineHeight) || 60;
      const top0 = chars[0].getBoundingClientRect().top;
      let n1 = chars.findIndex((c) => c.getBoundingClientRect().top - top0 > lh / 2);
      if (n1 < 0) n1 = chars.length;
      const line1 = chars.slice(0, n1);
      // the rest: wrap each word in an inline-block so it can rise as it fades in
      let word = null;
      chars.slice(n1).forEach((c) => {
        c.classList.add('on');
        if (c.textContent.trim() === '') { word = null; return; }
        if (!word || word.parentNode !== c.parentNode) {
          word = document.createElement('span');
          word.className = 'ty-w';
          c.before(word);
        }
        word.appendChild(c);
      });

      // type: ~40ms a character with a little human variance, a beat longer on spaces
      let i = 0, prev = null;
      const step = () => {
        if (prev) prev.classList.remove('cur');
        if (i >= line1.length) {
          if (prev) prev.classList.add('cur');                 // caret rests at the end
          setTimeout(() => {
            if (prev) prev.classList.remove('cur');
            go();
            setTimeout(() => {                                  // everything is in: restore markup
              title.innerHTML = original;
              title.removeAttribute('aria-label');
            }, 1000);
          }, 280);
          return;
        }
        const c = line1[i++];
        c.classList.add('on', 'cur');
        prev = c;
        const jitter = ((i * 7919) % 13) / 13;                 // deterministic variance
        setTimeout(step, c.textContent === ' ' ? 75 : 34 + jitter * 18);
      };
      setTimeout(step, 120);
    });
  })();
})();
