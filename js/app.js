/*
 * UI controller: form binding, state, rendering of results, libraries,
 * the example gallery, the Learn section, the unit converter, sharing and the
 * dialogs.
 * State values are internal units (mm, bar, °C).
 */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const t = (text, params) => I18N.t(text, params);
  const U = Units;

  const DEFAULTS = {
    type: 'piston', motion: 'static', pdir: 'internal', shape: 'circle',
    source: 'auto', medium: 'liquid', backups: 0,
    series: 'ISO3601', size: '25.8 × 3.55', ring: null,
    material: 'NBR', hardness: 70,
    A: 32, B1: 0, C: 0, B: 0, A1: 0, D: 0,
    Lc: 80, Wc: 50, Rc: 15, depth: 0, E: 0,
    Do: 0, Lo: 120, Wo: 80, Ro: 20, h: 0, gap: 0,
    Dm: 0, Lm: 150, Wm: 100, Rm: 25, angle: 24, F: 0,
    G: 0, r: 0,
    tolD: 0.025, tolH: 0.03, tolG: 0.05, ecc: false,
    pressure: 50, tMin: -20, tMax: 80, swell: 0,
  };
  let state = JSON.parse(JSON.stringify(DEFAULTS));
  let lastRes = null;
  let lastRing = null; // O-ring in use before switching to a boss port, restored when leaving it
  let kept = null; // the visitor's own design while a demo from the Learn section is shown
  let guideSrc = null; // groove library source chosen in its card (null = follow the design)

  const sizeByCode = (series, code) => Data.SIZES.find((s) => s.series === series && s.code === code);
  const round3 = (v) => Math.round(v * 1000) / 1000;
  const roundTo = (v, step) => Math.round(v / step) * step;

  // ---------- Formatting ----------
  const fL = (v) => U.format('length', v);
  const fP = (v) => U.format('pressure', v, { digits: U.system === 'IMP' ? 0 : 1 });
  const fT = (v) => U.format('temp', v, { digits: 0 });
  const fPct = (v, d = 1) => (isFinite(v) ? I18N.pct(U.fmtNumber(100 * v, d)) : '—');
  Calc.setFormatters({ length: fL, pressure: fP, temp: fT });

  /** Localise plain numeric parameters ("12.3") produced by the calculation. */
  function localParams(p) {
    const out = {};
    for (const k in p) {
      const v = p[k];
      if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) {
        const d = (v.split('.')[1] || '').length;
        out[k] = Number(v).toLocaleString(I18N.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
      } else out[k] = v;
    }
    return out;
  }

  // ---------- O-ring selection ----------
  function seriesSizes(series) { return Data.SIZES.filter((s) => s.series === series); }

  function sizeLabel(s) {
    const unit = U.label('length');
    if (U.system === 'IMP' && s.inch) return `${s.code} · ${s.inch.id.toFixed(3)} × ${s.inch.cs.toFixed(3)} in`;
    const id = U.fmtNumber(U.toDisplay('length', s.id), U.system === 'IMP' ? 3 : 2);
    const cs = U.fmtNumber(U.toDisplay('length', s.cs), U.system === 'IMP' ? 3 : 2);
    return s.series === 'ISO3601' ? `${id} × ${cs} ${unit}` : `${s.code} · ${id} × ${cs} ${unit}`;
  }

  function fillCsFilter() {
    const sel = $('#cs-filter');
    const keep = sel.value;
    sel.textContent = '';
    sel.appendChild(new Option(t('All cross-sections'), ''));
    if (state.series === 'custom') return;
    const css = [...new Set(seriesSizes(state.series).map((s) => s.cs))].sort((a, b) => a - b);
    for (const cs of css) {
      const s = seriesSizes(state.series).find((z) => z.cs === cs);
      const label = U.system === 'IMP' && s.inch ? `${s.inch.cs.toFixed(3)} in` : `${U.fmtNumber(U.toDisplay('length', cs), 3)} ${U.label('length')}`;
      sel.appendChild(new Option(label, String(cs)));
    }
    sel.value = css.map(String).includes(keep) ? keep : '';
  }

  function fillSizes() {
    const sel = $('#size');
    sel.textContent = '';
    if (state.series === 'custom') return;
    const csF = parseFloat($('#cs-filter').value);
    let list = seriesSizes(state.series);
    if (isFinite(csF)) list = list.filter((s) => s.cs === csF);
    const cur = sizeByCode(state.series, state.size);
    if (cur && !list.includes(cur)) list = [cur].concat(list);
    for (const s of list) sel.appendChild(new Option(sizeLabel(s), s.code));
    sel.value = state.size;
  }

  function selectSize(series, code, keepGroove) {
    const s = sizeByCode(series, code);
    if (!s) return;
    const prevCs = state.ring && state.ring.cs;
    state.series = series;
    state.size = code;
    state.ring = { id: s.id, idTol: s.idTol, cs: s.cs, csTol: s.csTol };
    // a new ring: re-seat the hardware if it no longer fits, and follow a new cross-section with the groove
    if (prevCs !== undefined && !keepGroove) fitHardwareToRing(Math.abs(prevCs - s.cs) > 1e-9);
  }

  /** Code of the size in a series closest to the current ring (cross-section first). */
  function nearestCode(series) {
    const r = state.ring;
    const score = (z) => Math.abs(z.cs - r.cs) + Math.abs(z.id - r.id) * 0.1;
    return seriesSizes(series).reduce((a, b) => (score(b) < score(a) ? b : a)).code;
  }

  // ---------- Hardware seeding ----------
  /**
   * After a change of seal type or outline: if the current hardware is far off
   * for the selected O-ring, size the primary dimension from the ring (scaling
   * rectangles, keeping their proportions) and apply the recommended groove.
   */
  function fitHardwareToRing(forceGroove) {
    if (state.type === 'boss') { Object.assign(state, Calc.recommend(state)); return; }
    ensureHardware(forceGroove === true);
    const res = Calc.calc(state);
    const L0 = Data.LIMITS;
    const far = !res.valid || res.fill.max >= 1 || res.squeeze.min <= 0
      || res.stretch.max > (Calc.isAxial(state) ? L0.stretchFaceMax : L0.stretchMax) / 100
      || res.circ.max > L0.circCompressionMax / 100 || res.loose > 0.005
      || (state.type === 'piston' && res.stretch.min < 0);
    if (!far) return;
    const r = state.ring;
    const L = Calc.guideline(r.cs, Calc.kindOf(state), { source: state.source, backups: state.backups, medium: state.medium, csTol: r.csTol }).Lmid;
    const scaleTo = (keys, perim, minR) => {
      // scale the rounded rectangle until its (offset) perimeter matches the target;
      // the corner radius is kept at the recommended minimum, then length and width are trimmed
      const run = (ks) => {
        for (let i = 0; i < 40; i++) {
          const p = perim();
          if (!(p > 0)) break;
          const f = Math.max(0.5, Math.min(2, targetP / p));
          for (const k of ks) state[k] = state[k] * f;
          if (Math.abs(f - 1) < 1e-7) break;
        }
      };
      run(keys);
      const rk = keys[2];
      if (state[rk] < minR) {
        state[rk] = Math.ceil(minR * 2) / 2;
        state[keys[0]] = Math.max(state[keys[0]], 2 * state[rk] + 1);
        state[keys[1]] = Math.max(state[keys[1]], 2 * state[rk] + 1);
        run(keys.slice(0, 2));
      }
      for (const k of keys) state[k] = roundTo(state[k], 0.05);
    };
    const minR = Data.LIMITS.cornerRadiusFactor * r.cs;
    let targetP;
    if (state.shape === 'circle') {
      if (state.type === 'piston') state.A = roundTo(r.id * 1.02 + 2 * L, 0.05);
      if (state.type === 'rod') state.B = roundTo((r.id + r.idTol) * 1.01, 0.05);
      if (state.type === 'face') state.Do = 0;
      if (state.type === 'dovetail') state.Dm = 0;
    } else if (state.type === 'dovetail') {
      targetP = Math.PI * (r.id + r.cs);
      scaleTo(['Lm', 'Wm', 'Rm'], () => Calc.rrPerimeter(state.Lm, state.Wm, state.Rm), minR);
    } else if (state.type === 'face') {
      targetP = Math.PI * (r.id + 2 * r.cs);
      const G = Calc.guideline(r.cs, 'face', { source: state.source, medium: state.medium, csTol: r.csTol }).Gmid;
      if (state.pdir === 'external') {
        targetP = Math.PI * r.id * 1.01;
        scaleTo(['Lo', 'Wo', 'Ro'], () => Calc.rrPerimeter(state.Lo - 2 * G, state.Wo - 2 * G, Math.max(0, state.Ro - G)), minR + G / 2);
      } else {
        targetP = Math.PI * (r.id + 2 * r.cs);
        scaleTo(['Lo', 'Wo', 'Ro'], () => Calc.rrPerimeter(state.Lo, state.Wo, state.Ro), minR + G / 2);
      }
    } else if (state.type === 'piston') {
      targetP = Math.PI * r.id * 1.02;
      scaleTo(['Lc', 'Wc', 'Rc'], () => Calc.rrPerimeter(state.Lc - 2 * L, state.Wc - 2 * L, Math.max(0, state.Rc - L)), minR + L / 2);
    } else {
      targetP = Math.PI * (r.id + r.idTol) * 1.01;
      scaleTo(['Lc', 'Wc', 'Rc'], () => Calc.rrPerimeter(state.Lc, state.Wc, state.Rc), Math.max(0, minR - L / 2));
    }
    ensureHardware(true);
  }

  /** Make sure the primary dimension for the active seal type exists, then size the groove if empty. */
  function ensureHardware(force) {
    const r = state.ring;
    const od = r.id + 2 * r.cs;
    if (state.type === 'piston' && state.shape === 'circle' && !(state.A > 0)) state.A = roundTo(od + 0.5, 0.5);
    if (state.type === 'rod' && state.shape === 'circle' && !(state.B > 0)) state.B = roundTo(r.id * 1.02, 0.1);
    if (state.type === 'face' && state.shape === 'circle' && !(state.Do > 0)) state.Do = round3(od);
    if (state.type === 'dovetail' && state.shape === 'circle' && !(state.Dm > 0)) state.Dm = round3(r.id + r.cs);
    if (state.type === 'boss') { if (force || !(state.F > 0)) Object.assign(state, Calc.recommend(state)); return; }
    const needs = force
      || !(state.G > 0)
      || (state.type === 'piston' && state.shape === 'circle' && !(state.B1 > 0 && state.C > 0))
      || (state.type === 'rod' && state.shape === 'circle' && !(state.A1 > 0 && state.D > 0))
      || (!Calc.isAxial(state) && state.shape === 'rect' && !(state.depth > 0))
      || (Calc.isAxial(state) && !(state.h > 0))
      || (state.type === 'dovetail' && !(state.angle > 0));
    if (needs) Object.assign(state, Calc.recommend(state));
  }

  // ---------- Form binding ----------
  function readInput(el) {
    const q = el.dataset.q;
    if (el.type === 'checkbox') return el.checked;
    if (q === 'int') return parseInt(el.value, 10);
    if (el.tagName === 'SELECT' && !q) return el.value;
    const v = parseFloat(el.value);
    if (!isFinite(v)) return NaN;
    if (q === 'num') return v;
    return U.fromDisplay(q, v);
  }

  function writeInputs() {
    for (const el of $$('[data-key]')) {
      const v = state[el.dataset.key];
      if (el.type === 'checkbox') { el.checked = !!v; continue; }
      if (el.tagName === 'SELECT') { el.value = String(v); continue; }
      if (document.activeElement === el) continue;
      el.value = fmtInput(el.dataset.q, v);
    }
    const custom = state.series === 'custom';
    for (const el of $$('[data-ring]')) {
      el.disabled = !custom;
      if (document.activeElement !== el) el.value = fmtInput('length', state.ring[el.dataset.ring]);
    }
    $('#series').value = state.series;
  }

  function fmtInput(q, v) {
    if (v === undefined || v === null || !isFinite(v)) return '';
    if (q === 'int' || q === 'num') return String(v);
    const d = U.toDisplay(q, v);
    const digits = q === 'length' ? U.lengthDigits() : q === 'temp' ? 1 : 2;
    return String(Number(d.toFixed(digits)));
  }

  function bindForm() {
    $('#form').addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.key) {
        const v = readInput(el);
        if (el.dataset.q && el.type !== 'checkbox' && el.tagName !== 'SELECT' && !isFinite(v)) { el.classList.add('bad'); return; }
        el.classList.remove('bad');
        state[el.dataset.key] = v;
        schedule();
      } else if (el.dataset.ring) {
        const v = readInput(el);
        if (!isFinite(v)) { el.classList.add('bad'); return; }
        el.classList.remove('bad');
        state.ring[el.dataset.ring] = v;
        schedule();
      }
    });
    $('#form').addEventListener('change', (e) => {
      const el = e.target;
      if (el.id === 'series') {
        const v = el.value;
        if (v === 'custom') { state.series = 'custom'; state.size = ''; }
        else {
          // boss sizes belong to the boss port type and the other way round
          if (v === 'BOSS' && state.type !== 'boss') state.type = 'boss';
          else if (v !== 'BOSS' && state.type === 'boss') state.type = 'piston';
          selectSize(v, nearestCode(v));
          if (v === 'BOSS' || state.type === 'piston') fitHardwareToRing(true);
        }
        fillCsFilter(); fillSizes(); render();
      } else if (el.id === 'cs-filter') {
        const cs = parseFloat(el.value);
        if (isFinite(cs) && cs !== state.ring.cs) {
          // jump to the size of that cross-section closest to the current ID
          const list = seriesSizes(state.series).filter((z) => z.cs === cs);
          const best = list.reduce((a, b) => (Math.abs(b.id - state.ring.id) < Math.abs(a.id - state.ring.id) ? b : a));
          selectSize(state.series, best.code);
        }
        fillSizes();
        render();
      } else if (el.id === 'size') {
        selectSize(state.series, el.value);
        render();
      } else if (el.tagName === 'SELECT' && el.dataset.key) {
        state[el.dataset.key] = readInput(el);
        render();
      } else if (el.type === 'checkbox' && el.dataset.key) {
        state[el.dataset.key] = el.checked;
        render();
      } else if (el.dataset.key || el.dataset.ring) {
        writeInputs();
      }
    });

    const seg = (id, key, after) => {
      $(id).addEventListener('click', (e) => {
        const b = e.target.closest('button[role="radio"]');
        if (!b) return;
        state[key] = b.dataset[key];
        if (after) after();
        render();
      });
    };
    $('#type-picker').addEventListener('click', (e) => {
      const b = e.target.closest('button[role="radio"]');
      if (!b) return;
      const prev = state.type;
      state.type = b.dataset.type;
      // boss seals use their own -9xx sizes; leaving them returns to a similar AS568 size
      if (state.type === 'boss' && state.series !== 'BOSS') {
        if (state.series !== 'custom') lastRing = { series: state.series, size: state.size };
        selectSize('BOSS', '-906', true);
      } else if (state.type !== 'boss' && (prev === 'boss' || state.series === 'BOSS')) {
        if (lastRing) selectSize(lastRing.series, lastRing.size, true);
        else selectSize('AS568', nearestCode('AS568'), true);
      }
      if (state.type === 'dovetail' || state.type === 'boss') state.motion = 'static';
      fitHardwareToRing(true); // each seal type keeps its own dimensions; size its groove for the current ring and motion
      fillCsFilter(); fillSizes();
      render();
    });
    // static and dynamic glands differ in depth: re-apply the guideline
    seg('#motion', 'motion', () => { fitHardwareToRing(true); toast(t('Groove set to the guideline values')); });
    seg('#pdir', 'pdir', () => fitHardwareToRing(true));
    seg('#shape', 'shape', () => fitHardwareToRing(true));

    $('#apply-rec').addEventListener('click', () => {
      ensureHardware(true);
      render();
      toast(t('Groove set to the guideline values'));
    });
    $('#suggest').addEventListener('click', () => {
      const series = state.series === 'custom' || state.series === 'BOSS' ? 'AS568' : state.series;
      const pref = parseFloat($('#cs-filter').value);
      const best = Calc.suggest(state, seriesSizes(series), isFinite(pref) ? pref : null);
      if (!best) { toast(t('No suitable standard O-ring found')); return; }
      selectSize(series, best.size.code, true);
      Object.assign(state, best.patch);
      fillCsFilter(); fillSizes();
      render();
      toast(t('Selected {size}', { size: sizeLabel(best.size) }));
    });
  }

  // ---------- Rendering ----------
  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    // animation frames pause in hidden tabs; the timer keeps results current there too
    const run = () => { if (!pending) return; pending = false; render(); };
    requestAnimationFrame(run);
    setTimeout(run, 80);
  }

  function setSeg(id, attr, value) {
    for (const b of $$(id + ' button[role="radio"]')) b.setAttribute('aria-checked', String(b.dataset[attr] === value));
  }

  function visibility() {
    const radial = state.type === 'piston' || state.type === 'rod';
    if (state.type === 'boss') state.shape = 'circle';
    const tokens = new Set([
      radial ? 'radial' : state.type,
      Calc.isAxial(state) ? 'axial' : '',
      state.series !== 'custom' ? 'standard' : 'custom',
      `${state.type}-${state.shape}`,
      radial && state.shape === 'rect' ? 'radial-rect' : '',
    ]);
    for (const el of $$('[data-show]')) {
      const show = el.dataset.show.split(/\s+/).some((k) => tokens.has(k));
      el.hidden = !show;
    }
    $('#contour-label').textContent = t(state.type === 'rod' ? 'Rod length' : 'Bore length');
    $('#contour-label-w').textContent = t(state.type === 'rod' ? 'Rod width' : 'Bore width');
    $('#g-label').textContent = t(state.type === 'dovetail' ? 'Width at the opening' : 'Groove width');
    $('#apply-rec').textContent = t(state.type === 'boss' ? 'Apply standard fitting dimensions' : 'Apply recommended groove');
  }

  function render() {
    setSeg('#type-picker', 'type', state.type);
    setSeg('#motion', 'motion', state.motion);
    setSeg('#pdir', 'pdir', state.pdir);
    setSeg('#shape', 'shape', state.shape);
    setSeg('#units', 'units', U.system);
    if (state.type !== 'piston' && state.type !== 'rod') state.motion = 'static';
    visibility();
    writeInputs();
    for (const el of $$('label .u[data-unit]')) el.textContent = '(' + U.label(el.dataset.unit) + ')';

    const res = Calc.calc(state);
    lastRes = res;
    renderHero(res);
    renderIssues(res);
    renderDrawings(res);
    renderTemp(res);
    renderMetrics(res);
    renderRec(res);
    renderGuideLib(res);
    renderHints(res);
    if ($('#lib-sizes').open) renderSizeLib();
    if ($('#lib-mat').open) renderMatLib();
  }

  function renderHero(res) {
    const hv = $('#hero-value'), sub = $('#hero-sub'), side = $('#hero-side'), chip = $('#status-chip');
    if (!res.valid || res.kind === 'boss') for (const el of [side, $('#hero-gauge')]) { el.textContent = ''; delete el.dataset.gauges; }
    $('#hero-label').textContent = t(res.kind === 'boss' ? 'Installed stretch (nominal)' : 'Compression (nominal)');
    if (!res.valid) {
      hv.textContent = '—'; hv.className = 'hero-value'; sub.textContent = '';
      chip.className = 'status-chip error'; chip.textContent = t('Check inputs');
      return;
    }
    chip.className = 'status-chip ' + res.status;
    chip.textContent = t(res.status === 'ok' ? 'OK' : res.status === 'warn' ? 'Check' : 'Problem');
    hv.className = 'hero-value ' + res.status;
    if (res.kind === 'boss') {
      hv.textContent = fPct(res.stretch.nom);
      sub.textContent = t('Worst case {min} … {max} · on the fitting undercut', { min: fPct(res.stretch.min), max: fPct(res.stretch.max) });
      const b = res.boss;
      const dl = document.createElement('dl');
      dl.className = 'hero-facts';
      side.appendChild(dl);
      for (const [k, v] of [[t('Tube OD'), b.tube + ' in'], [t('Thread'), b.thread], [t('Cone angle'), b.port.Z + '°']]) {
        const d = document.createElement('div');
        const dt = document.createElement('dt'); dt.textContent = k;
        const dd = document.createElement('dd'); dd.textContent = v;
        d.append(dt, dd); dl.appendChild(d);
      }
      return;
    }
    const sq = res.squeeze;
    hv.textContent = fPct(sq.nom);
    hv.className = 'hero-value ' + res.status;
    sub.textContent = t('Worst case {min} … {max} · guideline {lo}–{hi} %', {
      min: fPct(sq.min), max: fPct(sq.max), lo: Data.LIMITS.squeeze[res.kind][0], hi: Data.LIMITS.squeeze[res.kind][1],
    });
    const gauges = gaugeData(res);
    renderGauges($('#hero-gauge'), gauges.slice(0, 1));
    renderGauges(side, gauges.slice(1));
  }

  /** Gauges of the hero card: guideline zone, worst-case range and nominal value on one scale. */
  function gaugeData(res) {
    const L = Data.LIMITS, axial = Calc.isAxial(state);
    const band = L.squeeze[res.kind];
    const list = [
      { id: 'squeeze', label: t('Compression'), text: fPct(res.squeeze.nom), scale: [0, res.kind === 'dynamic' ? 30 : 40], zone: band, at: [res.squeeze.min, res.squeeze.nom, res.squeeze.max].map((v) => 100 * v) },
      { id: 'fill', label: t('Gland fill'), text: fPct(res.fill.nom, 0), scale: [40, 110], zone: [L.fillMin, L.fill.max], at: [res.fill.min, res.fill.nom, res.fill.max].map((v) => 100 * v) },
    ];
    // stretch counts as positive, circumferential compression (or a loose ring) as negative
    const g = res.geom;
    const signed = (f) => 100 * (f.s - f.c - (f.loose || 0));
    const fit = [signed(g.fitLo), signed(g.fitNom), signed(g.fitHi)].sort((a, b) => a - b);
    const nom = signed(g.fitNom);
    if (axial) list.push({ id: 'fit', label: t('Seat fit'), text: faceFit(res), scale: [-6, 6], zone: [-L.circCompressionMax, L.stretchFaceMax], at: [fit[0], nom, fit[2]] });
    else list.push({ id: 'fit', label: t(state.type === 'rod' && nom < 0 ? 'Circumferential compression' : 'ID stretch'), text: fPct(Math.abs(nom) / 100), scale: [-4, 8], zone: [state.type === 'rod' ? -L.circCompressionMax : 0, L.stretchMax], at: [fit[0], nom, fit[2]] });
    if (!axial && res.Emax) {
      const m = 50 * res.Emax; // radial limit in 1/100 mm
      list.push({ id: 'gap', label: t('Radial clearance'), text: fL(res.gapR), scale: [0, 2 * m], zone: [0, m], at: [100 * res.gapR, 100 * res.gapR, 100 * res.gapRMax], unit: (v) => U.fmtNumber(U.toDisplay('length', v / 100), U.system === 'IMP' ? 4 : 3) });
    }
    return list;
  }

  function renderGauges(box, list) {
    // keep the elements between renders, so changes move instead of jumping
    const ids = list.map((g) => g.id).join();
    if (box.dataset.gauges !== ids) {
      box.textContent = '';
      box.dataset.gauges = ids;
      for (const g of list) {
        const d = document.createElement('div');
        d.className = 'gauge';
        d.innerHTML = '<div class="g-head"><span class="g-label"></span><b class="g-text"></b></div><div class="g-track"><i class="g-zone"></i><i class="g-range"></i><i class="g-nom"></i></div><div class="g-ticks"><span></span><span></span></div>';
        box.appendChild(d);
      }
    }
    list.forEach((g, i) => {
      const d = box.children[i], q = (c) => d.querySelector(c);
      const pos = (v) => Math.max(0, Math.min(100, 100 * (v - g.scale[0]) / (g.scale[1] - g.scale[0])));
      const span = (el, a, b) => { el.style.left = pos(a) + '%'; el.style.width = Math.max(0, pos(b) - pos(a)) + '%'; };
      q('.g-label').textContent = g.label;
      q('.g-text').textContent = g.text;
      span(q('.g-zone'), g.zone[0], g.zone[1]);
      span(q('.g-range'), g.at[0], g.at[2]);
      q('.g-nom').style.left = pos(g.at[1]) + '%';
      const out = g.at[1] < g.zone[0] - 1e-9 || g.at[1] > g.zone[1] + 1e-9;
      d.classList.toggle('out', out);
      const unit = g.unit || ((v) => I18N.pct(v));
      d.querySelectorAll('.g-ticks span').forEach((el, j) => {
        el.textContent = unit(g.zone[j]);
        el.style.left = pos(g.zone[j]) + '%';
        el.hidden = pos(g.zone[j]) <= 0;
      });
    });
  }

  /** Face seals: describe how the ring seats on the primary groove wall. */
  function faceFit(res) {
    const tiny = 0.0005;
    if (res.stretch.nom > tiny) return t('stretched {v}', { v: fPct(res.stretch.nom) });
    if (res.circ.nom > tiny) return t('compressed {v}', { v: fPct(res.circ.nom) });
    if (res.loose > tiny) return t('loose {v}', { v: fPct(res.loose) });
    return fPct(0, 0);
  }

  function renderIssues(res) {
    const box = $('#issues');
    box.textContent = '';
    const order = { error: 0, warn: 1, info: 2 };
    const list = res.issues.slice().sort((a, b) => order[a.level] - order[b.level]);
    box.hidden = !list.length;
    const tags = { error: 'Error', warn: 'Warning', info: 'Note' };
    for (const i of list) {
      const d = document.createElement('div');
      d.className = 'issue ' + i.level;
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = t(tags[i.level]);
      const tx = document.createElement('span'); tx.textContent = t(i.text, localParams(i.params));
      d.append(tag, tx);
      const topic = topicOf(i.text);
      if (topic) {
        const why = document.createElement('a');
        why.className = 'why'; why.href = '#learn-' + topic; why.textContent = t('Why?');
        d.appendChild(why);
      }
      box.appendChild(d);
    }
  }

  /** The Learn topic that explains a design check (matched on its English text). */
  function topicOf(text) {
    for (const [re, topic] of [
      [/fill|does not fit|Groove width is smaller/, 'fill'], [/temperature|swell|Shrinkage/i, 'heat'],
      [/stretch|loose|larger than the groove|centreline is up to/, 'stretch'],
      [/clearance|gap|Pressure|back-up|extru/i, 'gap'], [/compression|squeeze/i, 'squeeze'],
    ]) if (re.test(text)) return topic;
    return null;
  }

  // ---------- Drawings ----------
  let player = null;
  // start open when the sequence is going to play by itself, otherwise at the final stage
  const autoplay = !Drawing.reducedMotion() && 'IntersectionObserver' in window;
  let stage = autoplay ? 0 : 2, sequence = 0;

  function goStage(n, dur = 900) {
    stage = n;
    if (player) player.go(n, dur);
    setSeg('#stage', 'stage', String(n));
    if (lastRes) renderCaption(lastRes);
  }

  /** Play the three stages one after the other. */
  function playStages() {
    clearTimeout(sequence);
    if (Drawing.reducedMotion()) return goStage(2);
    goStage(0, stage ? 500 : 0);
    sequence = setTimeout(() => {
      goStage(1, 1100);
      sequence = setTimeout(() => goStage(2, 1100), 2200);
    }, 1300);
  }

  /** True if rubber is likely to be pushed into the clearance gap. */
  function extrudes(res) {
    const s = state, p = s.pressure || 0;
    if (Calc.isAxial(s) || s.backups || res.Emax === undefined) return false;
    const L = Data.LIMITS.pressureNoBackup;
    return p > (res.kind === 'dynamic' ? L.dynamic : L.static) || (p > 30 && 2 * res.gapRMax > res.Emax * 1.0001);
  }

  function renderCaption(res) {
    const el = $('#stage-caption');
    if (!res.valid || res.kind === 'boss') { el.textContent = ''; return; }
    const d = res.csE.nom - res.L.nom, v = { cs: fL(res.csE.nom), L: fL(res.L.nom), d: fL(Math.abs(d)), sq: fPct(res.squeeze.nom), p: fP(state.pressure || 0) };
    let text;
    if (stage === 0) {
      text = d > 0 ? t('The O-ring is {cs} thick, the gland only {L} deep. The difference of {d} gets squeezed.', v)
        : t('The gland is {L} deep, deeper than the {cs} O-ring: closing it squeezes nothing.', v);
    } else if (stage === 1) {
      text = d > 0 ? t('Closing the gland squeezes the O-ring by {sq}. It flattens and presses on both surfaces, which seals even without fluid pressure.', v)
        : t('No squeeze, no contact: at low pressure nothing seals.');
    } else if (d <= 0) text = t('Without squeeze, the fluid can slip past before the O-ring seats.');
    else if (extrudes(res)) text = t('At {p}, this gap is too large: rubber is pushed into it and gets cut off (extrusion).', v);
    else if (state.backups && !Calc.isAxial(state)) text = t('At {p}, the back-up ring closes the gap, so the rubber cannot escape.', v);
    else text = t('At {p}, the fluid pushes the O-ring against the far wall. Its pressure adds to the contact pressure, so the seal tightens itself.', v);
    el.textContent = text;
  }

  function renderTemp(res) {
    const card = $('#temp-card');
    card.hidden = !res.valid || res.kind === 'boss';
    if (card.hidden) return;
    const s = state, m = res.mat;
    const lo = Math.min(s.tMin, m.tMin), hi = Math.max(s.tMax, m.tMax), pad = Math.max(5, (hi - lo) * 0.07);
    Drawing.tempChart($('#temp-chart'), {
      x: [lo - pad, hi + pad], at: res.squeezeAt, band: Data.LIMITS.squeeze[res.kind],
      use: [s.tMin, s.tMax], rated: [m.tMin, m.tMax], fT, fP: (v, d = 0) => fPct(v, d),
      labels: {
        title: t('Compression across the temperature range'), guideline: t('guideline'), unrated: t('outside rating'),
        max: t('worst case max.'), nom: t('nominal'), min: t('worst case min.'),
      },
    });
    $('#temp-note').textContent = t('Shaded: worst-case range, line: nominal. Rubber expansion and swell of {m}; the metal is assumed not to move. Your range is {a} to {b}.', { m: m.id, a: fT(s.tMin), b: fT(s.tMax) });
  }

  function renderDrawings(res) {
    const s = state;
    if (!player) player = Drawing.player($('#section'));
    if (!res.valid) { player.clear(); $('#plan').textContent = ''; $('#stage-caption').textContent = ''; return; }
    const boss = s.type === 'boss';
    for (const id of ['#plan-card', '#stages', '#section-legend', '#stage-caption']) $(id).hidden = boss;
    if (boss) {
      player.clear();
      Drawing.boss($('#section'), {
        labels: { title: t('Boss port'), port: t('Port (boss)'), fitting: t('Fitting'), oring: 'O-ring', cone: t('cone {z}°', { z: res.boss.port.Z }) },
        thread: res.boss.thread,
      });
      $('#plan').textContent = '';
      return;
    }
    const names = {
      piston: ['Piston', 'Bore', 'axis ↓'],
      rod: ['Housing', 'Rod', 'axis ↑'],
      face: ['Flange', 'Cover', ''],
      dovetail: ['Flange', 'Cover', ''],
    }[s.type];
    const pressureFrom = s.type === 'face' ? (s.pdir === 'external' ? 'right' : 'left') : 'left';
    const csEff = res.csE.nom;
    const area = Math.PI / 4 * s.ring.cs * s.ring.cs * (res.stretch.nom > 0 ? 1 / (1 + res.stretch.nom) : 1 + res.circ.nom);
    const bu = Data.ERIKS_MM.backup.reduce((a, b) => (Math.abs(b[0] - s.ring.cs) < Math.abs(a[0] - s.ring.cs) ? b : a));
    player.set({
      type: s.type, G: s.G, L: res.L.nom, gap: Calc.isAxial(s) ? (s.gap || 0) : Math.max(0, res.gapR), r: s.r,
      cs: s.ring.cs, csEff, area, pressureFrom, axisAbove: s.type === 'rod',
      undercut: s.type === 'dovetail' ? res.geom.undercut : 0,
      backups: res.backupW > 0 ? s.backups : 0, backupT: res.backupW > 0 ? Math.min(res.backupW / s.backups, bu[1]) : 0,
      pressure: s.pressure || 0, extrude: extrudes(res),
      labels: {
        title: t('Gland cross-section'), pressure: fP(s.pressure || 0), extrusion: t('extrusion'),
        groovePart: t(names[0]), matingPart: t(names[1]), axis: names[2] ? t(names[2]) : '',
      },
      fmt: fL,
    }, stage);
    renderCaption(res);

    // plan view
    let outer, inner, offset;
    // installed ring width in the groove (area-conserving), used for the stroke width
    const w = res.L.nom > 0 && csEff > res.L.nom ? Math.min(s.G, Math.PI / 4 * s.ring.cs * s.ring.cs / res.L.nom) : csEff;
    if (Calc.isAxial(s)) {
      const g = res.geom;
      if (s.shape === 'rect') { outer = g.outer; inner = g.inner; }
      else { outer = { D: g.outerD }; inner = { D: g.innerD }; }
      offset = s.type === 'dovetail' ? s.G / 2 : s.pdir === 'external' ? s.G - w / 2 : w / 2;
    } else if (s.shape === 'rect') {
      // radial: the ring centreline lies half a gland depth from either wall
      outer = res.geom.outer; inner = res.geom.seat; offset = res.L.nom / 2;
    } else if (s.type === 'piston') {
      outer = { D: s.A }; inner = { D: s.B1 }; offset = res.L.nom / 2;
    } else {
      outer = { D: s.A1 }; inner = { D: s.B }; offset = res.L.nom / 2;
    }
    Drawing.plan($('#plan'), {
      outer, inner, ring: { offset, width: w }, pressure: s.type === 'face' ? s.pdir : '',
      labels: { title: t('Groove outline'), outer: s.type === 'piston' ? t('bore') : t('groove') },
      fmt: fL,
    });
  }

  function metric(k, v, sub, level) { return { k, v, sub, level }; }

  function renderMetrics(res) {
    const box = $('#metrics');
    box.textContent = '';
    if (!res.valid) return;
    const s = state, L = Data.LIMITS;
    if (res.kind === 'boss') return renderMetricList(box, bossMetrics(res));
    const band = L.squeeze[res.kind];
    const lvl = (v, lo, hi) => (v < lo / 100 || v > hi / 100 ? 'warn' : '');
    const items = [
      metric(t('Compression min. / max.'), `${fPct(res.squeeze.min)} / ${fPct(res.squeeze.max)}`, t('guideline {lo}–{hi} %', { lo: band[0], hi: band[1] }), res.squeeze.min < band[0] / 100 || res.squeeze.max > band[1] / 100 ? 'warn' : ''),
      metric(t('Squeeze (nominal)'), fL(res.squeezeAbs.nom), t('min. {v}', { v: fL(res.squeezeAbs.min) }), res.squeezeAbs.min < L.minSqueezeMm ? 'warn' : ''),
      metric(t('Compression at T min / T max'), `${fPct(res.squeezeCold)} / ${fPct(res.squeezeHot)}`, t('worst case, incl. swell')),
      metric(t('Gland fill nominal'), fPct(res.fill.nom, 0), t('recommended 60–85 %, optimum 75 %'), lvl(res.fill.nom, L.fillMin, L.fill.max)),
      metric(t('Gland fill worst case / hot'), `${fPct(res.fill.max, 0)} / ${fPct(res.fill.hot, 0)}`, t('at T max with swell'), res.fill.hot >= 1 ? 'error' : res.fill.max > L.fill.worstMax / 100 ? 'warn' : ''),
      metric(t('Gland depth L'), fL(res.L.nom), `${fL(res.L.min)} … ${fL(res.L.max)}`),
      metric(t(s.type === 'dovetail' ? 'Width at the opening' : 'Groove width G'), fL(s.G), `± ${fL(s.tolG)}`),
      metric(t('Effective cross-section'), fL(res.csE.nom), t('after stretch (Parker fig. 3-3)')),
    ];
    if (s.type === 'dovetail') {
      const g = res.geom;
      items.push(metric(t('Mean diameter fit'), faceFit(res), t('O-ring mean Ø vs. groove mean Ø'), Math.max(res.stretch.nom, res.circ.nom) > L.dovetailFitMax / 100 ? 'warn' : ''));
      items.push(metric(t('Width at the bottom'), fL(s.G + 2 * g.undercut), t('undercut {v} per side', { v: fL(g.undercut) })));
      items.push(metric(t('Retention'), fL(s.ring.cs - s.G), t('O-ring CS minus opening width'), s.G >= s.ring.cs - s.ring.csTol ? 'warn' : ''));
      items.push(metric(t('Groove perimeter (centreline)'), fL(g.length), t('O-ring centreline {v}', { v: fL(Math.PI * (s.ring.id + s.ring.cs)) })));
      if (s.shape === 'rect') items.push(metric(t('Centreline corner radius'), fL(g.centreRadius), t('min. {v}', { v: fL(L.cornerRadiusFactor * s.ring.cs) }), g.centreRadius < L.cornerRadiusFactor * s.ring.cs ? 'warn' : ''));
    } else if (s.type === 'face') {
      items.push(metric(t('Seat fit on primary wall'), faceFit(res), t(s.pdir === 'external' ? 'ring ID vs. groove inner wall' : 'ring OD vs. groove outer wall')));
      const g = res.geom;
      if (s.shape === 'rect') {
        items.push(metric(t('Groove inner outline'), `${fL(g.inner.L)} × ${fL(g.inner.W)}`, 'R ' + fL(g.inner.R)));
        items.push(metric(t('Centreline corner radius'), fL(g.centreRadius), t('min. {v}', { v: fL(L.cornerRadiusFactor * s.ring.cs) }), g.centreRadius < L.cornerRadiusFactor * s.ring.cs ? 'warn' : ''));
      } else {
        items.push(metric(t('Groove inner Ø'), fL(g.innerD), t('outer Ø {v}', { v: fL(g.outerD) })));
      }
      items.push(metric(t('Groove perimeter (centreline)'), fL(g.length), t('O-ring centreline {v}', { v: fL(Math.PI * (s.ring.id + s.ring.cs)) })));
    } else {
      items.push(metric(t('ID stretch'), fPct(res.stretch.nom), `${fPct(res.stretch.min)} … ${fPct(res.stretch.max)}`, res.stretch.max > L.stretchMax / 100 ? 'warn' : ''));
      if (res.circ.max > 0) items.push(metric(t('Circumferential compression'), fPct(res.circ.nom), t('max. {v}', { v: fPct(res.circ.max) }), res.circ.max > L.circCompressionMax / 100 ? 'warn' : ''));
      items.push(metric(t('Diametral clearance'), fL(2 * res.gapR), res.Emax !== undefined ? t('max. {v}', { v: fL(res.Emax) }) : '', res.Emax !== undefined && 2 * res.gapRMax > res.Emax ? 'warn' : ''));
      items.push(metric(t('Groove depth (radial)'), fL(res.L.nom - res.gapR), t('gland depth minus radial clearance')));
      if (s.shape === 'circle') {
        const gd = s.type === 'piston' ? s.B1 : s.A1;
        items.push(metric(t('Groove Ø'), fL(gd), s.type === 'piston' ? t('on the piston') : t('in the housing')));
      }
    }
    items.push(metric(t('O-ring OD'), fL(res.ringOD), `ID ${fL(s.ring.id)} · CS ${fL(s.ring.cs)}`));
    items.push(metric(t('O-ring / gland volume'), `${U.format('volume', res.ringVolume)}`, t('gland {v}', { v: U.format('volume', res.glandVolume) })));
    renderMetricList(box, items);
  }

  function bossMetrics(res) {
    const s = state, b = res.boss, L = Data.LIMITS;
    return [
      metric(t('Installed stretch'), fPct(res.stretch.nom), `${fPct(res.stretch.min)} … ${fPct(res.stretch.max)}`, res.stretch.nom > L.stretchMax / 100 ? 'warn' : ''),
      metric(t('Fitting undercut Ø F'), fL(s.F), t('standard {v}', { v: fL(b.fit.F * Data.IN) })),
      metric(t('Effective cross-section'), fL(res.csE.nom), t('after stretch (Parker fig. 3-3)')),
      metric(t('O-ring OD'), fL(res.ringOD), `ID ${fL(s.ring.id)} · CS ${fL(s.ring.cs)}`),
      metric(t('Port cone Ø U'), fL(b.port.U * Data.IN), t('depth K {v}', { v: fL(b.port.K * Data.IN) })),
      metric(t('Thread'), b.thread, t('tube OD {v} in', { v: b.tube })),
    ];
  }

  function renderMetricList(box, items) {
    for (const m of items) {
      const d = document.createElement('div');
      d.className = 'metric' + (m.level ? ' ' + m.level : '');
      const k = document.createElement('div'); k.className = 'k'; k.textContent = m.k;
      const v = document.createElement('div'); v.className = 'v'; v.textContent = m.v;
      d.append(k, v);
      if (m.sub) { const sb = document.createElement('div'); sb.className = 's'; sb.textContent = m.sub; d.appendChild(sb); }
      box.appendChild(d);
    }
  }

  function table(head, rows, opts = {}) {
    const tb = document.createElement('table');
    tb.className = 'data';
    const th = document.createElement('thead');
    const tr = document.createElement('tr');
    head.forEach((h, i) => { const c = document.createElement('th'); c.textContent = h; if (i === 0 || (opts.left && opts.left.includes(i))) c.className = 'left'; tr.appendChild(c); });
    th.appendChild(tr); tb.appendChild(th);
    const body = document.createElement('tbody');
    for (const r of rows) {
      const row = document.createElement('tr');
      if (r.hl) row.className = 'hl';
      if (r.onclick) { row.classList.add('click'); row.addEventListener('click', r.onclick); }
      r.cells.forEach((v, i) => {
        const c = document.createElement('td');
        c.textContent = v;
        if (opts.wrap && opts.wrap.includes(i)) c.className = 'wrap';
        else if (i === 0 || (opts.left && opts.left.includes(i))) c.className = 'left';
        row.appendChild(c);
      });
      body.appendChild(row);
    }
    tb.appendChild(body);
    return tb;
  }

  const range = (a, b) => (Math.abs(a - b) < 1e-9 ? fL(a) : `${U.format('length', a, { noUnit: true })} … ${fL(b)}`);
  const sourceName = (src) => (src === 'parker' ? 'Parker ORD 5700' : 'ERIKS');

  function renderRec(res) {
    const g = res.guide, s = state;
    const box = $('#rec-table');
    box.textContent = '';
    $('#rec-title').textContent = t(res.kind === 'boss' ? 'Port and fitting dimensions' : 'Recommended groove for this O-ring');
    if (res.kind === 'boss') {
      $('#rec-source').textContent = 'ERIKS · MS33656';
      if (res.valid) renderBossDims(box, res.boss);
      return;
    }
    $('#rec-source').textContent = sourceName(g.source) + (g.exact ? '' : ' · ' + t('interpolated'));
    if (!res.valid) return;
    const ok = (v, lo, hi) => (v >= lo - 1e-6 && v <= hi + 1e-6 ? '✓' : '!');
    const rows = [
      { cells: [t('Gland depth L'), range(g.L[0], g.L[1]), fL(res.L.nom), ok(res.L.nom, g.L[0], g.L[1])] },
      { cells: [t(s.type === 'dovetail' ? 'Width at the opening' : 'Groove width G') + (s.type === 'face' ? ` (${t(s.medium === 'gas' ? 'gas / vacuum' : 'liquids')})` : s.backups ? ` (${t('{n} back-up', { n: s.backups })})` : ''), range(g.G[0], g.G[1]), fL(s.G), ok(s.G, g.G[0], g.G[1])] },
      { cells: [t('Groove bottom radius'), range(g.R[0], g.R[1]), fL(s.r), ok(s.r, g.R[0] * 0.999, g.R[1])] },
      { cells: [t('Compression'), I18N.pct(`${U.fmtNumber(g.sq[0], 0)}–${U.fmtNumber(g.sq[1], 0)}`), fPct(res.squeeze.nom), ok(res.squeeze.nom * 100, g.sq[0], g.sq[1])] },
    ];
    if (s.type === 'dovetail') {
      rows.push({ cells: [t('Undercut angle'), g.angle + '°', U.fmtNumber(s.angle, 1) + '°', Math.abs(s.angle - g.angle) <= 1 ? '✓' : '!'] });
      rows.push({ cells: [t('Radius at the opening edges'), fL(g.Rtop), '—', ''] });
    }
    if (g.E !== undefined && !Calc.isAxial(s)) {
      const Emax = res.Emax;
      rows.push({ cells: [t('Diametral clearance (max.)'), fL(Emax) + (res.mat.lowStrength ? ' *' : ''), fL(2 * res.gapRMax), 2 * res.gapRMax <= Emax + 1e-6 ? '✓' : '!'] });
    }
    // hardware implied by the guideline for the primary dimension
    if (s.type === 'piston' && s.shape === 'circle') rows.push({ cells: [t('Groove Ø (for this bore)'), range(s.A - 2 * g.L[1], s.A - 2 * g.L[0]), fL(s.B1), ok(s.B1, s.A - 2 * g.L[1], s.A - 2 * g.L[0])] });
    if (s.type === 'rod' && s.shape === 'circle') rows.push({ cells: [t('Groove Ø (for this rod)'), range(s.B + 2 * g.L[0], s.B + 2 * g.L[1]), fL(s.A1), ok(s.A1, s.B + 2 * g.L[0], s.B + 2 * g.L[1])] });
    if (s.type === 'dovetail' && s.shape === 'circle') rows.push({ cells: [t('Groove mean Ø'), fL(s.ring.id + s.ring.cs), fL(s.Dm), Math.abs(s.Dm / (s.ring.id + s.ring.cs) - 1) <= Data.LIMITS.dovetailFitMax / 100 ? '✓' : '!'] });
    if (Calc.isAxial(s)) rows.push({ cells: [t('Groove depth (with flange gap {v})', { v: fL(s.gap || 0) }), range(g.L[0] - (s.gap || 0), g.L[1] - (s.gap || 0)), fL(s.h), ok(s.h + (s.gap || 0), g.L[0], g.L[1])] });
    box.appendChild(table([t('Parameter'), t('Guideline'), t('Your design'), ''], rows));
    if (res.mat.lowStrength) {
      const p = document.createElement('p'); p.className = 'card-note'; p.style.marginTop = '8px';
      p.textContent = '* ' + t('Clearance halved for silicone / fluorosilicone.');
      box.appendChild(p);
    }
  }

  /** Port (boss) and fitting-end dimensions of a -9xx size. */
  function renderBossDims(box, b) {
    const IN = Data.IN;
    const v = (x) => fL(x * IN);
    const rows = [
      [t('Thread'), b.thread], [t('Tube OD'), b.tube + ' in'],
      [t('Port: min. full-thread depth J'), v(b.port.J)], [t('Port: cone Ø U (+0.005 in)'), v(b.port.U)],
      [t('Port: cone depth K (+0.015 in)'), v(b.port.K)], [t('Port: cone angle Z'), b.port.Z + '°'],
      [t('Port: D (min.)'), v(b.port.D)], [t('Port: Y (min.)'), v(b.port.Y)], [t('Port: P (min.)'), v(b.port.P)], [t('Port: O (min.)'), v(b.port.O)],
      [t('Fitting: undercut Ø F (+0.002 / −0.003 in)'), v(b.fit.F)], [t('Fitting: D (max.)'), v(b.fit.D)],
      [t('Fitting: U (+0.010 in)'), v(b.fit.U)], [t('Fitting: K (+0.015 in)'), v(b.fit.K)],
    ];
    box.appendChild(table([t('Parameter'), t('Standard')], rows.map((c) => ({ cells: c }))));
    const p = document.createElement('p'); p.className = 'card-note'; p.style.marginTop = '8px';
    p.textContent = t('Letters as in the port and fitting-end drawings of the standard (ERIKS O-ring handbook, MS33656 fitting end). Check the current standard (SAE J1926 / AS5202) for your fitting.');
    box.appendChild(p);
  }

  function renderGuideLib(res) {
    const kind = res.kind;
    if (kind === 'boss') return renderBossLib();
    const src = guideSrc || res.guide.source;
    const box = $('#guide-table');
    box.textContent = '';
    const sel = document.createElement('div');
    sel.className = 'lib-tools';
    const ss = document.createElement('select');
    ss.setAttribute('aria-label', t('Design guideline'));
    for (const [v, n] of [['parker', 'Parker ORD 5700 (inch tables)'], ['eriks', 'ERIKS (metric tables)']]) ss.appendChild(new Option(t(n), v));
    ss.value = src;
    ss.addEventListener('change', () => { guideSrc = ss.value; render(); });
    sel.appendChild(ss);
    box.appendChild(sel);
    const kindName = { staticRadial: 'Static radial (piston / rod)', face: 'Face seal (axial)', dynamic: 'Dynamic reciprocating (piston / rod)', dovetail: 'Dovetail groove' }[kind];
    $('#guide-note').textContent = t('{kind} · values in {unit}. The highlighted row matches the selected O-ring cross-section.', { kind: t(kindName), unit: U.label('length') });
    const cs = state.ring.cs;
    let head, rows;
    if (kind === 'dovetail') {
      head = [t('Cross-section'), t('Gland depth L'), t('Width at the opening'), t('Undercut angle'), t('Bottom radius'), t('Radius at the opening edges')];
      if (src === 'parker') {
        const conv = (inch) => inch * Data.IN;
        rows = Data.PARKER_IN.dovetail.map((r) => ({ hl: Math.abs(conv(r.cs) - cs) < 0.03, cells: [fL(conv(r.cs)), range(conv(r.L[0]), conv(r.L[1])), range(conv(r.G[0]), conv(r.G[1])), Data.PARKER_IN.dovetailAngle + '°', fL(conv(r.R1)), fL(conv(r.R[0]))] }));
      } else {
        rows = Data.ERIKS_MM.dovetail.map((r) => ({ hl: Math.abs(r[0] - cs) < 0.03, cells: [fL(r[0]), range(r[1] - 0.05, r[1] + 0.05), range(r[2] - 0.05, r[2] + 0.05), r[3] + '°', fL(r[4]), fL(r[5])] }));
      }
    } else if (src === 'parker') {
      const tab = Data.PARKER_IN[kind];
      const conv = (inch) => inch * Data.IN;
      if (kind === 'face') {
        head = [t('Cross-section'), t('Gland depth L'), t('Compression'), t('Width (liquids)'), t('Width (gas / vacuum)'), t('Bottom radius')];
        rows = tab.map((r) => ({ hl: Math.abs(conv(r.cs) - cs) < 0.03, cells: [fL(conv(r.cs)), range(conv(r.L[0]), conv(r.L[1])), `${r.sq[0]}–${r.sq[1]} %`, range(conv(r.Gl[0]), conv(r.Gl[1])), range(conv(r.Gv[0]), conv(r.Gv[1])), range(conv(r.R[0]), conv(r.R[1]))] }));
      } else {
        head = [t('Cross-section'), t('Gland depth L'), t('Compression'), t('Diametral clearance'), t('Width, no back-up'), t('Width, 1 back-up'), t('Width, 2 back-ups'), t('Bottom radius')];
        rows = tab.map((r) => ({ hl: Math.abs(conv(r.cs) - cs) < 0.03, cells: [fL(conv(r.cs)), range(conv(r.L[0]), conv(r.L[1])), `${r.sq[0]}–${r.sq[1]} %`, range(conv(r.E[0]), conv(r.E[1])), range(conv(r.G[0][0]), conv(r.G[0][1])), range(conv(r.G[1][0]), conv(r.G[1][1])), range(conv(r.G[2][0]), conv(r.G[2][1])), range(conv(r.R[0]), conv(r.R[1]))] }));
        if (kind === 'dynamic') {
          for (const r of Data.PARKER_IN.dynamicMetricMm) rows.push({ hl: Math.abs(r[0] - cs) < 0.03, cells: [fL(r[0]) + ' (ISO)', fL(r[1]), '', '', fL(r[2]), '', '', range(r[3], r[4])] });
        }
      }
    } else {
      const tab = Data.ERIKS_MM[kind];
      if (kind === 'face') {
        head = [t('Cross-section'), '±', t('Gland depth L'), t('Width (liquids)'), t('Width (gas / vacuum)'), t('Bottom radius')];
        rows = tab.map((r) => ({ hl: Math.abs(r[0] - cs) < 0.03, cells: [fL(r[0]), fL(r[1]), range(r[2], r[2] + r[3]), range(r[4], r[4] + 0.13), range(r[5], r[5] + 0.13), fL(r[6])] }));
      } else {
        head = [t('Cross-section'), '±', t('Gland depth L'), t('Diametral clearance'), t('Groove width G'), t('Bottom radius'), t('Max. eccentricity')];
        rows = tab.map((r) => ({ hl: Math.abs(r[0] - cs) < 0.03, cells: [fL(r[0]), fL(r[1]), range(r[2], r[2] + r[3]), fL(r[4]), range(r[5], r[5] + 0.13), fL(r[6]), fL(r[7])] }));
      }
    }
    box.appendChild(table(head, rows));
    if (src === 'eriks' && kind !== 'face') {
      const b = Data.ERIKS_MM.backup;
      const h3 = document.createElement('p'); h3.className = 'card-note'; h3.style.margin = '12px 0 6px';
      h3.textContent = t('Groove width with standard spiral PTFE back-up rings (ERIKS Table 3.D-2):');
      box.appendChild(h3);
      box.appendChild(table([t('Cross-section'), t('Back-up thickness'), t('Gland depth L'), t('Width, 1 back-up'), t('Width, 2 back-ups')],
        b.map((r) => ({ hl: Math.abs(r[0] - cs) < 0.03, cells: [fL(r[0]), fL(r[1]), fL(r[2]), fL(r[3]), fL(r[4])] }))));
    }
  }

  function renderBossLib() {
    const box = $('#guide-table');
    box.textContent = '';
    $('#guide-note').textContent = t('AS568 -9xx boss seals and port / fitting dimensions · values in {unit}. Click a row to use that size.', { unit: U.label('length') });
    const v = (x) => fL(x * Data.IN);
    const rows = Data.BOSS_IN.map((b) => ({
      hl: state.size === '-' + b.dash,
      cells: ['-' + b.dash, b.tube + ' in', b.thread, v(b.id), v(b.cs), v(b.fit.F), v(b.port.U), v(b.port.K), b.port.Z + '°'],
      onclick: () => { selectSize('BOSS', '-' + b.dash); fillCsFilter(); fillSizes(); render(); },
    }));
    box.appendChild(table([t('Size'), t('Tube OD'), t('Thread'), 'ID', 'CS', 'F', 'U', 'K', 'Z'], rows, { left: [2] }));
  }

  function renderSizeLib() {
    const series = $('#lib-series').value;
    const q = $('#lib-search').value.trim().toLowerCase().replace(',', '.');
    let list = seriesSizes(series);
    if (q) {
      list = list.filter((s) => {
        const txt = [s.code, s.id, s.cs, s.inch ? s.inch.id : '', s.inch ? s.inch.cs : '', U.toDisplay('length', s.id).toFixed(3), U.toDisplay('length', s.cs).toFixed(3)].join(' ').toLowerCase();
        return q.split(/\s+/).every((w) => txt.includes(w));
      });
    }
    const box = $('#size-table');
    box.textContent = '';
    const imp = U.system === 'IMP';
    const head = [t('Size'), 'ID', 'ID ±', 'CS', 'CS ±', 'OD'];
    const rows = list.map((s) => {
      const v = imp && s.inch ? [s.inch.id.toFixed(3), s.inch.idTol.toFixed(3), s.inch.cs.toFixed(3), s.inch.csTol.toFixed(3), (s.inch.id + 2 * s.inch.cs).toFixed(3)]
        : [s.id, s.idTol, s.cs, s.csTol, s.id + 2 * s.cs].map((x) => U.fmtNumber(U.toDisplay('length', x), imp ? 4 : 2));
      return {
        hl: state.series === s.series && state.size === s.code,
        cells: [s.code].concat(v),
        onclick: () => { selectSize(s.series, s.code); fillCsFilter(); fillSizes(); render(); toast(t('Selected {size}', { size: sizeLabel(s) })); },
      };
    });
    box.appendChild(table(head.map((h, i) => (i ? `${h} (${U.label('length')})` : h)), rows));
  }

  function renderMatLib() {
    const box = $('#mat-table');
    box.textContent = '';
    const rows = Data.MATERIALS.map((m) => ({
      hl: m.id === state.material,
      cells: [t(m.name), `${fT(m.tMin)} … ${fT(m.tMax)}`, `${m.hardness[0]}–${m.hardness[1]} ShA`, (m.approx ? '≈ ' : '') + (m.cte * 1e6).toFixed(0), t(m.good), t(m.bad)],
      onclick: () => { state.material = m.id; render(); },
    }));
    box.appendChild(table([t('Material'), t('Temperature range'), t('Hardness'), 'α (10⁻⁶/K)', t('Good for'), t('Avoid')], rows, { wrap: [4, 5] }));
  }

  function renderHints(res) {
    const s = state;
    const typeHints = {
      piston: 'Groove in the piston (inner part). The O-ring is stretched onto the groove bottom and seals against the bore.',
      rod: 'Groove in the housing bore. The O-ring seals against the rod or shaft.',
      dovetail: 'Undercut groove in a flat face that holds the O-ring during assembly (doors, lids, vacuum chambers). The mean groove diameter should match the mean O-ring diameter.',
      boss: 'AS568 -9xx O-ring of a straight-thread tube fitting. It is squeezed between the fitting undercut and the conical seat of the port, so the gland comes from the port standard.',
      face: s.pdir === 'external'
        ? 'Groove in a flat face, pressure from outside: the O-ring ID should seat on the groove inner wall.'
        : 'Groove in a flat face, pressure from inside: the O-ring OD should seat on the groove outer wall.',
    };
    let th = t(typeHints[s.type]);
    if ((s.type === 'piston' || s.type === 'rod') && s.shape === 'rect') th += ' ' + t('Rounded-rectangle radial gland: the contour is the bore (piston) or the rod / plug (rod); the groove is offset from it by the gland depth.');
    if (s.type === 'face' && s.shape === 'rect') th += ' ' + t('Rounded rectangle: enter the outer groove wall; the inner wall is offset by the groove width.');
    if (s.type === 'dovetail' && s.shape === 'rect') th += ' ' + t('Rounded rectangle: enter the groove centreline; the walls are offset by half the opening width.');
    $('#type-hint').textContent = th;

    const r = s.ring;
    const z = sizeByCode(s.series, s.size);
    let rh = t('OD {od} · centreline length {cl}', { od: fL(r.id + 2 * r.cs), cl: fL(Math.PI * (r.id + r.cs)) });
    if (z && z.inch) rh += ' · ' + t('actual {a} × {b} in', { a: z.inch.id.toFixed(3), b: z.inch.cs.toFixed(3) });
    if (s.series !== 'custom') rh += ' · ' + t(Data.SERIES[s.series].note);
    $('#ring-hint').textContent = rh;

    const m = res.mat;
    $('#mat-hint').textContent = t('{m}: typically {lo} … {hi}. Good for: {good}. Avoid: {bad}.', { m: t(m.name), lo: fT(m.tMin), hi: fT(m.tMax), good: t(m.good), bad: t(m.bad) });

    let hw = '';
    if (s.type === 'piston' && s.shape === 'circle') hw = t('Gland depth L = (bore − groove Ø) / 2 = {L}. Radial clearance = (bore − piston Ø) / 2 = {c}.', { L: fL(res.L.nom), c: fL(res.gapR) });
    else if (s.type === 'rod' && s.shape === 'circle') hw = t('Gland depth L = (groove Ø − rod Ø) / 2 = {L}. Radial clearance = (housing bore − rod Ø) / 2 = {c}.', { L: fL(res.L.nom), c: fL(res.gapR) });
    else if (Calc.isAxial(s) && res.valid) hw = t('Gland depth L = groove depth + flange gap = {L}.', { L: fL(res.L.nom) });
    $('#hw-hint').textContent = hw;
  }

  // ---------- Application examples ----------
  function fillPresets() {
    const sel = $('#preset');
    sel.textContent = '';
    sel.appendChild(new Option(t('Load application example…'), ''));
    const groups = {};
    for (const p of PRESETS) {
      if (!groups[p.group]) { groups[p.group] = document.createElement('optgroup'); groups[p.group].label = t(p.group); sel.appendChild(groups[p.group]); }
      groups[p.group].appendChild(new Option(t(p.name), p.id));
    }
  }

  function applyPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    endDemo();
    state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), JSON.parse(JSON.stringify(p.state)), { ring: null });
    selectSize(p.state.series, p.state.size, true);
    ensureHardware(true);
    refresh();
    toast(t('Loaded example: {name}', { name: t(p.name) }));
  }

  /** Gallery above the calculator: the same examples as the toolbar menu, as pictures. */
  function fillGallery() {
    const box = $('#examples-list');
    box.textContent = '';
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'example'; b.dataset.preset = p.id;
      b.innerHTML = Art.PICTO[p.id];
      const n = document.createElement('span'); n.textContent = t(p.name);
      b.appendChild(n);
      box.appendChild(b);
    }
  }

  function showGallery(on) {
    $('#examples-list').hidden = !on;
    const b = $('#examples-toggle');
    b.textContent = t(on ? 'Hide examples' : 'Show examples');
    b.setAttribute('aria-expanded', String(on));
  }

  function bindGallery() {
    let on = true;
    try { on = localStorage.getItem('oring.examples') !== 'off'; } catch (e) { /* storage unavailable */ }
    if (/#d=/.test(location.hash)) on = false; // opened from a shared design: that comes first
    fillGallery();
    showGallery(on);
    $('#examples-toggle').addEventListener('click', () => {
      on = !on;
      showGallery(on);
      try { localStorage.setItem('oring.examples', on ? 'on' : 'off'); } catch (e) { /* storage unavailable */ }
    });
    $('#examples-list').addEventListener('click', (e) => {
      const b = e.target.closest('.example');
      if (!b) return;
      applyPreset(b.dataset.preset);
      if (matchMedia('(max-width: 1000px)').matches) scrollTo($('#hero'));
      playStages();
    });
  }

  const scrollTo = (el) => el.scrollIntoView({ behavior: Drawing.reducedMotion() ? 'auto' : 'smooth', block: 'start' });

  // ---------- Learn section ----------
  /** Small designs that show one principle going wrong (starting from the default piston seal). */
  const DEMOS = {
    squeeze: { set: { A: 33.7, C: 33.61 }, play: true },
    fill: { set: { G: 3.7 }, play: true },
    stretch: { size: '23.6 × 3.55', play: true },
    gap: { set: { C: 31.4, pressure: 250 }, play: true },
    heat: { set: { tMax: 120, swell: 25 }, to: '#temp-card' },
  };

  function runDemo(id, name) {
    if (id === 'pressure') { scrollTo($('#section-card')); playStages(); return; }
    const d = DEMOS[id];
    if (!kept) kept = JSON.stringify(state);
    state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), { ring: null });
    selectSize(state.series, state.size, true);
    ensureHardware(true);
    if (d.size) selectSize(state.series, d.size, true);
    Object.assign(state, d.set || {});
    refresh();
    showDemoBar(name);
    scrollTo($(d.to || '#hero'));
    if (d.play) playStages();
  }

  function refresh() { $('#cs-filter').value = ''; $('#material').value = state.material; fillCsFilter(); fillSizes(); render(); }

  function showDemoBar(name) {
    const bar = $('#demo-bar');
    bar.textContent = '';
    bar.hidden = !name;
    if (!name) return;
    const tx = document.createElement('span'); tx.textContent = name;
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'btn btn-primary'; back.textContent = t('Back to my design');
    back.addEventListener('click', () => { state = JSON.parse(kept); endDemo(); refresh(); toast(t('Your design is back')); });
    bar.append(tx, back);
  }
  function endDemo() { kept = null; showDemoBar(''); }

  function bindLearn() {
    const box = $('#learn');
    box.classList.add('js');
    const tabs = Array.from(box.querySelectorAll('[role="tab"]'));
    const pick = (tab, focus) => {
      for (const b of tabs) {
        const on = b === tab;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        box.querySelector('#' + b.getAttribute('aria-controls')).hidden = !on;
      }
      if (focus) tab.focus();
    };
    pick(tabs[0]);
    for (const b of tabs) {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        pick(tabs[(tabs.indexOf(b) + step + tabs.length) % tabs.length], true);
      });
    }
    for (const b of box.querySelectorAll('[data-demo]')) b.addEventListener('click', () => runDemo(b.dataset.demo, b.closest('.idea').querySelector('h4').textContent));
    // figures move only while they are on screen
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((list) => { for (const e of list) e.target.classList.toggle('play', e.isIntersecting); }, { threshold: 0.4 });
      for (const f of box.querySelectorAll('[data-fig]')) io.observe(f);
    }
  }

  function bindStages() {
    $('#stage').addEventListener('click', (e) => {
      const b = e.target.closest('button[role="radio"]');
      if (b) { clearTimeout(sequence); goStage(Number(b.dataset.stage)); }
    });
    $('#play').addEventListener('click', playStages);
    window.addEventListener('beforeprint', () => { clearTimeout(sequence); goStage(2, 0); });
    // show the sequence once, when the drawing first comes into view
    setSeg('#stage', 'stage', String(stage));
    if (!autoplay) return;
    const io = new IntersectionObserver((list) => {
      if (!list.some((e) => e.isIntersecting)) return;
      io.disconnect();
      playStages();
    }, { threshold: 0.35 });
    io.observe($('#section-card'));
  }

  // ---------- Toolbar, dialogs ----------
  function bindToolbar() {
    fillPresets();
    $('#preset').addEventListener('change', (e) => { applyPreset(e.target.value); e.target.value = ''; });

    // tooltips: hover shows the title; click / tap (touch screens) shows it as a toast
    document.addEventListener('click', (e) => {
      const tip = e.target.closest('.tip');
      if (tip) { e.preventDefault(); toast(tip.getAttribute('title')); }
    });

    const help = $('#help');
    $('#help-open').addEventListener('click', () => { if (!help.open) help.showModal(); });
    help.addEventListener('click', (e) => { if (e.target === help || e.target.closest('a[href="#learn"]')) help.close(); });
    window.addEventListener('hashchange', () => { if (location.hash === '#help' && !help.open) help.showModal(); });
    if (location.hash === '#help') help.showModal();

    const langSel = $('#lang');
    for (const [k, v] of Object.entries(I18N.LANGS)) langSel.appendChild(new Option(v.name, k));
    langSel.value = I18N.lang;
    langSel.addEventListener('change', () => { if (I18N.goToLang(langSel.value)) return; I18N.setLang(langSel.value); fillMaterials(); fillPresets(); fillGallery(); showGallery(!$('#examples-list').hidden); bindLearn(); fillCsFilter(); fillSizes(); render(); renderConverter(); });

    $('#units').addEventListener('click', (e) => {
      const b = e.target.closest('button[role="radio"]');
      if (!b) return;
      U.setSystem(b.dataset.units);
      try { localStorage.setItem('oring.units', U.system); } catch (err) { /* storage unavailable */ }
      fillCsFilter(); fillSizes(); render();
    });

    $('#share').addEventListener('click', async () => {
      const url = location.href.split('#')[0] + '#d=' + encodeState();
      history.replaceState(null, '', url);
      try { await navigator.clipboard.writeText(url); toast(t('Link copied to clipboard')); }
      catch (err) { toast(t('Link updated in the address bar')); }
    });
    $('#print').addEventListener('click', () => window.print());

    // About dialog: toolbar button, footer link and #about deep link.
    const about = $('#about');
    const openAbout = (e) => { if (e) e.preventDefault(); if (!about.open) about.showModal(); };
    $('#about-open').addEventListener('click', openAbout);
    $('#about-link').addEventListener('click', openAbout);
    about.addEventListener('click', (e) => { if (e.target === about) about.close(); }); // backdrop click
    about.addEventListener('close', () => { if (location.hash === '#about') history.replaceState(null, '', location.pathname + location.search); });
    window.addEventListener('hashchange', () => { if (location.hash === '#about') openAbout(); });
    if (location.hash === '#about') openAbout();

    const conv = $('#converter');
    $('#converter-open').addEventListener('click', () => { renderConverter(); if (!conv.open) conv.showModal(); });
    conv.addEventListener('click', (e) => { if (e.target === conv) conv.close(); });
    $('#conv-family').addEventListener('click', (e) => {
      const b = e.target.closest('button[role="radio"]');
      if (!b) return;
      convFamily = b.dataset.family;
      renderConverter();
    });

    $('#theme').addEventListener('click', () => {
      const root = document.documentElement;
      const current = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('ehcrea.theme', next); } catch (e) { /* storage unavailable */ }
    });

    for (const id of ['#lib-sizes', '#lib-mat']) $(id).addEventListener('toggle', () => render());
    $('#lib-series').addEventListener('change', renderSizeLib);
    $('#lib-search').addEventListener('input', renderSizeLib);
  }

  // ---------- Unit converter ----------
  let convFamily = 'length';
  const convValues = { length: ['mm', 1], pressure: ['bar', 1], temp: ['°C', 20], force: ['N', 100], area: ['mm²', 100], volume: ['mm³', 1000] };

  function renderConverter() {
    setSeg('#conv-family', 'family', convFamily);
    const box = $('#conv-fields');
    box.textContent = '';
    const fam = U.FAMILIES[convFamily];
    const [srcUnit, srcVal] = convValues[convFamily];
    for (const [unit] of fam.units) {
      const lab = document.createElement('label');
      lab.textContent = unit;
      const inp = document.createElement('input');
      inp.type = 'number'; inp.step = 'any'; inp.dataset.cunit = unit;
      const v = U.convert(convFamily, srcVal, srcUnit, unit);
      inp.value = String(Number(v.toPrecision(7)));
      inp.addEventListener('input', () => {
        const x = parseFloat(inp.value);
        if (!isFinite(x)) return;
        convValues[convFamily] = [unit, x];
        for (const other of box.querySelectorAll('input')) {
          if (other === inp) continue;
          other.value = String(Number(U.convert(convFamily, x, unit, other.dataset.cunit).toPrecision(7)));
        }
        convFraction();
      });
      lab.appendChild(inp);
      box.appendChild(lab);
    }
    convFraction();
  }
  function convFraction() {
    const out = $('#conv-frac');
    if (convFamily !== 'length') { out.textContent = ''; return; }
    const [u, v] = convValues.length;
    const inch = U.convert('length', v, u, 'in');
    out.textContent = t('Nearest fraction: {f} in', { f: U.inchFraction(inch) });
  }

  // ---------- State sharing ----------
  function encodeState() {
    const json = JSON.stringify(state);
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeState(str) {
    try {
      const b = str.replace(/-/g, '+').replace(/_/g, '/');
      const obj = JSON.parse(decodeURIComponent(escape(atob(b))));
      if (obj && typeof obj === 'object' && obj.ring) return obj;
    } catch (e) { /* ignore malformed links */ }
    return null;
  }

  let toastTimer;
  function toast(msg) {
    const box = $('#toast');
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, Math.max(2200, msg.length * 45));
  }

  function fillMaterials() {
    const sel = $('#material');
    sel.textContent = '';
    for (const m of Data.MATERIALS) sel.appendChild(new Option(t(m.name), m.id));
    sel.value = state.material;
  }

  // ---------- Init ----------
  function init() {
    I18N.init();
    try { const u = localStorage.getItem('oring.units'); if (u) U.setSystem(u); } catch (e) { /* storage unavailable */ }
    const m = location.hash.match(/#d=([\w-]+)/);
    const loaded = m && decodeState(m[1]);
    if (loaded) state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), loaded);
    else {
      selectSize(state.series, state.size);
      ensureHardware(true);
    }
    if (!state.ring) selectSize('AS568', '-214');
    fillMaterials();
    fillCsFilter();
    fillSizes();
    bindForm();
    bindToolbar();
    bindGallery();
    bindLearn();
    render();
    // jumps stop below the sticky header, which takes two rows in some languages
    const clearHeader = () => {
      const bar = $('.topbar');
      document.documentElement.style.scrollPaddingTop = (getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight + 14 : 12) + 'px';
    };
    clearHeader();
    window.addEventListener('resize', clearHeader);
    bindStages();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// Offline support: register the service worker (sw.js, next to the web manifest) so the
