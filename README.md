# Astra marketing page

Static HTML/CSS/JS build of Figma **"Flowtrix <> Astra 2026" → page *Kinjal* → frame `14`** (node `61338:16473`),
with the hero animation implemented from [`docs/HERO_ANIMATION.md`](docs/HERO_ANIMATION.md).
It has no framework, no build step, and no runtime dependencies.

```
index.html            page markup (nav, hero, stats strip, trust section)
css/styles.css        tokens, fonts, layout; all px values are Figma values at 1920
js/site.js            nav dropdowns, mobile drawer, link destinations (LINKS / MENUS)
js/hero.js            hero animation engine (canvas + DOM, deterministic timeline)
assets/               shipped assets only (fonts, images, icons, planet glyph data)
docs/                 the hero animation spec
src/  raw/            design sources for QA / asset rebuilds; NOT deployed
tools/                asset builders + QA scripts (not deployed)
```

Deploy `index.html`, `css/`, `js/` and `assets/`. You can serve them from any static host.

## Hero animation

`js/hero.js` renders a pure function of time, `render(t, real)`:

* `t` is the 29.6s story timeline: Discover 0 → Exploit 6.7 → Validate 13.7 → Fix 19.9 → reset 27.4 → loop.
* `real` is a continuous clock. It drives the planet's flowing glyphs and the binary stream on the orbit, so those never jump when the story loops or a tab is clicked.

Layers, bottom to top:

| layer | content |
|---|---|
| `#cv-glyphs` | planet glyph surface (sprites from the Figma image fills, `assets/img/planet-atlas.png`), repainted incrementally: only cells whose symbol or dissolve state changed |
| `#cv-planet` | transparent overlay: scan highlight, beam (normal + hard-light), target squares (overlay fills) |
| DOM | ASCII decor, agent, labels |
| `#cv-fx` | orbit ring + moving binary digits, dashed attack lines, travelling square signals |
| DOM | endpoint chips (blocked / validated / fixed states) |
| `#cv-top` | pulse heads, rings, bursts, validation glows, fix pixel reconstruction |

**Opening sequence** (first load only): the headline's first visual line types in character by character with a caret (`js/site.js`). The line is measured after the fonts load, because it differs per screen width. After a short pause, the rest of the headline fades up and `html.intro-go` releases the CTAs, planet, card and tabs (`Hero opening sequence` in `styles.css`). `hero.js` reveals the agent on that signal, then starts Discover at timeline 1.0s, so the agent's activation rings play and the scan follows 0.5s later. The original headline markup is restored once the intro finishes. Reduced motion and `?t=` skip the intro. If the script never runs, an inline failsafe releases everything after 5s, and without JS nothing is hidden.

The card metrics and the stage tabs are DOM elements and stay in sync with the same `t`. Clicking a tab, or using the arrow keys in the tablist, seeks to the start of that stage.

The animation pauses when the hero is off-screen or the tab is hidden. With `prefers-reduced-motion: reduce` it shows a static end-of-stage frame, and the tabs switch between those frames.

QA hook: `index.html?t=13.6` freezes the timeline at that second.

## Responsive behaviour

* **≥1200px**: the hero is the 1920×1016 Figma composition, scaled by `--k` (set in an inline head script so there is no layout shift).
* **<1200px**: the layout stacks (copy, then a cropped animation scene, then the card and tabs). Chip and agent labels are counter-scaled so they stay legible. Stats go to 2 columns and then 1, and the trust cards go to 1 column below 900px. The nav uses a drawer below 1024px.

Figma has no tablet or mobile frames, so these layouts are derived from the desktop design.

## Open items — need input from the design / marketing team

1. **Link destinations.** Figma has labels but no URLs. Every destination is in `LINKS` at the top of `js/site.js`: `/product`, `/pentest`, `/pricing`, `/customers`, `/partners`, `/login`, `/contact-sales`, `/book-a-demo`, `/signup`. **These are placeholder routes to be confirmed.**
2. **Product / Pentest dropdown contents** are not in the design. `MENUS` in `js/site.js` is empty, so those triggers act as plain links (no empty panels). Add `{label, href}` items there to turn them into dropdowns. Keyboard support, outside click and Escape handling are already wired.
3. **Matter typeface** is commercial and only in TRIAL form in the Figma file. Until licensed `.woff2` files are added (see the commented `@font-face` block in `css/styles.css`), a metric-adjusted Be Vietnam Pro ("Matter Fallback") is used. Its tracking is tightened via the `.no-matter` class, which `site.js` removes automatically once real Matter loads.
4. **Switzer** (tiny "STAGE / SPAN / RES / SEO" labels) is not available and falls back to the UI font.
5. The Figma stage frames 15/16/18 still show the **Discover** tab as active and use a chevron CTA icon. These look like stale copies. The build highlights the current stage tab and uses frame 14's arrow icon.

## Tools

```bash
python3 tools/extract_planet.py      # raw/planet-*.png -> assets/img/planet-atlas.png + assets/data/planet.{json,js}
python3 tools/build_assets.py        # raw/ -> assets/ (logos, icons, decor, brackets ...)
node tools/shot.js --full 6.6 13.6   # screenshots at timeline seconds (file://)
python3 tools/cmp.py shot.png src/f14.png   # pixel diff against the Figma frame render
```

`tools/serve-in-page.js` maps `http://astra.test/*` to the project files inside Playwright, so you can test HTTP behaviour (font preloads, CLS) without running a server.
