/*
 * SVG drawings: the animated gland cross-section (before assembly, assembled,
 * under pressure), the groove outline in plan view and the temperature chart. Colours come from CSS classes
 * so both follow the light/dark theme.
 */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const f1 = (v) => (Math.round(v * 10) / 10).toString();

  /** Dimension line with end ticks and a label. */
  function dimLine(g, x1, y1, x2, y2, label, opts = {}) {
    g.appendChild(el('line', { class: 'dim', x1: f1(x1), y1: f1(y1), x2: f1(x2), y2: f1(y2) }));
    const vertical = Math.abs(x1 - x2) < 0.5;
    const t = 4;
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      g.appendChild(el('line', vertical
        ? { class: 'dim', x1: f1(x - t), y1: f1(y), x2: f1(x + t), y2: f1(y) }
        : { class: 'dim', x1: f1(x), y1: f1(y - t), x2: f1(x), y2: f1(y + t) }));
    }
    const tx = vertical ? x1 + (opts.left ? -8 : 8) : (x1 + x2) / 2;
    const ty = vertical ? (y1 + y2) / 2 + 4 : y1 + (opts.above ? -7 : 15);
    g.appendChild(el('text', {
      class: 'dim-text' + (opts.strong ? ' strong' : ''), x: f1(tx), y: f1(ty),
      'text-anchor': vertical ? (opts.left ? 'end' : 'start') : 'middle',
    }, label));
  }

  function hatchDefs(svg, id) {
    const defs = el('defs', {});
    const p = el('pattern', { id, patternUnits: 'userSpaceOnUse', width: 7, height: 7, patternTransform: 'rotate(45)', class: 'hatch' });
    p.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 7 }));
    defs.appendChild(p);
    svg.appendChild(defs);
  }

  function arrow(g, x1, y, x2, label) {
    const d = Math.sign(x2 - x1);
    const a = el('g', { class: 'press-arrow' });
    a.appendChild(el('line', { class: 'press', x1: f1(x1), y1: f1(y), x2: f1(x2 - d * 6), y2: f1(y) }));
    a.appendChild(el('path', { class: 'press-head', d: `M${f1(x2)} ${f1(y)}l${-d * 8} -4.5v9z` }));
    g.appendChild(a);
    if (label) g.appendChild(el('text', { class: 'press-text', x: f1((x1 + x2) / 2), y: f1(y - 8), 'text-anchor': 'middle' }, label));
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const K = 0.5523; // Bézier constant for a quarter circle

  /**
   * Shape of the O-ring section between two surfaces at height h: flat top and bottom,
   * rounded sides (radius rl on the pressure side, rr on the low-pressure side). The width
   * follows from the section area, so the rubber is never compressed in volume, only reshaped.
   */
  function ringShape(area, h, squash, room) {
    const c = 2 - Math.PI / 2;
    let rl = h / 2, rr = h / 2 * (1 - squash);
    let w = (area + c * (rl * rl + rr * rr)) / h;
    if (w > room) {
      const q = (room * h - area) / c; // what the corners may still leave empty
      rl = rr = Math.max(0.04 * h, q > 0 ? Math.sqrt(q / 2) : 0);
      w = room;
    }
    return { w, h, rl, rr };
  }

  /**
   * Gland cross-section at a stage of its life: 0 = before assembly (mating part lifted off),
   * 1 = assembled, 2 = under pressure; fractions are in between, which is what the player animates.
   * p = { G, L (gland depth incl. gap), gap, r, cs, csEff, area (installed section area), undercut,
   *       pressureFrom: 'left'|'right', backups, backupT (thickness of one, mm), pressure (bar),
   *       extrude (rubber can enter the gap), labels: {...}, fmt }
   * Contact pressure and the shape under pressure are schematic; all dimensions are to scale.
   */
  function section(host, p, stage = 2) {
    host.textContent = '';
    if (!(p.G > 0 && p.L > 0 && p.cs > 0)) return;
    const closed = clamp01(stage), press = clamp01(stage - 1);
    const W = 560, x0 = 98;
    const ext = Math.max(p.G * 0.7, p.cs * 0.85);
    const k = (W - 226) / (p.G + 2 * ext); // px per mm, leave room for dimensions
    const F = Math.max(0, p.L - p.gap); // groove depth in the grooved part
    const lift = Math.max(0, p.csEff - p.L) + p.cs * 0.3;
    const mateY = p.L + lift * (1 - closed); // height of the mating surface
    const baseT = Math.max(p.cs * 0.5, p.L * 0.42);
    const topT = lift + p.cs * 0.42;
    const top = 8, yB = top + (topT + p.L) * k; // groove bottom, px
    const H = yB + baseT * k + 46;
    const mirror = p.pressureFrom === 'right';
    const X0 = (x) => x0 + (x + ext) * k; // world x (0 = left groove wall) to px
    const X = (x) => (mirror ? X0(p.G - x) : X0(x)); // same, with the pressure side always at x = 0
    const Y = (y) => yB - y * k; // world y (0 = groove bottom, up = towards the mating part)
    const pt = (x, y) => `${f1(X(x))} ${f1(Y(y))}`;
    const svg = el('svg', { viewBox: `0 0 ${W} ${f1(H)}`, role: 'img', 'aria-label': p.labels.title });
    hatchDefs(svg, 'hatch-s');
    const defs = svg.querySelector('defs');
    const clip = el('clipPath', { id: 'view-s' });
    clip.appendChild(el('rect', { x: f1(X0(-ext)), y: top, width: f1((p.G + 2 * ext) * k), height: f1(yB + baseT * k - top) }));
    defs.appendChild(clip);
    const grad = el('radialGradient', { id: 'rubber-s', cx: 0.36, cy: 0.3, r: 0.8 });
    grad.appendChild(el('stop', { offset: 0, class: 'rubber-hi' }));
    grad.appendChild(el('stop', { offset: 0.75, class: 'rubber-lo' }));
    defs.appendChild(grad);
    const view = el('g', { 'clip-path': 'url(#view-s)' });
    svg.appendChild(view);

    // room for the O-ring between the groove walls or back-up rings
    const u = p.undercut || 0;
    const n = p.backups || 0, T = n ? p.backupT : 0;
    const xl = (n > 1 ? T : 0) - u / 2, xr = p.G - (n ? T : 0) + u / 2;
    const strength = Math.sqrt(clamp01((p.pressure || 0) / 100));
    const h = Math.min(p.csEff, mateY);
    const ring = ringShape(p.area, h, u ? 0 : 0.55 * press * strength, Math.max(0.01, xr - xl));
    const xMid = (xl + xr) / 2 - ring.w / 2;
    const rx = xMid + (xr - ring.w - xMid) * press;

    // fluid on the pressure side
    if (press > 0) {
      const mid = rx + ring.w / 2;
      view.appendChild(el('path', { class: 'fluid', opacity: f1(press * 10) / 10, d: `M${pt(-ext, p.L)}L${pt(mid, p.L)}L${pt(mid, 0)}L${pt(-u, 0)}L${pt(0, F)}L${pt(-ext, F)}Z` }));
    }

    // grooved part with the groove notch (bottom radius r); a dovetail widens towards the bottom
    const r = u ? 0 : Math.min(p.r || 0, p.G / 2, F);
    const gp = `M${pt(-ext, -baseT)}L${pt(-ext, F)}L${pt(0, F)}`
      + (u ? `L${pt(-u, 0)}L${pt(p.G + u, 0)}` : `L${pt(0, r)}Q${pt(0, 0)} ${pt(r, 0)}L${pt(p.G - r, 0)}Q${pt(p.G, 0)} ${pt(p.G, r)}`)
      + `L${pt(p.G, F)}L${pt(p.G + ext, F)}L${pt(p.G + ext, -baseT)}Z`;
    // mating part, moving down while the gland closes
    const mp = `M${pt(-ext, mateY)}L${pt(p.G + ext, mateY)}L${pt(p.G + ext, mateY + topT)}L${pt(-ext, mateY + topT)}Z`;
    for (const d of [gp, mp]) {
      view.appendChild(el('path', { class: 'metal', d }));
      view.appendChild(el('path', { d, fill: 'url(#hatch-s)', stroke: 'none' }));
    }

    // back-up rings: one on the low-pressure side, a second on the pressure side
    for (let i = 0; i < n; i++) {
      const bx = i === 0 ? p.G - T : 0, bh = Math.max(0.1, F * 0.97);
      view.appendChild(el('path', { class: 'backup', d: `M${pt(bx, 0)}L${pt(bx + T, 0)}L${pt(bx + T, bh)}L${pt(bx, bh)}Z` }));
    }

    // contact pressure on the sealing surfaces: from the squeeze, plus the fluid pressure
    const squeezed = Math.max(0, 1 - h / p.csEff);
    if (squeezed > 0.002) {
      const a = rx + ring.rl * 0.62, b = rx + ring.w - ring.rr * 0.62;
      const peak = p.cs * (Math.min(0.24, squeezed * 0.8) + 0.2 * press * strength);
      const lobe = (y, dir) => {
        const m = (b - a) * 0.3;
        return `M${pt(a, y)}C${pt(a + m * 0.35, y + dir * peak)} ${pt(a + m, y + dir * peak)} ${pt((a + b) / 2, y + dir * peak)}`
          + `C${pt(b - m, y + dir * peak)} ${pt(b - m * 0.35, y + dir * peak)} ${pt(b, y)}Z`;
      };
      view.appendChild(el('path', { class: 'contact', d: lobe(mateY, 1) }));
      view.appendChild(el('path', { class: 'contact', d: lobe(0, -1) }));
    }

    // the O-ring
    const { w, rl, rr } = ring;
    const q = (v) => v * (1 - K);
    svg.appendChild(el('path', {
      class: 'oring', style: 'fill:url(#rubber-s)',
      d: `M${pt(rx + rl, 0)}L${pt(rx + w - rr, 0)}C${pt(rx + w - q(rr), 0)} ${pt(rx + w, q(rr))} ${pt(rx + w, rr)}`
        + `L${pt(rx + w, h - rr)}C${pt(rx + w, h - q(rr))} ${pt(rx + w - q(rr), h)} ${pt(rx + w - rr, h)}`
        + `L${pt(rx + rl, h)}C${pt(rx + q(rl), h)} ${pt(rx, h - q(rl))} ${pt(rx, h - rl)}`
        + `L${pt(rx, rl)}C${pt(rx, q(rl))} ${pt(rx + q(rl), 0)} ${pt(rx + rl, 0)}Z`,
    }));
    // rubber pushed into the clearance gap
    if (p.extrude && press > 0 && !n) {
      const len = press * Math.min(ext * 0.45, p.cs * 0.35), t = Math.max(3, p.gap * k) / k;
      const e = p.G + len;
      svg.appendChild(el('path', { class: 'nib', d: `M${pt(p.G - rr * 0.5, p.L)}L${pt(e - t / 2, p.L)}Q${pt(e, p.L)} ${pt(e, p.L - t / 2)}Q${pt(e, p.L - t)} ${pt(e - t / 2, p.L - t)}L${pt(p.G, p.L - t)}L${pt(p.G - 0.02 * p.cs, p.L - t * 2.4)}Z` }));
      svg.appendChild(el('text', { class: 'press-text', x: f1(X(p.G + ext * 0.5)), y: f1(Y(p.L - t) + 16), 'text-anchor': 'middle', opacity: f1(press) }, p.labels.extrusion));
    }
    // free O-ring outline, resting on the groove bottom
    if (closed > 0.05) svg.appendChild(el('circle', { class: 'oring-free', opacity: f1(closed), cx: f1(X(rx + w / 2)), cy: f1(Y(p.cs / 2)), r: f1(p.cs / 2 * k) }));

    // pressure arrows: one from outside the groove, smaller ones pushing on the O-ring
    if (press > 0) {
      const g = el('g', { opacity: f1(press) });
      arrow(g, X(-ext * 0.94), Y(h * 0.5), X(-ext * 0.12 - u), p.labels.pressure);
      const space = (rx - Math.max(0, n > 1 ? T : 0)) * k;
      if (space > 16) for (const f of [0.24, 0.5, 0.76]) arrow(g, X(rx) - (mirror ? -1 : 1) * Math.min(space - 2, 24), Y(h * f), X(rx) - (mirror ? -1 : 1) * 1);
      svg.appendChild(g);
    }

    // dimensions
    const g = el('g', {});
    const xR = X0(p.G + ext) + 14;
    dimLine(g, X0(0), Y(-baseT) + 16, X0(p.G), Y(-baseT) + 16, 'G ' + p.fmt(p.G), { strong: true });
    const dL = el('g', { opacity: f1(closed) });
    dimLine(dL, xR, Y(0), xR, Y(p.L), 'L ' + p.fmt(p.L), { strong: true });
    if (p.gap > 0) dimLine(dL, X0(-ext) - 10, Y(F), X0(-ext) - 10, Y(p.L), p.fmt(p.gap), { left: true });
    g.appendChild(dL);
    if (closed < 0.95) {
      const dC = el('g', { opacity: f1(1 - closed) });
      dimLine(dC, xR, Y(0), xR, Y(h), p.fmt(h), { strong: true });
      g.appendChild(dC);
    }
    svg.appendChild(g);
    // part names
    const name = (x, y, txt, anchor) => svg.appendChild(el('text', { class: 'dim-text', x: f1(x), y: f1(y), 'text-anchor': anchor || 'start' }, txt));
    name(X0(-ext) + 7, Y(-baseT) - 7, p.labels.groovePart);
    name(X0(-ext) + 7, top + 16, p.labels.matingPart);
    if (p.labels.axis) name(X0(p.G + ext) - 7, p.axisAbove ? top + 16 : Y(-baseT) - 7, p.labels.axis, 'end');
    host.appendChild(svg);
  }

  const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);

  /**
   * Animated cross-section: moves between stages and, when an input changes, from the old
   * dimensions to the new ones. Without motion (user preference) it jumps straight there.
   */
  function player(host) {
    const NUM = ['G', 'L', 'gap', 'r', 'cs', 'csEff', 'area', 'undercut', 'backupT', 'pressure'];
    let cur = null, goal = null, stage = 2, raf = 0, timer = 0; // cur = what is drawn now, goal = where it is heading
    const draw = () => section(host, cur, stage);
    function run(from, to, s0, s1, dur) {
      cancelAnimationFrame(raf); clearTimeout(timer);
      goal = to;
      const finish = () => { cancelAnimationFrame(raf); clearTimeout(timer); cur = to; stage = s1; draw(); };
      if (!dur || !from || reducedMotion()) return finish();
      const start = performance.now();
      const step = (now) => {
        const f = Math.min(1, (now - start) / dur);
        if (f >= 1) return finish();
        const e = ease(Math.max(0, f));
        cur = Object.assign({}, to);
        for (const key of NUM) cur[key] = (from[key] || 0) + ((to[key] || 0) - (from[key] || 0)) * e;
        stage = s0 + (s1 - s0) * e;
        draw();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      timer = setTimeout(finish, dur + 250); // animation frames pause in hidden tabs
    }
    return {
      get stage() { return stage; },
      /** Show new parameters; a change of seal type is a cut, a change of numbers a short move. */
      set(params, target) {
        const same = cur && cur.type === params.type && cur.pressureFrom === params.pressureFrom && cur.backups === params.backups;
        const moved = same && NUM.some((key) => Math.abs((cur[key] || 0) - (params[key] || 0)) > 1e-6);
        run(cur, params, stage, target, moved ? 320 : 0);
      },
      go(target, dur) { if (cur) run(cur, goal, stage, target, dur); },
      clear() { cancelAnimationFrame(raf); clearTimeout(timer); cur = null; host.textContent = ''; },
    };
  }

  /**
   * Worst-case compression against temperature.
   * p = { x: [from, to] °C, at: (T) => ({min, nom, max}) fractions, band: [lo, hi] %, use: [tMin, tMax],
   *       rated: [tMin, tMax] of the material, labels, fT, fP (fraction to text) }
   */
  function tempChart(host, p) {
    host.textContent = '';
    const W = 560, H = 270, m = { l: 46, r: 14, t: 16, b: 40 };
    const [xa, xb] = p.x;
    const ends = [p.at(xa), p.at(xb)];
    const yTop = Math.max(35, Math.ceil((100 * Math.max(...ends.map((e) => e.max), p.band[1] / 100) + 3) / 5) * 5);
    const yLow = Math.min(0, Math.floor(100 * Math.min(...ends.map((e) => e.min)) / 5) * 5);
    const X = (T) => m.l + (T - xa) / (xb - xa) * (W - m.l - m.r);
    const Y = (v) => m.t + (yTop - v) / (yTop - yLow) * (H - m.t - m.b);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': p.labels.title });
    hatchDefs(svg, 'hatch-t');
    const add = (tag, attrs, txt, to = svg) => { const e = el(tag, attrs, txt); to.appendChild(e); return e; };
    // guideline band, then the area outside the material's rating
    add('rect', { class: 'zone', x: m.l, y: f1(Y(p.band[1])), width: W - m.l - m.r, height: f1(Y(p.band[0]) - Y(p.band[1])) });
    const step = yTop - yLow > 60 ? 20 : 10;
    for (let v = Math.ceil(yLow / step) * step; v <= yTop; v += step) {
      add('line', { class: v === 0 ? 'baseline' : 'gridline', x1: m.l, x2: W - m.r, y1: f1(Y(v)), y2: f1(Y(v)) });
      add('text', { class: 'tick', x: m.l - 7, y: f1(Y(v) + 4), 'text-anchor': 'end' }, p.fP(v / 100));
    }
    for (const [a, b] of [[xa, Math.max(xa, p.rated[0])], [Math.min(xb, p.rated[1]), xb]]) {
      if (b - a < 0.5) continue;
      const box = { x: f1(X(a)), y: m.t, width: f1(X(b) - X(a)), height: H - m.t - m.b };
      add('rect', Object.assign({ class: 'offlimits' }, box));
      add('rect', Object.assign({ fill: 'url(#hatch-t)', opacity: 0.55 }, box));
      if (X(b) - X(a) > 70) add('text', { class: 'tick', x: f1((X(a) + X(b)) / 2), y: m.t + 14, 'text-anchor': 'middle' }, p.labels.unrated);
    }
    const N = 40, xs = Array.from({ length: N + 1 }, (_, i) => xa + (xb - xa) * i / N);
    const line = (key, list) => list.map((T, i) => `${i ? 'L' : 'M'}${f1(X(T))} ${f1(Y(100 * p.at(T)[key]))}`).join('');
    add('path', { class: 'range-area', d: line('max', xs) + line('min', xs.slice().reverse()).replace('M', 'L') + 'Z' });
    add('path', { class: 'range-edge', d: line('max', xs) });
    add('path', { class: 'range-edge', d: line('min', xs) });
    add('path', { class: 'range-line', d: line('nom', xs) });
    // operating limits
    for (const [T, anchor, dx] of [[p.use[0], 'start', 5], [p.use[1], 'end', -5]]) {
      if (T < xa || T > xb) continue;
      add('line', { class: 'use', x1: f1(X(T)), x2: f1(X(T)), y1: m.t, y2: H - m.b });
      for (const key of ['min', 'max']) add('circle', { class: 'use-dot', cx: f1(X(T)), cy: f1(Y(100 * p.at(T)[key])), r: 4 });
      add('text', { class: 'tick strong', x: f1(X(T) + dx), y: H - m.b - 7, 'text-anchor': anchor }, p.fT(T));
    }
    const tStep = [10, 20, 25, 50, 100].find((v) => (xb - xa) / v <= 7) || 100;
    for (let T = Math.ceil(xa / tStep) * tStep; T <= xb; T += tStep) add('text', { class: 'tick', x: f1(X(T)), y: H - m.b + 17, 'text-anchor': 'middle' }, p.fT(T));
    add('text', { class: 'zone-label', x: W - m.r - 6, y: f1(Y(p.band[1]) + 14), 'text-anchor': 'end' }, p.labels.guideline);
    // crosshair and tooltip
    const cross = add('g', { class: 'cross', visibility: 'hidden' });
    const cl = add('line', { x1: 0, x2: 0, y1: m.t, y2: H - m.b }, undefined, cross);
    const dots = ['max', 'nom', 'min'].map((key) => [key, add('circle', { r: 4 }, undefined, cross)]);
    host.appendChild(svg);
    const tip = document.createElement('div');
    tip.className = 'tooltip'; tip.hidden = true;
    host.appendChild(tip);
    const show = (T) => {
      const v = p.at(T), x = X(T);
      cross.setAttribute('visibility', 'visible');
      cl.setAttribute('x1', x); cl.setAttribute('x2', x);
      for (const [key, c] of dots) { c.setAttribute('cx', x); c.setAttribute('cy', Y(100 * v[key])); }
      tip.textContent = '';
      const head = document.createElement('b'); head.textContent = p.fT(T); tip.appendChild(head);
      for (const key of ['max', 'nom', 'min']) {
        const row = document.createElement('div');
        const a = document.createElement('span'); a.textContent = p.labels[key];
        const b = document.createElement('span'); b.textContent = p.fP(v[key], 1);
        row.append(a, b); tip.appendChild(row);
      }
      tip.hidden = false;
      const box = svg.getBoundingClientRect(), left = x / W * box.width;
      tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, left + (left > box.width / 2 ? -tip.offsetWidth - 12 : 12))) + 'px';
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    svg.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * W;
      if (x < m.l || x > W - m.r) return hide();
      show(Math.round(xa + (x - m.l) / (W - m.l - m.r) * (xb - xa)));
    });
    svg.addEventListener('pointerleave', hide);
  }

  /** Rounded-rectangle path centred on (cx, cy). */
  function rrPath(cx, cy, L, W, R) {
    const r = Math.max(0, Math.min(R, L / 2, W / 2));
    const x = cx - L / 2, y = cy - W / 2;
    return `M${f1(x + r)} ${f1(y)}H${f1(x + L - r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(x + L)} ${f1(y + r)}V${f1(y + W - r)}`
      + `A${f1(r)} ${f1(r)} 0 0 1 ${f1(x + L - r)} ${f1(y + W)}H${f1(x + r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(x)} ${f1(y + W - r)}`
      + `V${f1(y + r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(x + r)} ${f1(y)}Z`;
  }

  /**
   * Plan view of the groove.
   * p = { shape, outer: {L, W, R} | {D}, inner: {...}, ring: {offset from outer wall to centreline (mm), width (mm)},
   *       metalOuter (optional: bore contour for radial), labels, fmt }
   */
  function plan(host, p) {
    host.textContent = '';
    const W = 360, Hmax = 320;
    const o = p.outer, i = p.inner;
    if (!o || !i) return;
    const oL = o.D || o.L, oW = o.D || o.W;
    if (!(oL > 0 && oW > 0)) return;
    const rim = 1.16; // metal drawn around the groove
    const k = Math.min((W - (o.D !== undefined ? 60 : 148)) / (oL * rim), (Hmax - 62) / (oW * rim));
    const H = oW * k * rim + 62;
    const svg = el('svg', { viewBox: `0 0 ${W} ${f1(H)}`, role: 'img', 'aria-label': p.labels.title });
    const cx = W / 2 - (o.D !== undefined ? 0 : 44), cy = 22 + oW * k * rim / 2;
    hatchDefs(svg, 'hatch-p');
    const shape = (s, cls, extra = {}) => {
      if (s.D !== undefined) return el('circle', Object.assign({ class: cls, cx: f1(cx), cy: f1(cy), r: f1(Math.max(0, s.D) / 2 * k) }, extra));
      return el('path', Object.assign({ class: cls, d: rrPath(cx, cy, Math.max(0, s.L) * k, Math.max(0, s.W) * k, Math.max(0, s.R) * k) }, extra));
    };
    const pad = (rim - 1) / 2 * Math.min(oL, oW);
    const body = o.D !== undefined ? { D: o.D + 2 * pad } : { L: o.L + 2 * pad, W: o.W + 2 * pad, R: (o.R || 0) + pad };
    svg.appendChild(shape(body, 'metal'));
    svg.appendChild(shape(body, '', { fill: 'url(#hatch-p)' }));
    // groove area = between outer and inner wall (even-odd fill)
    if (o.D !== undefined) {
      const ro = o.D / 2 * k, ri = Math.max(0, i.D) / 2 * k;
      svg.appendChild(el('path', {
        class: 'groove-fill', 'fill-rule': 'evenodd',
        d: `M${f1(cx - ro)} ${f1(cy)}a${f1(ro)} ${f1(ro)} 0 1 0 ${f1(2 * ro)} 0a${f1(ro)} ${f1(ro)} 0 1 0 ${f1(-2 * ro)} 0Z`
          + `M${f1(cx - ri)} ${f1(cy)}a${f1(ri)} ${f1(ri)} 0 1 0 ${f1(2 * ri)} 0a${f1(ri)} ${f1(ri)} 0 1 0 ${f1(-2 * ri)} 0Z`,
      }));
    } else {
      svg.appendChild(el('path', {
        class: 'groove-fill', 'fill-rule': 'evenodd',
        d: rrPath(cx, cy, o.L * k, o.W * k, o.R * k) + rrPath(cx, cy, Math.max(0, i.L) * k, Math.max(0, i.W) * k, Math.max(0, i.R) * k),
      }));
    }
    svg.appendChild(shape(o, 'wall'));
    svg.appendChild(shape(i, 'wall'));
    // O-ring centreline
    const off = p.ring.offset, rw = Math.max(1.5, p.ring.width * k);
    const c = o.D !== undefined ? { D: o.D - 2 * off } : { L: o.L - 2 * off, W: o.W - 2 * off, R: Math.max(0, o.R - off) };
    svg.appendChild(shape(c, 'oring-line', { 'stroke-width': f1(rw) }));
    if (rw > 5) svg.appendChild(shape(c, 'oring-shine', { 'stroke-width': f1(rw * 0.28) }));
    // direction of the pressure on a face seal: outwards or inwards
    if (p.pressure) {
      const iw = (i.D !== undefined ? i.D : i.L) / 2 * k, ih = (i.D !== undefined ? i.D : i.W) / 2 * k;
      const oh = oW / 2 * k, ow = oL / 2 * k, len = 20;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const inside = p.pressure === 'internal', edge = dx ? (inside ? iw : ow) : (inside ? ih : oh);
        const b = edge + (inside ? -4 : 4), a = b + (inside ? -len : pad * k + 8 - 4);
        if (inside && b < len + 26) continue;
        const px = cx + dx * b, py = cy + dy * b, tx = cx + dx * a, ty = cy + dy * a;
        const ux = Math.sign(px - tx), uy = Math.sign(py - ty);
        const ag = el('g', { class: 'press-arrow' });
        ag.appendChild(el('line', { class: 'press', x1: f1(tx), y1: f1(ty), x2: f1(px - ux * 6), y2: f1(py - uy * 6) }));
        ag.appendChild(el('path', { class: 'press-head', d: `M${f1(px)} ${f1(py)}L${f1(px - ux * 8 - uy * 4.5)} ${f1(py - uy * 8 - ux * 4.5)}L${f1(px - ux * 8 + uy * 4.5)} ${f1(py - uy * 8 + ux * 4.5)}Z` }));
        svg.appendChild(ag);
      }
    }

    // dimensions
    const g = el('g', {});
    const top = cy - oW * k / 2, bottom = cy + oW * k * rim / 2 - 4, left = cx - oL * k / 2, rightX = cx + oL * k / 2;
    if (o.D !== undefined) {
      dimLine(g, left, bottom + 18, rightX, bottom + 18, p.labels.outer + ' Ø ' + p.fmt(o.D), { strong: true });
      if (i.D > 0) dimLine(g, cx - i.D / 2 * k, cy, cx + i.D / 2 * k, cy, 'Ø ' + p.fmt(i.D), { above: true });
    } else {
      dimLine(g, left, bottom + 18, rightX, bottom + 18, p.fmt(o.L), { strong: true });
      const xd = cx + oL * k / 2 + pad * k + 12;
      dimLine(g, xd, top, xd, cy + oW * k / 2, p.fmt(o.W), { strong: true });
      if (o.R > 0) g.appendChild(el('text', { class: 'dim-text', x: f1(cx), y: f1(cy + 4), 'text-anchor': 'middle' }, 'R ' + p.fmt(o.R)));
    }
    svg.appendChild(g);
    host.appendChild(svg);
  }

  /** Schematic of a straight-thread boss port with the O-ring in the conical seat (not to scale). */
  function boss(host, p) {
    host.textContent = '';
    const W = 440, H = 250;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': p.labels.title });
    hatchDefs(svg, 'hatch-b');
    // port body (section, left half shown mirrored on both sides of the axis)
    const port = (sgn) => {
      const cx = W / 2, x = (v) => f1(cx + sgn * v);
      return `M${x(200)} 110H${x(78)}L${x(60)} 136V240H${x(200)}Z`;
    };
    for (const sg of [-1, 1]) {
      svg.appendChild(el('path', { class: 'metal', d: port(sg) }));
      svg.appendChild(el('path', { d: port(sg), fill: 'url(#hatch-b)', stroke: 'none' }));
    }
    // fitting: hex shoulder on top, undercut and threaded stem going down
    const fit = `M${W / 2 - 120} 40H${W / 2 + 120}V100H${W / 2 + 52}V118H${W / 2 + 58}V240H${W / 2 - 58}V118H${W / 2 - 52}V100H${W / 2 - 120}Z`;
    svg.appendChild(el('path', { class: 'metal', d: fit, opacity: 0.85 }));
    // thread hint
    for (let y = 146; y < 236; y += 10) {
      svg.appendChild(el('line', { class: 'dim', x1: W / 2 - 60, y1: y, x2: W / 2 - 56, y2: y + 5 }));
      svg.appendChild(el('line', { class: 'dim', x1: W / 2 + 56, y1: y, x2: W / 2 + 60, y2: y + 5 }));
    }
    // O-rings in the cone between undercut and seat
    for (const sg of [-1, 1]) svg.appendChild(el('ellipse', { class: 'oring', cx: f1(W / 2 + sg * 64), cy: 112, rx: 10, ry: 9 }));
    svg.appendChild(el('line', { class: 'axis', x1: W / 2, y1: 30, x2: W / 2, y2: 246 }));
    const tx = (x, y, txt, a = 'start') => svg.appendChild(el('text', { class: 'dim-text', x, y, 'text-anchor': a }, txt));
    tx(W / 2 - 116, 58, p.labels.fitting);
    tx(W / 2 + 196, 230, p.labels.port, 'end');
    tx(W / 2 + 80, 132, p.labels.cone);
    tx(W / 2 - 80, 132, p.labels.oring, 'end');
    tx(W / 2 + 64, 196, p.thread);
    host.appendChild(svg);
  }

  root.Drawing = { section, player, plan, boss, tempChart, reducedMotion };
})(typeof window !== 'undefined' ? window : globalThis);