// calculator keeps working without a connection and can be installed as an app.
(function () {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  var local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (location.protocol !== 'https:' && !local) return;
  var link = document.querySelector('link[rel="manifest"]');
  var sw = new URL('sw.js', link ? link.href : location.href).href;
  function register() { navigator.serviceWorker.register(sw).catch(function () {}); }
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
})();

// "Install app": a toolbar button (where the browser can install directly, e.g. Chrome/Edge)
// and an "Install as an app" section on the About page with an install button or, where the
// browser has no install prompt (Safari, Firefox), short instructions. Texts in EN/DE/NL/TR/ES.
(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  var TEXT = {
    en: { title: 'Install as an app', body: 'This calculator also works offline. Install it as an app to open it in its own window from the Dock, Start menu or home screen, with or without an internet connection. Updates arrive automatically when you are online.', button: 'Install app', installed: 'You are using the installed app.', done: 'Installed. You can now open it from your apps.', mac: 'In Safari on a Mac: choose File › Add to Dock.', ios: 'On iPhone or iPad: tap Share, then Add to Home Screen.', other: 'In Chrome or Edge: click the install icon in the address bar, or open the browser menu and choose Install. In Safari on a Mac: File › Add to Dock. On iPhone or iPad: Share › Add to Home Screen.' },
    de: { title: 'Als App installieren', body: 'Dieser Rechner funktioniert auch offline. Installieren Sie ihn als App, um ihn in einem eigenen Fenster aus dem Dock, dem Startmenü oder vom Startbildschirm zu öffnen, mit oder ohne Internetverbindung. Updates kommen automatisch, sobald Sie online sind.', button: 'App installieren', installed: 'Sie verwenden die installierte App.', done: 'Installiert. Sie können sie jetzt aus Ihren Apps öffnen.', mac: 'In Safari auf dem Mac: Ablage › Zum Dock hinzufügen.', ios: 'Auf iPhone oder iPad: Teilen tippen, dann Zum Home-Bildschirm.', other: 'In Chrome oder Edge: auf das Installationssymbol in der Adressleiste klicken oder im Browsermenü Installieren wählen. In Safari auf dem Mac: Ablage › Zum Dock hinzufügen. Auf iPhone oder iPad: Teilen › Zum Home-Bildschirm.' },
    nl: { title: 'Installeren als app', body: 'Deze calculator werkt ook offline. Installeer hem als app om hem in een eigen venster te openen vanuit het Dock, het Startmenu of het beginscherm, met of zonder internetverbinding. Updates komen automatisch binnen zodra je online bent.', button: 'App installeren', installed: 'Je gebruikt de geïnstalleerde app.', done: 'Geïnstalleerd. Je kunt hem nu openen vanuit je apps.', mac: 'In Safari op een Mac: kies Archief › Voeg toe aan Dock.', ios: 'Op iPhone of iPad: tik op Deel en daarna op Zet op beginscherm.', other: 'In Chrome of Edge: klik op het installatiepictogram in de adresbalk of kies Installeren in het browsermenu. In Safari op een Mac: Archief › Voeg toe aan Dock. Op iPhone of iPad: Deel › Zet op beginscherm.' },
    tr: { title: 'Uygulama olarak yükle', body: 'Bu hesaplayıcı çevrimdışı da çalışır. Dock, Başlat menüsü veya ana ekrandan kendi penceresinde, internet bağlantısı olsun ya da olmasın açmak için uygulama olarak yükleyin. Çevrimiçi olduğunuzda güncellemeler otomatik olarak gelir.', button: 'Uygulamayı yükle', installed: 'Yüklü uygulamayı kullanıyorsunuz.', done: 'Yüklendi. Artık uygulamalarınızdan açabilirsiniz.', mac: 'Mac’te Safari’de: Dosya › Dock’a Ekle.', ios: 'iPhone veya iPad’de: Paylaş’a, ardından Ana Ekrana Ekle’ye dokunun.', other: 'Chrome veya Edge’de: adres çubuğundaki yükleme simgesine tıklayın ya da tarayıcı menüsünden Yükle’yi seçin. Mac’te Safari’de: Dosya › Dock’a Ekle. iPhone veya iPad’de: Paylaş › Ana Ekrana Ekle.' },
    es: { title: 'Instalar como aplicación', body: 'Esta calculadora también funciona sin conexión. Instálala como aplicación para abrirla en su propia ventana desde el Dock, el menú Inicio o la pantalla de inicio, con o sin conexión a internet. Las actualizaciones llegan solas cuando estás en línea.', button: 'Instalar aplicación', installed: 'Estás usando la aplicación instalada.', done: 'Instalada. Ya puedes abrirla desde tus aplicaciones.', mac: 'En Safari en un Mac: Archivo › Añadir al Dock.', ios: 'En iPhone o iPad: toca Compartir y luego Añadir a pantalla de inicio.', other: 'En Chrome o Edge: haz clic en el icono de instalación de la barra de direcciones o elige Instalar en el menú del navegador. En Safari en un Mac: Archivo › Añadir al Dock. En iPhone o iPad: Compartir › Añadir a pantalla de inicio.' }
  };
  // Toolbar order in every ehcrea calculator: … Install app, Help, About, theme.
  var ABOUT_BUTTONS = '#btnAbout, #about-open, #aboutOpen, [data-dialog="about"]';
  var HELP_BUTTONS = '#btnHelp, #help-open, #helpOpen, [data-dialog="help"]';
  var ICON = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M3 13.5h10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var prompt = null, justInstalled = false;

  function lang() { var l = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase(); return TEXT[l] ? l : 'en'; }
  function tx(k) { return TEXT[lang()][k]; }
  function installed() {
    return justInstalled || window.navigator.standalone === true ||
      (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches));
  }
  function platform() {
    var ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|OPR/.test(ua)) return 'mac';
    return 'other';
  }
  function install() {
    if (!prompt) return;
    var p = prompt; prompt = null;
    p.prompt();
    (p.userChoice || Promise.resolve({})).then(function (c) { if (c && c.outcome !== 'accepted') prompt = p; render(); });
    render();
  }

  function addStyle() {
    if (document.getElementById('pwa-install-style')) return;
    var s = document.createElement('style');
    s.id = 'pwa-install-style';
    s.textContent =
      '.pwa-install{margin:1rem 0;padding:.85rem 1rem;border:1px solid var(--border, var(--line, #c9ced6));border-radius:var(--radius, 10px)}' +
      '.pwa-install h3{margin:0 0 .4rem;font-size:1rem}.pwa-install p{margin:.35rem 0}' +
      '.pwa-install .pwa-install-cta{display:inline-flex;align-items:center;gap:.45rem;margin-top:.35rem;padding:.5rem .95rem;border:0;border-radius:999px;font:inherit;font-weight:600;cursor:pointer;background:var(--accent);color:var(--accent-ink, var(--bg, #fff))}' +
      '.pwa-install .pwa-install-cta:hover{filter:brightness(1.08)}.pwa-install .pwa-install-cta:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
      '.pwa-install-btn{display:inline-flex;align-items:center;gap:.35rem}.pwa-install-btn svg{flex:none}' +
      '@media (max-width:760px){.pwa-install-btn .pwa-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}';
    document.head.appendChild(s);
  }

  function renderToolbar() {
    var btn = document.querySelector('.pwa-install-btn');
    if (!prompt || installed()) { if (btn) btn.remove(); return; }
    var about = document.querySelector(HELP_BUTTONS) || document.querySelector(ABOUT_BUTTONS);
    if (!about) return;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = (about.className + ' pwa-install-btn').trim();
      btn.addEventListener('click', install);
      about.parentNode.insertBefore(btn, about);
    }
    if (btn.dataset.lang !== lang()) {
      btn.dataset.lang = lang();
      btn.innerHTML = ICON + '<span class="pwa-label">' + tx('button') + '</span>';
      btn.title = tx('button');
      btn.setAttribute('aria-label', tx('button'));
    }
  }

  function renderAbout() {
    var anchor = document.querySelector('.about-support');
    if (!anchor) return;
    var state = lang() + '|' + (installed() ? 'installed' : prompt ? 'prompt' : platform());
    var box = anchor.parentNode.querySelector(':scope > .pwa-install');
    if (box && box.dataset.state === state) return;
    if (!box) { box = document.createElement('section'); box.className = 'pwa-install'; anchor.parentNode.insertBefore(box, anchor); }
    box.dataset.state = state;
    var html = '<h3>' + tx('title') + '</h3><p>' + tx('body') + '</p>';
    if (installed()) html += '<p><strong>' + tx(justInstalled ? 'done' : 'installed') + '</strong></p>';
    else if (prompt) html += '<button type="button" class="pwa-install-cta">' + ICON + '<span>' + tx('button') + '</span></button>';
    else html += '<p>' + tx(platform()) + '</p>';
    box.innerHTML = html;
    var cta = box.querySelector('.pwa-install-cta');
    if (cta) cta.addEventListener('click', install);
  }

  var busy = false;
  function render() {
    if (busy) return;
    busy = true;
    try { addStyle(); renderToolbar(); renderAbout(); } finally { busy = false; }
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; render(); });
  window.addEventListener('appinstalled', function () { prompt = null; justInstalled = true; render(); });
  function start() {
    render();
    // The About content and the page language are re-rendered by the app: keep up with it.
    new MutationObserver(function () { if (!busy) render(); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang'] });
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

// Google Analytics 4 (one property and stream for all ehcrea calculators on tools.ehcrea.com)
// plus a short "Privacy" section on the About page with an off switch. Texts in EN/DE/NL/TR/ES.
// - Loads only on tools.ehcrea.com, and never when the browser sends Do Not Track / Global
//   Privacy Control or the visitor turned analytics off (localStorage "ehcrea.analytics" = "off").
// - Only origin + path is reported: ?query and #hash can hold saved inputs and share links.
// - Offline the gtag request simply fails; the service worker does not handle it.
(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  var ID = 'G-0SRRQJ1BBN', KEY = 'ehcrea.analytics';
  var TEXT = {
    en: { title: 'Privacy', body: 'This site uses Google Analytics to count visits and see which calculators are used. Only the page address is sent, without your inputs or results, which stay on your device. Advertising features are off, and Google Analytics does not store IP addresses. Analytics is skipped when your browser sends Do Not Track or Global Privacy Control.', off: 'Turn off analytics on this device', on: 'Turn analytics back on', isOff: 'Analytics is off on this device.', browser: 'Your browser asks not to be tracked, so analytics is off.' },
    de: { title: 'Datenschutz', body: 'Diese Seite verwendet Google Analytics, um Besuche zu zählen und zu sehen, welche Rechner genutzt werden. Gesendet wird nur die Seitenadresse, ohne Ihre Eingaben oder Ergebnisse; diese bleiben auf Ihrem Gerät. Werbefunktionen sind ausgeschaltet, und Google Analytics speichert keine IP-Adressen. Sendet Ihr Browser „Do Not Track“ oder „Global Privacy Control“, wird Analytics nicht geladen.', off: 'Analytics auf diesem Gerät ausschalten', on: 'Analytics wieder einschalten', isOff: 'Analytics ist auf diesem Gerät ausgeschaltet.', browser: 'Ihr Browser bittet darum, nicht verfolgt zu werden, daher ist Analytics ausgeschaltet.' },
    nl: { title: 'Privacy', body: 'Deze site gebruikt Google Analytics om bezoeken te tellen en te zien welke calculators worden gebruikt. Alleen het paginaadres wordt verstuurd, zonder je invoer of resultaten; die blijven op je apparaat. Advertentiefuncties staan uit en Google Analytics slaat geen IP-adressen op. Als je browser Do Not Track of Global Privacy Control meestuurt, wordt Analytics niet geladen.', off: 'Analytics uitzetten op dit apparaat', on: 'Analytics weer aanzetten', isOff: 'Analytics staat uit op dit apparaat.', browser: 'Je browser vraagt om niet gevolgd te worden, dus Analytics staat uit.' },
    tr: { title: 'Gizlilik', body: 'Bu site, ziyaretleri saymak ve hangi hesaplayıcıların kullanıldığını görmek için Google Analytics kullanır. Yalnızca sayfa adresi gönderilir; girdileriniz ve sonuçlarınız gönderilmez, cihazınızda kalır. Reklam özellikleri kapalıdır ve Google Analytics IP adreslerini saklamaz. Tarayıcınız Do Not Track veya Global Privacy Control gönderirse Analytics yüklenmez.', off: 'Bu cihazda analitiği kapat', on: 'Analitiği yeniden aç', isOff: 'Bu cihazda analitik kapalı.', browser: 'Tarayıcınız izlenmemeyi istediği için analitik kapalı.' },
    es: { title: 'Privacidad', body: 'Este sitio usa Google Analytics para contar visitas y ver qué calculadoras se usan. Solo se envía la dirección de la página, sin tus datos ni resultados, que se quedan en tu dispositivo. Las funciones publicitarias están desactivadas y Google Analytics no almacena direcciones IP. Si tu navegador envía Do Not Track o Global Privacy Control, Analytics no se carga.', off: 'Desactivar la analítica en este dispositivo', on: 'Volver a activar la analítica', isOff: 'La analítica está desactivada en este dispositivo.', browser: 'Tu navegador pide no ser rastreado, así que la analítica está desactivada.' }
  };
  function lang() { var l = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase(); return TEXT[l] ? l : 'en'; }
  function tx(k) { return TEXT[lang()][k]; }
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }
  function browserOptOut() { return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1'; }
  function url() { return location.origin + location.pathname; }

  var loaded = false, lastPath = null;
  function pageView() {
    if (!loaded || window['ga-disable-' + ID] || location.pathname === lastPath) return;
    lastPath = location.pathname;
    window.gtag('set', { page_location: url() });
    window.gtag('event', 'page_view', { page_location: url(), page_title: document.title });
  }
  function load() {
    if (loaded || location.hostname !== 'tools.ehcrea.com' || stored() === 'off' || browserOptOut()) return;
    loaded = true;
    window['ga-disable-' + ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ID, { send_page_view: false, page_location: url(), allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
    // The apps move between calculator pages with history.pushState/replaceState.
    ['pushState', 'replaceState'].forEach(function (m) {
      var orig = history[m];
      if (typeof orig !== 'function') return;
      history[m] = function () { var r = orig.apply(this, arguments); setTimeout(pageView, 0); return r; };
    });
    window.addEventListener('popstate', pageView);
    pageView();
  }
  function setOff(off) {
    store(off ? 'off' : null);
    window['ga-disable-' + ID] = off;
    if (!off) { if (loaded) { lastPath = null; pageView(); } else load(); }
    render();
  }

  function addStyle() {
    if (document.getElementById('privacy-note-style')) return;
    var s = document.createElement('style');
    s.id = 'privacy-note-style';
    s.textContent =
      '.privacy-note{margin:1rem 0;padding:.85rem 1rem;border:1px solid var(--border, var(--line, #c9ced6));border-radius:var(--radius, 10px)}' +
      '.privacy-note h3{margin:0 0 .4rem;font-size:1rem}.privacy-note p{margin:.35rem 0}' +
      '.privacy-note .privacy-toggle{margin-top:.25rem;padding:.4rem .85rem;border:1px solid var(--border-strong, var(--border, var(--line, #8a929e)));border-radius:999px;font:inherit;cursor:pointer;background:transparent;color:inherit}' +
      '.privacy-note .privacy-toggle:focus-visible{outline:2px solid var(--accent);outline-offset:2px}';
    document.head.appendChild(s);
  }
  function render() {
    var anchor = document.querySelector('.about-support');
    if (!anchor) return;
    var off = stored() === 'off', browser = browserOptOut();
    var state = lang() + '|' + (browser ? 'browser' : off ? 'off' : 'on');
    var box = anchor.parentNode.querySelector(':scope > .privacy-note');
    if (box && box.dataset.state === state) return;
    addStyle();
    if (!box) { box = document.createElement('section'); box.className = 'privacy-note'; anchor.parentNode.insertBefore(box, anchor.nextSibling); }
    box.dataset.state = state;
    var html = '<h3>' + tx('title') + '</h3><p>' + tx('body') + '</p>';
    if (browser) html += '<p>' + tx('browser') + '</p>';
    else html += (off ? '<p>' + tx('isOff') + '</p>' : '') + '<button type="button" class="privacy-toggle">' + tx(off ? 'on' : 'off') + '</button>';
    box.innerHTML = html;
    var btn = box.querySelector('.privacy-toggle');
    if (btn) btn.addEventListener('click', function () { setOff(!off); var b = box.querySelector('.privacy-toggle'); if (b) b.focus(); });
  }
  function start() {
    load();
    render();
    new MutationObserver(render).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
