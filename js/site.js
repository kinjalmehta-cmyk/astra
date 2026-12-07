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
})();
