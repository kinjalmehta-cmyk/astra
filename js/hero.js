/* =====================================================================
   Astra hero animation — DISCOVER → EXPLOIT → VALIDATE → FIX → reset → loop
   Spec: HERO_ANIMATION.md (see CLAUDE.md). Design: Figma frames 14/15/16/18.

   Everything visible is a pure function of render(t, real):
     t    — timeline seconds 0…T (the four-stage story)
     real — continuous clock; only the planet-surface flow and the orbit's
            binary stream use it, so they never restart at a loop/stage change.
   All geometry is in Figma frame-14 coordinates (1920 × 2068 frame; the hero
   scene box starts at y = 81).
   URL ?t=12.3 freezes the timeline at that second (QA / screenshots).
   ===================================================================== */
(function () {
  'use strict';

  const hero = document.querySelector('.hero');
  const scene = document.getElementById('scene');
  if (!hero || !scene) return;

  /* ---------------- Timeline ---------------- */
  const SPEED = 1.2;                                   // timeline runs 20% faster than real time
  const ST = { exploit: 6.7, validate: 13.7, fix: 19.9, reset: 27.4 };
  const T = ST.reset + 2.2;                            // 29.6 s timeline ≈ 24.7 s real
  const SCAN0 = 1.6, SCAN1 = 5.3;                      // Discover scan window
  const SIGNAL_V = 210;                                // travelling squares, px / timeline s
  const SHOT_DUR = 0.42;
  const CARD_BACK = 28.0;                              // card returns to Discover during reset

  /* ---------------- Geometry (Figma) ---------------- */
  const OX = 140, OY = 81;                             // canvas origin in frame coords
  const CW = 1640, CHh = 1016;                         // canvas size (design px)
  const APEX = [311, 500.5];
  // Vectors 61338:19178…19188 ordered by name (…445 → …455) = L1…L11
  const LINES = [
    [410, 724], [546, 713], [691, 665.5], [704.5, 582.5], [934, 556.5], [1085.5, 479.5],
    [965.5, 404], [906, 685.5], [1136.5, 425], [1364, 374.5], [1357, 442.5],
  ].map((e, i) => {
    const dx = e[0] - APEX[0], dy = e[1] - APEX[1];
    return { i, end: e, len: Math.hypot(dx, dy), ang: Math.atan2(dy, dx), sq: null };
  });
  // Target squares (groups 2147204249…56), 16×16 top-left
  const SQUARES = {
    A: { pos: [409, 723], line: 0, chip: 'auth', valid: true },
    B: { pos: [545, 713], line: 1, chip: 'search', valid: true },
    C: { pos: [682, 666], line: 2, chip: null, valid: true },
    D: { pos: [898, 686], line: 7, chip: 'orders', valid: false },
    E: { pos: [934, 552], line: 4, chip: 'could2', valid: false },
    F: { pos: [1085, 472], line: 5, chip: 'uploads', valid: false },
    G: { pos: [1356, 440], line: 10, chip: 'could1', valid: false },
    H: { pos: [1364, 367], line: 9, chip: 'exports', valid: true },
  };
  Object.entries(SQUARES).forEach(([k, s]) => { s.key = k; LINES[s.line].sq = s; });
  const CHIPS = {
    auth: { text: '/auth/login', pos: [368, 743] },
    search: { text: '/Search', pos: [545, 735] },
    orders: { text: '/V2/Orders', pos: [845, 713] },
    uploads: { text: 's3://backups/uploads', pos: [1086, 493] },
    could1: { text: '/Could', pos: [1381, 440] },
    could2: { text: '/Could', pos: [1160, 530] },
    exports: { text: '/Exports', pos: [1393, 357] },
  };

  // Exploit: one shot at a time
  const SHOT_ORDER = [1, 3, 2, 4, 6, 5, 7, 8, 10, 9, 11];
  const GAPS = 0.5;
  LINES.forEach((l) => { l.shot = ST.exploit + 0.35 + SHOT_ORDER.indexOf(l.i + 1) * GAPS; l.hit = l.shot + SHOT_DUR; });
  // Validate: a pulse runs to each square
  const VAL_ORDER = ['A', 'C', 'B', 'F', 'E', 'D', 'H', 'G'];
  const VAL_DUR = 0.45;
  VAL_ORDER.forEach((k, j) => { const s = SQUARES[k]; s.val = ST.validate + 0.3 + j * 0.68; s.valHit = s.val + VAL_DUR; });
  // Fix: invalid indicators clear, then valid targets are rebuilt in blue
  const CLEAR0 = ST.fix + 0.2, CLEAR1 = ST.fix + 1.0;
  const FIX_ORDER = ['A', 'B', 'C', 'H'];
  const FIX_PULSE = 0.45, FIX_BUILD = 0.75;
  FIX_ORDER.forEach((k, j) => { const s = SQUARES[k]; s.fix = ST.fix + 1.3 + j * 1.45; s.fixHit = s.fix + FIX_PULSE; s.fixDone = s.fixHit + FIX_BUILD; });
  const RESET_FADE = [ST.reset, ST.reset + 0.7];

  // Colours (Figma)
  const C = {
    orange: [249, 123, 69], green: [113, 255, 139], blue: [88, 135, 255], red: [255, 74, 74],
    sqX: ['#c5460f', '#ff9b71'], sqV: ['#4fc50f', '#71ff8b'], sqF: ['#0f4cc5', '#71a0ff'],
    beamA: 'rgba(82,127,244,0.4)', beamB: 'rgba(48,74,142,0)', bg: '#0a0b16',
  };

  /* ---------------- Card data (Figma frames 14/15/16/18) ---------------- */
  const CARD = [
    { title: 'Discover', rows: [['Domains', 4], ['Subdomains', 23], ['APIs', 48], ['Endpoints', 308]], foot: 'Threat model ready : 14 attack paths' },
    { title: 'Exploit', rows: [['Attack paths tried', 14], ['Exploitable', 3], ['Chained', 3], ['Blocked', 11]], foot: 'Running safe exploits' },
    { title: 'Validate', rows: [['Finding', 3], ['Verified by experts', 2], ['False positives removed', 1], ['Critical', 1]], foot: 'Human review in progress...' },
    { title: 'Fix', rows: [['Fix guides', 2], ['Fixes deployed', 2], ['Re-tests passes', 1], ['Open attack paths', 13]], foot: 'Re-testing fixes...' },
  ];
  const STAGE_START = [0, ST.exploit, ST.validate, ST.fix];
  const REVEAL = [0.27, 0.5, 0.74, 0.98].map((f) => SCAN0 + f * (SCAN1 - SCAN0));
  const FOOT_AT = SCAN1 + 0.25;

  /* ---------------- Math helpers ---------------- */
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, f) => a + (b - a) * f;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const easeOut = (f) => 1 - (1 - f) * (1 - f) * (1 - f);
  const easeInOut = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
  const mix = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  /** visibility envelope: fade in over [a,a+fi], out over [b-fo,b] */
  const env = (t, a, b, fi, fo) => Math.min(prog(t, a, a + fi), 1 - prog(t, b - fo, b));

  /* ---------------- DOM writes: cached ---------------- */
  function S(el, prop, value) {
    const c = el.__s || (el.__s = {});
    if (c[prop] === value) return;
    c[prop] = value;
    if (prop[0] === '-') el.style.setProperty(prop, value); else el.style[prop] = value;
  }
  const fmt = (n) => String(Math.round(n));

  /* ---------------- Canvases ---------------- */
  const cvPlanet = document.getElementById('cv-planet');
  const cvFx = document.getElementById('cv-fx');
  const cvTop = document.getElementById('cv-top');
  const gP = cvPlanet.getContext('2d');
  const gF = cvFx.getContext('2d');
  const gT = cvTop.getContext('2d');
  let scale = 0, dpr = 1;
  let DXc = 9.18, DYc = 10.802;   // glyph cell pitch (from planet data)

  /* ---------------- Planet glyph field ---------------- */
  const PL = { x: 312, y: 270 };
  let planet = null, atlas = null, atlasLit = null;
  const LANE_AXIS = -20 * Math.PI / 180, LANE_W = 10.2;

  function buildPlanet(data, img) {
    const { cells, DX, DY, X0, Y0, CW: cw, CH: ch, S: s, cls } = data;
    const ca = Math.cos(LANE_AXIS), sa = Math.sin(LANE_AXIS);
    const out = cells.map(([c, r, g, lit]) => {
      const x = PL.x + X0 + c * DX, y = PL.y + Y0 + r * DY;
      const cx = x + DX / 2 - PL.x, cy = y + DY / 2 - PL.y;
      return {
        x, y, g, lit, cls: cls[g],
        u: cx * ca + cy * sa, lane: Math.floor((-cx * sa + cy * ca) / LANE_W),
        th: Math.atan2(y + DY / 2 - APEX[1], x + DX / 2 - APEX[0]),
        loop: null, idx: 0,
      };
    });
    // lanes ⟂ long axis; each lane+size class is a closed loop of symbols
    const loops = new Map();
    out.forEach((c) => {
      const k = c.lane * 2 + c.cls;
      if (!loops.has(k)) loops.set(k, []);
      loops.get(k).push(c);
    });
    loops.forEach((arr, k) => {
      arr.sort((a, b) => a.u - b.u);
      const loop = { syms: arr.map((c) => c.g), speed: 3 + 4 * hash(k * 0.37 + 1.3), phase: hash(k + 7.1) * arr.length };
      arr.forEach((c, i) => { c.loop = loop; c.idx = i; });
    });
    // scan pulses: a deterministic sample of cells along the sweep
    const pulses = out.filter((c, i) => c.lit && hash(i * 1.7) < 0.035);
    planet = { cells: out, sw: cw / s, sh: ch / s, cw, ch, pulses };
    DXc = DX; DYc = DY; glyphDirty = true;
    atlas = img;
    // tinted copy for the bright scan pass
    atlasLit = document.createElement('canvas');
    atlasLit.width = img.width; atlasLit.height = img.height;
    const g = atlasLit.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#c9d8ff';
    g.fillRect(0, 0, img.width, img.height);
    // canvas sources are slow to sample from; hand the 2D context a decoded bitmap
    if (window.createImageBitmap) createImageBitmap(atlasLit).then((bm) => { atlasLit = bm; }, () => {});
  }

  /* ---------------- Chips ---------------- */
  const chipLayer = document.getElementById('chips');
  Object.entries(CHIPS).forEach(([k, c]) => {
    const x = document.createElement('div');
    x.className = 'chip';
    x.innerHTML = `<i class="chip__tint chip__tint--x"></i><span>${c.text}</span>`;
    const v = document.createElement('div');
    v.className = 'chip chip--ok';
    v.innerHTML = `<i class="chip__tint chip__tint--v"></i><i class="chip__tint chip__tint--f"></i><img src="assets/icons/chip-check.svg" alt=""><span>${c.text}</span>`;
    [x, v].forEach((el) => { el.style.left = c.pos[0] + 'px'; el.style.top = (c.pos[1] - OY) + 'px'; chipLayer.appendChild(el); });
    c.elX = x; c.elV = v; c.tintF = v.querySelector('.chip__tint--f');
  });

  /* ---------------- Card + tabs ---------------- */
  const cardBody = document.getElementById('card-body');
  cardBody.innerHTML = CARD.map((d, si) => `
    <div class="card__stage" data-stage="${si}">
      <h2 class="card__title"><span>${d.title}</span></h2>
      <hr class="card__rule">
      <ul class="card__rows">${d.rows.map(([l, n]) => `<li><span><img src="assets/icons/card-chevron.svg" alt="" width="16" height="16">${l}</span><b>${n}</b></li>`).join('')}</ul>
      <hr class="card__rule">
      <p class="card__foot"><img src="assets/icons/spinner.svg" alt="" width="20" height="20"><span>${d.foot}</span></p>
    </div>`).join('');
  const stageEls = [...cardBody.querySelectorAll('.card__stage')].map((el) => ({
    el, rows: [...el.querySelectorAll('.card__rows li')], nums: [...el.querySelectorAll('.card__rows b')],
    foot: el.querySelector('.card__foot'), spin: el.querySelector('.card__foot img'),
  }));
  const tabs = [...document.querySelectorAll('.stage')];
  tabs.forEach((b) => { const on = document.createElement('i'); on.className = 'stage__on'; b.prepend(on); });

  const agent = document.getElementById('agent');
  const agentGlowB = agent.querySelector('.agent__glow--blue');
  const agentGlowO = agent.querySelector('.agent__glow--orange');
  const agentLabel = document.getElementById('agent-label');
  const agentDot = document.getElementById('agent-dot');

  /* ---------------- Derived per-target state ---------------- */
  // returns {color:[r,g,b], alpha} for a line at time t
  function lineState(l, t) {
    const p = prog(t, l.shot, l.hit);
    if (p <= 0) return null;
    let col = C.orange, a = 1;
    const s = l.sq;
    if (s && s.valid) {
      col = mix(C.orange, C.green, prog(t, s.valHit, s.valHit + 0.4));
      if (s.fix) col = mix(col, C.blue, prog(t, s.fixDone - 0.15, s.fixDone + 0.2));
    } else {
      if (s) col = mix(col, [255, 92, 60], 0.35 * prog(t, s.valHit, s.valHit + 0.3)); // stays orange-red
      a = 1 - prog(t, CLEAR0, CLEAR1);
    }
    a *= 1 - prog(t, RESET_FADE[0], RESET_FADE[1]);
    return a > 0 ? { col, a, p } : null;
  }
  function squareState(s, t) {
    const l = LINES[s.line];
    if (t < l.hit) return null;
    const k = easeOut(prog(t, l.hit, l.hit + 0.25));
    let fill = C.sqX.map(hexRgb), a = 1;
    if (s.valid) {
      const g = prog(t, s.valHit, s.valHit + 0.4);
      fill = fill.map((c, i) => mix(c, hexRgb(C.sqV[i]), g));
      const b = s.fixDone ? prog(t, s.fixDone - 0.15, s.fixDone + 0.2) : 0;
      fill = fill.map((c, i) => mix(c, hexRgb(C.sqF[i]), b));
    } else a = 1 - prog(t, CLEAR0, CLEAR1);
    a *= 1 - prog(t, RESET_FADE[0], RESET_FADE[1]);
    return a > 0 ? { fill, a, scale: lerp(1.35, 1, k) } : null;
  }

  /* ---------------- Drawing: planet canvas ---------------- */
  // The flowing glyph surface lives on its own persistent canvas (#cv-glyphs, under
  // #cv-planet). Each frame only the cells whose symbol or dissolve state changed are
  // repainted (~a quarter of them) instead of ~4k drawImage calls. #cv-planet is a
  // transparent overlay; where it blends (beam, target squares) it copies the glyph
  // backdrop from this layer first so the blend modes see the same pixels.
  const glyphCv = document.getElementById('cv-glyphs');
  const gG = glyphCv.getContext('2d', { alpha: false });
  let glyphDirty = true;
  function updateGlyphLayer(real) {
    const { cells, sw, sh, cw, ch } = planet;
    const g = gG;
    if (glyphDirty) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = C.bg;
      g.fillRect(0, 0, glyphCv.width, glyphCv.height);
      g.setTransform(scale * dpr, 0, 0, scale * dpr, -OX * scale * dpr, -OY * scale * dpr);
    }
    g.fillStyle = C.bg;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i], L = c.loop, n = L.syms.length;
      const base = c.lit ? 0.6 : 0.2;              // Figma: 20% layer + 50% lit layer
      let cur = c.g, prev = -1, d = 1;
      if (n > 1) {
        const o = real * L.speed + L.phase, step = Math.floor(o);
        cur = L.syms[((c.idx - step) % n + n) % n];
        d = clamp((o - step) / 0.28);
        if (d < 1) prev = L.syms[((c.idx - step + 1) % n + n) % n];
      }
      // state key: symbol pair + dissolve quantised to 1/32
      const key = prev < 0 ? cur : (cur * 64 + prev) * 64 + 1 + Math.round(d * 32);
      if (!glyphDirty && key === c.key) continue;
      c.key = key;
      // clear this cell (inset 0.5px: glyph ink never crosses into a neighbour's box)
      g.globalAlpha = 1;
      g.fillRect(c.x + 0.5, c.y + 0.5, DXc, DYc);
      if (prev >= 0) {
        drawGlyph(g, atlas, prev, c.x, c.y, base * (1 - d), sw, sh, cw, ch);
        drawGlyph(g, atlas, cur, c.x, c.y, base * d, sw, sh, cw, ch);
      } else drawGlyph(g, atlas, cur, c.x, c.y, base, sw, sh, cw, ch);
    }
    g.globalAlpha = 1;
    glyphDirty = false;
  }

  function drawPlanet(t, real) {
    const g = gP;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, cvPlanet.width, cvPlanet.height);
    if (!planet) return;
    updateGlyphLayer(real);
    const k = scale * dpr;
    g.setTransform(k, 0, 0, k, -OX * k, -OY * k);
    const { cells, sw, sh, cw, ch } = planet;
    const sc = scanState(t);

    // beam backdrop for the hard-light pass below
    if (sc.on > 0) {
      // A straight copy of the bounding box of the beam polygon (design 311,363 →
      // 1457,743): outside the cone it reproduces the layer beneath pixel for pixel,
      // so no clip path is needed.
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const bx = Math.max(0, Math.floor((311 - OX) * k)), by = Math.max(0, Math.floor((363 - OY) * k));
      const bw = Math.min(glyphCv.width - bx, Math.ceil(1147 * k) + 2), bh = Math.min(glyphCv.height - by, Math.ceil(380 * k) + 2);
      if (bw > 0 && bh > 0) g.drawImage(glyphCv, bx, by, bw, bh, bx, by, bw, bh);
      g.restore();
    }

    // Discover: bright glyph pass following the scan front
    if (sc.on > 0 && t < SCAN1 + 1.2) {
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        const I = litAt(c.th, t, sc) * sc.on;
        if (I < 0.02) continue;
        const L = c.loop, n = L.syms.length;
        const sym = n < 2 ? c.g : L.syms[((c.idx - Math.floor(real * L.speed + L.phase)) % n + n) % n];
        drawGlyph(g, atlasLit, sym, c.x, c.y, I * (c.lit ? 0.85 : 0.55), sw, sh, cw, ch);
      }
    }

    // Beam (vector 17540 + 23025 hard-light), clipped to the sweeping cone
    drawBeam(g, t, sc);

    // Target squares (two overlay fills + 1px border)
    for (const id in SQUARES) {
      const s = SQUARES[id], st = squareState(s, t);
      if (!st) continue;
      const cx = s.pos[0] + 8, cy = s.pos[1] + 8, h = 8 * st.scale;
      g.save();
      // glyph backdrop under the square (beneath anything already drawn there)
      const x0 = Math.floor((cx - h - OX) * k) - 1, y0 = Math.floor((cy - h - OY) * k) - 1;
      const wd = Math.ceil(2 * h * k) + 3;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(glyphCv, x0, y0, wd, wd, x0, y0, wd, wd);
      g.setTransform(k, 0, 0, k, -OX * k, -OY * k);
      g.globalAlpha = st.a;
      g.globalCompositeOperation = 'overlay';
      g.fillStyle = rgba(st.fill[0], 1);
      g.fillRect(cx - h, cy - h, 2 * h, 2 * h);
      g.fillRect(cx - h, cy - h, 2 * h, 2 * h);
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = rgba(st.fill[1], 1);
      g.lineWidth = 1;
      g.strokeRect(cx - h + 0.5, cy - h + 0.5, 2 * h - 1, 2 * h - 1);
      g.restore();
    }
  }
  function drawGlyph(g, img, gi, x, y, a, sw, sh, cw, ch) {
    if (a <= 0.004) return;
    g.globalAlpha = a;
    g.drawImage(img, gi * cw, 0, cw, ch, x, y, sw, sh);
  }

  /* ---------------- Discover scan ---------------- */
  const TH0 = 1.1, TH1 = -0.14, HW = 0.075;          // sweep angles (rad, from APEX)
  const BEAM_LO = -0.1189, BEAM_HI = 1.151;            // full Figma beam edges
  function scanState(t) {
    const s = easeInOut(prog(t, SCAN0, SCAN1));
    const mid = lerp(TH0, TH1, s);
    const open = easeInOut(prog(t, SCAN1, SCAN1 + 0.6));
    const on = env(t, SCAN0 - 0.15, ST.exploit + 0.5, 0.25, 0.5);
    return { s, mid, open, on, lo: lerp(mid - HW, BEAM_LO - 0.02, open), hi: lerp(mid + HW, BEAM_HI + 0.02, open) };
  }
  function litAt(th, t, sc) {
    if (t < SCAN0 || sc.s <= 0) return 0;
    const cone = clamp(1 - Math.abs(th - sc.mid) / (HW * 1.3));
    // time since the front passed this angle
    const sPass = (TH0 - th) / (TH0 - TH1);
    let trail = 0;
    if (sc.s >= sPass && sPass >= 0) {
      const dt = (sc.s - sPass) * (SCAN1 - SCAN0);
      trail = Math.exp(-dt / 0.55) * 0.8;
    }
    return Math.max(cone * (1 - sc.open), trail) * (1 - prog(t, SCAN1 + 0.2, SCAN1 + 1.1));
  }
  const BEAM_PTS = [[419, 742.5], [311, 500.5], [1457, 363.5], [940.5, 697.5]];
  function beamClip(g, sc) {
    g.beginPath();
    g.moveTo(APEX[0], APEX[1]);
    g.arc(APEX[0], APEX[1], 1600, sc.lo, sc.hi);
    g.closePath();
    g.clip();
  }
  function drawBeam(g, t, sc) {
    if (sc.on <= 0) return;
    g.save();
    beamClip(g, sc);
    const grad = g.createLinearGradient(511, 298.5, 666, 743);   // Figma gradient handles
    grad.addColorStop(0, C.beamA); grad.addColorStop(1, C.beamB);
    g.fillStyle = grad;
    g.beginPath();
    BEAM_PTS.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.globalAlpha = sc.on;
    g.fill();
    g.globalCompositeOperation = 'hard-light';
    g.fill();
    // scan band: brighter edge on the leading side of the cone
    if (sc.open < 1 && t >= SCAN0) {
      g.globalCompositeOperation = 'lighter';
      const a = 0.35 * (1 - sc.open) * sc.on;
      const ex = APEX[0] + Math.cos(sc.mid) * 1300, ey = APEX[1] + Math.sin(sc.mid) * 1300;
      const lg = g.createLinearGradient(APEX[0], APEX[1], ex, ey);
      lg.addColorStop(0, `rgba(140,170,255,${a})`); lg.addColorStop(1, 'rgba(140,170,255,0)');
      g.strokeStyle = lg; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(APEX[0], APEX[1]); g.lineTo(ex, ey); g.stroke();
    }
    g.restore();
  }

  /* ---------------- Drawing: FX (low) ---------------- */
  const ORBIT = { cx: 975, cy: 612, rx: 742, ry: 176, rot: -0.385 };
  const orbitPt = (a) => {
    const x = ORBIT.rx * Math.cos(a), y = ORBIT.ry * Math.sin(a);
    const c = Math.cos(ORBIT.rot), s = Math.sin(ORBIT.rot);
    return [ORBIT.cx + x * c - y * s, ORBIT.cy + x * s + y * c];
  };
  // arc-length table so dots/digits are evenly spaced along the ellipse
  const ORB_N = 720, ORB_LEN = [], ORB_A = [];
  (function () {
    let acc = 0, prev = orbitPt(0);
    for (let i = 0; i <= ORB_N; i++) {
      const a = (i / ORB_N) * Math.PI * 2, p = orbitPt(a);
      acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p;
      ORB_LEN.push(acc); ORB_A.push(a);
    }
  })();
  const ORB_TOTAL = ORB_LEN[ORB_N];
  function angleAtLen(d) {
    d = ((d % ORB_TOTAL) + ORB_TOTAL) % ORB_TOTAL;
    let lo = 0, hi = ORB_N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ORB_LEN[m] < d) lo = m; else hi = m; }
    const f = (d - ORB_LEN[lo]) / (ORB_LEN[hi] - ORB_LEN[lo] || 1);
    return lerp(ORB_A[lo], ORB_A[hi], f);
  }

  function drawFx(t, real) {
    const g = gF;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cvFx.width, cvFx.height);
    g.setTransform(scale * dpr, 0, 0, scale * dpr, -OX * scale * dpr, -OY * scale * dpr);

    // ---- Discover: orbit ring with bright head + binary stream ----
    const oa = env(t, SCAN0 - 0.1, ST.exploit - 0.1, 0.5, 0.8);
    if (oa > 0) {
      const s = easeInOut(prog(t, SCAN0, SCAN1 + 0.4));
      const headLen = ORB_TOTAL * (0.62 + s * 1.0);     // head travels once around during the scan
      // dotted ring
      g.fillStyle = `rgba(126,162,255,${0.32 * oa})`;
      for (let d = 0; d < ORB_TOTAL; d += 6) {
        const p = orbitPt(angleAtLen(d));
        g.fillRect(p[0] - 0.6, p[1] - 0.6, 1.2, 1.2);
      }
      // binary digits flowing continuously along the orbit (real clock)
      g.font = '9px "Geist Pixel Square", ui-monospace, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const STEP = 15, flow = real * 38;
      const n = Math.floor(ORB_TOTAL / STEP);
      for (let j = 0; j < n; j++) {
        const d = j * STEP + (flow % STEP);
        const p = orbitPt(angleAtLen(d + Math.floor(flow / STEP) * 0));
        const behind = ((headLen - d) % ORB_TOTAL + ORB_TOTAL) % ORB_TOTAL;  // distance behind the head
        const near = Math.exp(-behind / 420);
        const a = oa * (0.16 + 0.7 * near);
        if (a < 0.03) continue;
        const bit = hash(j * 3.1 + Math.floor(real * 2.2 + hash(j) * 7)) > 0.5 ? '1' : '0';
        g.fillStyle = near > 0.4 ? `rgba(214,226,255,${a})` : `rgba(126,162,255,${a})`;
        g.fillText(bit, p[0], p[1] - 7);
      }
      // bright head + tail
      for (let k = 0; k < 40; k++) {
        const p = orbitPt(angleAtLen(headLen - k * 5));
        const a = oa * (1 - k / 40);
        g.fillStyle = `rgba(180,204,255,${a * 0.85})`;
        const r = 2.2 * (1 - k / 48);
        g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
      }
      const hp = orbitPt(angleAtLen(headLen));
      glow(g, hp[0], hp[1], 14, [160, 190, 255], 0.7 * oa);
    }

    // ---- Discover: scan pulses where the front passes ----
    if (planet && t > SCAN0 && t < SCAN1 + 1) {
      const sc = scanState(t);
      for (const c of planet.pulses) {
        const sPass = (TH0 - c.th) / (TH0 - TH1);
        if (sPass < 0 || sPass > 1) continue;
        const tp = SCAN0 + invEaseInOut(sPass) * (SCAN1 - SCAN0);
        const f = prog(t, tp, tp + 0.7);
        if (f <= 0 || f >= 1) continue;
        g.strokeStyle = `rgba(120,160,255,${(1 - f) * 0.8 * sc.on})`;
        g.lineWidth = 1;
        const r = 2 + f * 10;
        g.strokeRect(c.x + 4.6 - r, c.y + 5.4 - r, 2 * r, 2 * r);
      }
    }

    // ---- Exploit → Fix: dashed vectors + travelling signal squares ----
    g.lineWidth = 1;
    for (const l of LINES) {
      const st = lineState(l, t);
      if (!st) continue;
      const [ex, ey] = l.end;
      const px = lerp(APEX[0], ex, easeOut(st.p)), py = lerp(APEX[1], ey, easeOut(st.p));
      g.setLineDash([7.97, 7.97]);
      g.lineDashOffset = 4.3;
      g.strokeStyle = rgba(st.col, st.a);
      g.beginPath(); g.moveTo(APEX[0], APEX[1]); g.lineTo(px, py); g.stroke();
      g.setLineDash([]);
      if (st.p >= 1) drawSignal(g, l, t, st);
    }
  }
  function invEaseInOut(y) { // inverse of easeInOut (bisection; small)
    let lo = 0, hi = 1;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (easeInOut(m) < y) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function drawSignal(g, l, t, st) {
    const born = l.hit;
    const d = ((t - born) * SIGNAL_V + l.i * 0.37 * l.len) % l.len;
    const FADE = 14;
    const a = st.a * Math.min(clamp(d / FADE), clamp((l.len - d) / FADE)) * prog(t, born, born + 0.3);
    if (a <= 0.01) return;
    const x = APEX[0] + Math.cos(l.ang) * d, y = APEX[1] + Math.sin(l.ang) * d;
    glow(g, x, y, 9, st.col, 0.55 * a);
    g.save();
    g.translate(x, y); g.rotate(l.ang);
    g.fillStyle = rgba(st.col, a);
    g.fillRect(-2.5, -2.5, 5, 5);
    g.restore();
  }
  function glow(g, x, y, r, col, a) {
    if (a <= 0.01) return;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, rgba(col, a)); rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  /* ---------------- Drawing: FX (top) ---------------- */
  function drawTop(t) {
    const g = gT;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cvTop.width, cvTop.height);
    g.setTransform(scale * dpr, 0, 0, scale * dpr, -OX * scale * dpr, -OY * scale * dpr);
    const ac = [271, 494];   // agent centre

    // activation rings (Discover, blue) + exploit ring (orange)
    ring(g, ac, t, 1.05, 0.9, [110, 150, 255]);
    ring(g, ac, t, 1.35, 0.9, [110, 150, 255]);
    ring(g, ac, t, ST.exploit + 0.05, 0.8, C.orange);
    ring(g, ac, t, ST.validate + 0.05, 0.8, C.green);
    ring(g, ac, t, ST.fix + 0.05, 0.8, C.blue);

    for (const l of LINES) {
      // exploit pulse head while the vector draws
      if (t >= l.shot && t < l.hit + 0.05) {
        const p = easeOut(prog(t, l.shot, l.hit));
        const x = lerp(APEX[0], l.end[0], p), y = lerp(APEX[1], l.end[1], p);
        glow(g, x, y, 12, C.orange, 0.9);
        g.fillStyle = '#ffd9c7'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      // impact: square burst, or a small spark on a blocked vector
      const fi = prog(t, l.hit, l.hit + 0.55);
      if (fi > 0 && fi < 1) {
        const [ex, ey] = l.end;
        if (l.sq) {
          const cx = l.sq.pos[0] + 8, cy = l.sq.pos[1] + 8, r = 8 + easeOut(fi) * 22;
          g.strokeStyle = rgba([255, 155, 113], (1 - fi) * 0.9); g.lineWidth = 1;
          g.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
          glow(g, cx, cy, 26, C.orange, (1 - fi) * 0.6);
        } else {
          for (let k = 0; k < 6; k++) {
            const a = l.ang + Math.PI + (k - 2.5) * 0.5, r = 2 + easeOut(fi) * 10;
            g.fillStyle = rgba([255, 190, 160], (1 - fi));
            g.fillRect(ex + Math.cos(a) * r - 1, ey + Math.sin(a) * r - 1, 2, 2);
          }
          glow(g, ex, ey, 10, C.orange, (1 - fi) * 0.6);
        }
      }
    }

    for (const k in SQUARES) {
      const s = SQUARES[k], l = LINES[s.line];
      const cx = s.pos[0] + 8, cy = s.pos[1] + 8;
      // validate pulse
      if (t >= s.val && t < s.valHit + 0.6) {
        const p = easeInOut(prog(t, s.val, s.valHit));
        const col = s.valid ? C.green : [255, 230, 200];
        if (p < 1) {
          const x = lerp(APEX[0], l.end[0], p), y = lerp(APEX[1], l.end[1], p);
          glow(g, x, y, 12, col, 0.9);
          g.fillStyle = '#fff'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
        const f = prog(t, s.valHit, s.valHit + 0.6);
        if (f > 0 && f < 1) {
          if (s.valid) {
            glow(g, cx, cy, 34, C.green, (1 - f) * 0.75);
            const r = 8 + easeOut(f) * 20;
            g.strokeStyle = rgba(C.green, 1 - f); g.lineWidth = 1; g.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
          } else {
            glow(g, cx, cy, 30, C.red, Math.sin(f * Math.PI) * 0.85);
          }
        }
      }
      // fix: blue pulse → 49 particles assemble on a 7×7 grid of 4px cells
      if (s.fix && t >= s.fix && t < s.fixDone + 0.5) {
        const p = easeInOut(prog(t, s.fix, s.fixHit));
        if (p < 1) {
          const x = lerp(APEX[0], l.end[0], p), y = lerp(APEX[1], l.end[1], p);
          glow(g, x, y, 12, C.blue, 0.95);
          g.fillStyle = '#fff'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
        const f = prog(t, s.fixHit, s.fixDone);
        if (f > 0 && f < 1) {
          for (let q = 0; q < 49; q++) {
            const gx = (q % 7) - 3, gy = Math.floor(q / 7) - 3;
            const h1 = hash(q + s.pos[0]), h2 = hash(q * 2.3 + s.pos[1]);
            const ang = h1 * Math.PI * 2, rad = 24 + h2 * 34;
            const delay = h2 * 0.35, fq = easeOut(clamp((f - delay) / 0.5));
            const tx = cx + gx * 4 - 2, ty = cy + gy * 4 - 2;
            const sx = cx + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
            const x = lerp(sx, tx, fq), y = lerp(sy, ty, fq);
            const shrink = prog(f, 0.82, 1);                 // grid collapses into the square
            const fx = lerp(x, cx + gx * 2.2 - 1, shrink), fy = lerp(y, cy + gy * 2.2 - 1, shrink);
            g.fillStyle = rgba(fq > 0.95 ? [170, 196, 255] : C.blue, clamp(fq * 1.4) * (1 - shrink * 0.8));
            g.fillRect(fx, fy, 3, 3);
          }
          glow(g, cx, cy, 30, C.blue, Math.sin(f * Math.PI) * 0.5);
        }
        const fd = prog(t, s.fixDone, s.fixDone + 0.5);
        if (fd > 0 && fd < 1) {
          const r = 8 + easeOut(fd) * 18;
          g.strokeStyle = rgba([113, 160, 255], 1 - fd); g.lineWidth = 1; g.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
        }
      }
    }
  }
  function ring(g, c, t, t0, dur, col) {
    const f = prog(t, t0, t0 + dur);
    if (f <= 0 || f >= 1) return;
    const r = 44 + easeOut(f) * 46;
    g.strokeStyle = rgba(col, (1 - f) * 0.7);
    g.lineWidth = 1;
    g.strokeRect(c[0] - r, c[1] - r, 2 * r, 2 * r);
  }

  /* ---------------- DOM: agent, chips, card, tabs ---------------- */
  function cardStage(t) {
    if (t >= CARD_BACK) return 0;
    if (t >= ST.fix) return 3;
    if (t >= ST.validate) return 2;
    if (t >= ST.exploit) return 1;
    return 0;
  }
  function renderDom(t) {
    // agent
    // entrance: driven by the page-load intro on the first pass, by the story afterwards
    const enter = agentIntro !== null ? agentIntro : easeOut(prog(t, 0.25, 1.25));
    const ai = enter * (1 - prog(t, ST.reset + 1.0, ST.reset + 1.8));
    const breathe = 1 + 0.012 * Math.sin(t * 2.4);
    S(agent, 'opacity', ai.toFixed(3));
    S(agent, 'transform', `scale(${(lerp(0.86, 1, enter) * breathe).toFixed(4)})`);
    S(agentLabel, 'opacity', ai.toFixed(3));
    S(agentDot, 'opacity', ai.toFixed(3));
    const orange = env(t, ST.exploit, ST.validate, 0.4, 0.5);
    S(agentGlowB, 'opacity', (ai * (0.45 + 0.25 * Math.sin(t * 2.4 + 1)) * (1 - orange)).toFixed(3));
    S(agentGlowO, 'opacity', (ai * 0.6 * orange).toFixed(3));

    // chips
    for (const k in CHIPS) {
      const c = CHIPS[k];
      const s = Object.values(SQUARES).find((q) => q.chip === k);
      const l = LINES[s.line];
      const tin = l.hit + 0.12;
      const vin = easeOut(prog(t, tin, tin + 0.3));
      const reset = 1 - prog(t, RESET_FADE[0], RESET_FADE[1]);
      let ax = vin * reset, av = 0;
      if (s.valid) {
        const sw = prog(t, s.valHit + 0.05, s.valHit + 0.4);
        av = ax * sw; ax *= 1 - sw;
        const fx = s.fixDone ? prog(t, s.fixDone - 0.15, s.fixDone + 0.2) : 0;
        S(c.tintF, 'opacity', fx.toFixed(3));
      } else ax *= 1 - prog(t, CLEAR0, CLEAR1);
      const dy = (1 - vin) * 5;
      S(c.elX, 'opacity', ax.toFixed(3));
      S(c.elX, 'transform', `translateY(${dy.toFixed(2)}px)`);
      S(c.elV, 'opacity', av.toFixed(3));
    }

    // card: cross-fade between stage blocks
    const cs = cardStage(t);
    const bounds = [...STAGE_START, CARD_BACK];
    stageEls.forEach((st, si) => {
      let a = 0;
      if (si === cs) {
        const start = si === 0 && t >= CARD_BACK ? CARD_BACK : STAGE_START[si];
        a = si === 0 && t < ST.exploit ? 1 : easeOut(prog(t, start, start + 0.35));
      }
      S(st.el, 'opacity', a.toFixed(3));
      S(st.el, 'visibility', a > 0 ? 'visible' : 'hidden');
      if (a <= 0) return;
      // rows + numbers
      st.rows.forEach((row, ri) => {
        let ra = 1, num = CARD[si].rows[ri][1];
        if (si === 0) {
          if (t >= CARD_BACK) ra = 0;
          else {
            ra = easeOut(prog(t, REVEAL[ri], REVEAL[ri] + 0.35));
            num *= easeOut(prog(t, REVEAL[ri], REVEAL[ri] + 0.7));
          }
        } else if (si === 1 && ri === 0) {
          // attack paths tried counts up with the shots
          const shots = LINES.filter((l) => t >= l.hit).length;
          num = Math.round((shots / LINES.length) * num);
        } else {
          num *= easeOut(prog(t, bounds[si] + 0.15, bounds[si] + 0.95));
        }
        S(row, 'opacity', ra.toFixed(3));
        S(row, 'transform', `translateY(${((1 - ra) * 4).toFixed(2)}px)`);
        const txt = fmt(num);
        if (st.nums[ri].textContent !== txt) st.nums[ri].textContent = txt;
      });
      const fa = si === 0 ? (t >= CARD_BACK ? 0 : easeOut(prog(t, FOOT_AT, FOOT_AT + 0.35))) : 1;
      S(st.foot, 'opacity', fa.toFixed(3));
      S(st.spin, 'transform', `rotate(${((t * 300) % 360).toFixed(1)}deg)`);
    });

    // tabs: highlight current stage
    tabs.forEach((b, i) => {
      const on = i === cs;
      if (b.__on !== on) {
        b.__on = on;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      }
    });
  }

  /* ---------------- render(t, real) ---------------- */
  function render(t, real) {
    drawPlanet(t, real);
    drawFx(t, real);
    drawTop(t);
    renderDom(t);
  }

  /* ---------------- Sizing ---------------- */
  const stageWrap = hero.querySelector('.hero__stage');
  const mqDesk = window.matchMedia('(min-width: 1200px)');
  function resize() {
    let s;
    if (mqDesk.matches) {
      s = Math.min(hero.clientWidth, 1920) / 1920;
      hero.style.setProperty('--k', s.toFixed(5));
    } else {
      const cropW = parseFloat(getComputedStyle(stageWrap).getPropertyValue('--crop-w')) || 1400;
      s = stageWrap.clientWidth / cropW;
      stageWrap.style.setProperty('--m', s.toFixed(5));
    }
    const nd = Math.min(window.devicePixelRatio || 1, 2);
    if (s === scale && nd === dpr && cvPlanet.width) return;
    scale = s; dpr = nd;
    [glyphCv, cvPlanet, cvFx, cvTop].forEach((c) => {
      c.width = Math.round(CW * scale * dpr);
      c.height = Math.round(CHh * scale * dpr);
    });
    gG.fillStyle = C.bg;                     // background until the glyph data arrives
    gG.fillRect(0, 0, glyphCv.width, glyphCv.height);
    glyphDirty = true;
    draw();
  }
  new ResizeObserver(resize).observe(hero);
  mqDesk.addEventListener('change', resize);

  /* ---------------- Clock ---------------- */
  const params = new URLSearchParams(location.search);
  const frozen = params.has('t') ? clamp(parseFloat(params.get('t')) || 0, 0, T) : null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STAGE_END = [6.6, 13.6, 19.8, 27.3];
  let tl = 0, real = 0, last = null, running = false, visible = true, raf = 0, staticT = STAGE_END[0];

  // Opening sequence (see "Hero opening sequence" in styles.css). site.js types the
  // headline, then signals 'astra:intro'; from there the CSS brings in the CTAs, card
  // and tabs while this reveals the agent. The story is held until that is done and
  // then resumes just before the agent's activation rings, so Discover follows at once.
  const AGENT_IN = [0.6, 1.2];                         // s after the intro signal
  const INTRO_LEN = 1.45;                              // tabs are fully in by then
  const STORY_FROM = 1.0;                              // timeline s: agent in, just before its activation rings
  let agentIntro = null, introStart = 0, introEnd = 0;
  const introOn = frozen === null && !reduced.matches;
  if (!introOn) document.documentElement.classList.add('intro-skip');
  else {
    agentIntro = 0;
    tl = STORY_FROM;
    introEnd = Infinity;                               // hold until the headline is typed
    const begin = (at) => {
      if (introEnd !== Infinity) return;               // a tab click already took over
      introStart = at; introEnd = at + INTRO_LEN * 1000;
    };
    if (typeof window.__astraIntroAt === 'number') begin(window.__astraIntroAt);
    else window.addEventListener('astra:intro', () => begin(window.__astraIntroAt || performance.now()), { once: true });
  }
  function endIntro() { agentIntro = null; introEnd = 0; }

  function draw() {
    if (frozen !== null) render(frozen, frozen / SPEED);
    else if (reduced.matches) render(staticT, 0);
    else render(tl, real);
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    if (last !== null) {
      const dt = Math.min((now - last) / 1000, 0.1);
      real += dt;
      if (introEnd && now < introEnd) {
        agentIntro = introEnd === Infinity ? 0 : easeOut(prog((now - introStart) / 1000, AGENT_IN[0], AGENT_IN[1]));
      } else {
        if (introEnd) { agentIntro = 1; introEnd = 0; }   // intro done: keep the agent, start Discover
        const prev = tl;
        tl = (tl + dt * SPEED) % T;
        if (tl < prev) agentIntro = null;             // looped: the story owns the agent again
      }
    }
    last = now;
    render(tl, real);
    raf = requestAnimationFrame(frame);
  }
  function setRunning() {
    const want = visible && !document.hidden && frozen === null && !reduced.matches;
    if (want === running) return;
    running = want;
    last = null;
    if (running && !raf) raf = requestAnimationFrame(frame);
    if (!running && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; setRunning(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', setRunning);
  reduced.addEventListener('change', () => { setRunning(); draw(); });

  // Stage tabs: jump the story to that stage
  tabs.forEach((b, i) => b.addEventListener('click', () => {
    if (reduced.matches || frozen !== null) { staticT = STAGE_END[i]; draw(); return; }
    endIntro();
    tl = i === 0 ? 0 : STAGE_START[i];
    render(tl, real);
  }));
  // Arrow-key navigation within the tablist
  document.querySelector('.stages').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const n = e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowLeft' ? (i + 3) % 4 : -1;
    if (n >= 0) { e.preventDefault(); tabs[n].focus(); tabs[n].click(); }
  });

  /* ---------------- Load planet data ---------------- */
  const img = new Image();
  img.decoding = 'async';
  const dataP = window.ASTRA_PLANET ? Promise.resolve(window.ASTRA_PLANET)
    : fetch('assets/data/planet.json').then((r) => r.json());
  const imgP = new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'assets/img/planet-atlas.png'; });
  Promise.all([dataP, imgP, document.fonts ? document.fonts.ready : null])
    .then(([data]) => { buildPlanet(data, img); draw(); })
    .catch((err) => console.warn('[hero] planet assets failed to load', err));

  resize();
  draw();
  setRunning();

  // Exposed for QA tooling only
  window.__astraHero = { render: (t, r = 0) => render(t, r), T, ST };
})();
