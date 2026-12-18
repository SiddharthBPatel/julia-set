// main.js — wires up sliders, pointer interactions, and the c readout.
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const cReal = $('cRe');
  const cImag = $('cIm');
  const maxIter = $('maxIter');
  const cRealVal = $('cReVal');
  const cImagVal = $('cImVal');
  const maxIterVal = $('maxIterVal');
  const cLive = $('cLive');
  const cMarker = $('cMarker');
  const toggleControls = $('toggleControls');
  const controlsBody = $('controlsBody');
  const toggleLabel = toggleControls.querySelector('.toggle-label');
  const resetView = $('resetView');
  const paletteBtn = $('paletteBtn');
  const paletteMenu = $('paletteMenu');
  const paletteSwatch = $('paletteSwatch');
  const paletteLabel = $('paletteLabel');
  const playCardioid = $('playCardioid');
  const playLabel = $('playLabel');
  const playSpeed = $('playSpeed');
  const playSpeedVal = $('playSpeedVal');

  const julia = Julia.create($('julia'));
  const mandelbrot = Mandelbrot.create($('mandelbrot'));

  // Each fractal needs its own LUT bound to its own GL context (textures are per-context);
  // applyPalette() rebuilds both textures whenever the user switches palettes.
  new RenderLoop([julia, mandelbrot]);

  // --- c readout ---
  function fmt(v) {
    return v.toFixed(4);
  }
  function updateReadout() {
    const re = parseFloat(cReal.value);
    const im = parseFloat(cImag.value);
    const text = 'c = ' + fmt(re) + ' ' + (im < 0 ? '-' : '+') + ' ' + Math.abs(im).toFixed(4) + 'i';
    cLive.textContent = text;
    // Sync the editable fields from the sliders, but never clobber a field the
    // user is actively typing into (that field updates itself).
    if (document.activeElement !== cRealVal) cRealVal.value = fmt(re);
    if (document.activeElement !== cImagVal) cImagVal.value = fmt(im);
    if (document.activeElement !== maxIterVal) maxIterVal.value = maxIter.value;
    positionCMarker();
  }

  function applyC() {
    julia.c = [parseFloat(cReal.value), parseFloat(cImag.value)];
    julia.dirty = true;
  }

  function applyMaxIter() {
    const n = parseInt(maxIter.value, 10);
    julia.maxIter = n;
    mandelbrot.maxIter = n;
    julia.dirty = true;
    mandelbrot.dirty = true;
  }

  cReal.addEventListener('input', () => { stopPlayback(); updateReadout(); applyC(); });
  cImag.addEventListener('input', () => { stopPlayback(); updateReadout(); applyC(); });
  maxIter.addEventListener('input', () => { stopPlayback(); updateReadout(); applyMaxIter(); });

  // --- typeable value fields: typing updates the slider -> fractal live;
  //     blur clamps + formats. Empty/invalid input is ignored until valid. ---
  function bindTypeableField(valInput, slider, min, max, apply, format) {
    valInput.addEventListener('input', () => {
      stopPlayback();
      const v = parseFloat(valInput.value);
      if (!Number.isFinite(v)) return; // partial or empty input: wait
      slider.value = String(Math.max(min, Math.min(max, v)));
      apply();
      updateReadout();
    });
    valInput.addEventListener('blur', () => {
      let v = parseFloat(valInput.value);
      if (!Number.isFinite(v)) v = parseFloat(slider.value); // empty/invalid: restore
      slider.value = String(Math.max(min, Math.min(max, v)));
      valInput.value = format(parseFloat(slider.value)); // read back after range snapping
      apply();
      updateReadout();
    });
  }

  bindTypeableField(cRealVal, cReal, -2, 2, applyC, (v) => v.toFixed(4));
  bindTypeableField(cImagVal, cImag, -2, 2, applyC, (v) => v.toFixed(4));
  bindTypeableField(maxIterVal, maxIter, 50, 3000, applyMaxIter, (v) => String(Math.round(v)));

  // --- pointer interactions: drag = pan, wheel = zoom at cursor ---
  function attachPointer(fractal, onViewChange) {
    const canvas = fractal.canvas;
    let dragging = false;
    let lastX = 0, lastY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      stopPlayback();
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dxPx = e.clientX - lastX;
      const dyPx = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const dxComplex = (dxPx * dpr / canvas.width) * 2 * fractal.viewport.halfW;
      const dyComplex = -(dyPx * dpr / canvas.height) * 2 * fractal.viewport.halfH;
      fractal.pan(-dxComplex, -dyComplex);
      if (onViewChange) onViewChange();
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      canvas.releasePointerCapture(e.pointerId);
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = Math.exp(e.deltaY * 0.001);
      fractal.zoomAt(e.clientX, e.clientY, factor);
      if (onViewChange) onViewChange();
    }, { passive: false });
  }

  attachPointer(julia);
  attachPointer(mandelbrot, positionCMarker);

  // --- click Mandelbrot -> sets c -> Julia updates ---
  let downPos = null;
  let downTime = 0;
  mandelbrot.canvas.addEventListener('pointerdown', (e) => {
    downPos = [e.clientX, e.clientY];
    downTime = performance.now();
  });
  mandelbrot.canvas.addEventListener('pointerup', (e) => {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
    const dt = performance.now() - downTime;
    downPos = null;
    // Treat as a click if barely moved and quick.
    if (moved < 4 && dt < 400) {
      const [x, y] = mandelbrot.screenToComplex(e.clientX, e.clientY);
      cReal.value = Math.max(-2, Math.min(2, x));
      cImag.value = Math.max(-2, Math.min(2, y));
      updateReadout();
      applyC();
    }
  });

  // --- c marker overlay: shows where the current c sits on the Mandelbrot set ---
  function positionCMarker() {
    const vp = mandelbrot.viewport;
    const re = parseFloat(cReal.value);
    const im = parseFloat(cImag.value);
    const rect = mandelbrot.canvas.getBoundingClientRect();
    // Inverse of Fractal.screenToComplex: canvas spans [vp.x - halfW, vp.x + halfW] in x.
    const xFrac = (re - vp.x) / (2 * vp.halfW) + 0.5;
    const yFrac = 0.5 + (vp.y - im) / (2 * vp.halfH); // screen y grows down, complex y grows up
    const inView = xFrac >= 0 && xFrac <= 1 && yFrac >= 0 && yFrac <= 1;
    cMarker.style.display = inView ? '' : 'none';
    if (inView) {
      cMarker.style.left = (xFrac * rect.width) + 'px';
      cMarker.style.top = (yFrac * rect.height) + 'px';
    }
  }

  global.addEventListener('resize', positionCMarker);

  // --- collapsible parameter controls (hidden by default) ---
  toggleControls.addEventListener('click', () => {
    const willOpen = controlsBody.hidden;
    controlsBody.hidden = !willOpen;
    toggleControls.setAttribute('aria-expanded', String(willOpen));
    toggleLabel.textContent = willOpen
      ? 'Hide parameter controls'
      : 'Show parameter controls (re, im, iterations)';
  });

  // --- reset view: return both plots to their default zoom/pan ---
  function resetViewport(fractal, def) {
    fractal.viewport.x = def.x;
    fractal.viewport.y = def.y;
    fractal.viewport.halfW = def.halfW;
    fractal.viewport.halfH = def.halfH;
    fractal.dirty = true;
  }

  resetView.addEventListener('click', () => {
    resetViewport(julia, Julia.DEFAULT_VIEWPORT);
    resetViewport(mandelbrot, Mandelbrot.DEFAULT_VIEWPORT);
    positionCMarker();
  });

  // --- cardioid boundary playback: animate c around the main cardioid ---
  // c(θ) = e^{iθ}/2 − e^{2iθ}/4, so θ = 0 sits at the cusp (c = 0.25).
  // The whole loop is scaled radially by PATH_SCALE: nudging the path just off
  // the exact boundary pushes c through slightly richer parameter values,
  // which yields noticeably more flowery Julia sets along the loop.
  const PATH_SCALE = 1.02;
  const LOOP_SECONDS = 360; // one full loop at 1× speed (6 minutes)
  let theta = 0;
  let playing = false;
  let lastT = 0;
  let rafId = 0;

  function cardioidC(t) {
    const re = Math.cos(t) / 2 - Math.cos(2 * t) / 4;
    const im = Math.sin(t) / 2 - Math.sin(2 * t) / 4;
    return [re * PATH_SCALE, im * PATH_SCALE];
  }

  function tick(t) {
    if (!playing) return;
    const dt = Math.min(Math.max(t - lastT, 0) / 1000, 0.1); // clamp: tab-switch spike guard
    lastT = t;
    theta = (theta + dt * parseFloat(playSpeed.value) * 2 * Math.PI / LOOP_SECONDS) % (2 * Math.PI);
    const [re, im] = cardioidC(theta);
    cReal.value = String(re); // slider step 0.0001 quantization is invisible
    cImag.value = String(im);
    updateReadout();          // syncs cLive text, numeric fields, c-marker
    applyC();                 // pushes c into the Julia shader
    rafId = requestAnimationFrame(tick);
  }

  function startPlayback() {
    if (playing) return;
    playing = true;
    playLabel.textContent = '\u23F8 Pause';
    playCardioid.setAttribute('aria-pressed', 'true');
    playCardioid.classList.add('playing');
    lastT = performance.now(); // resume is continuous: θ picks up where it paused
    rafId = requestAnimationFrame(tick);
  }

  function stopPlayback() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(rafId);
    playLabel.textContent = '\u25B6 Play cardioid';
    playCardioid.setAttribute('aria-pressed', 'false');
    playCardioid.classList.remove('playing');
  }

  playCardioid.addEventListener('click', () => {
    if (playing) stopPlayback();
    else startPlayback();
  });

  // Speed is a playback control, not a c control: updating it never stops playback.
  playSpeed.addEventListener('input', () => {
    playSpeedVal.textContent = parseFloat(playSpeed.value) + '\u00D7';
  });

  // --- palette picker ---
  // Builds a compact CSS gradient from a 256-entry LUT (16 sampled stops).
  function gradientCSS(entries) {
    const stops = [];
    const n = 16;
    for (let s = 0; s < n; s++) {
      const e = entries[Math.round(s * 255 / (n - 1))];
      stops.push('rgb(' + e[0] + ',' + e[1] + ',' + e[2] + ') ' + (s / (n - 1) * 100).toFixed(1) + '%');
    }
    return 'linear-gradient(to right, ' + stops.join(', ') + ')';
  }

  // Swap in a new LUT for one fractal, freeing the old texture on its GL context.
  function setPaletteTexture(fractal, entries) {
    const old = fractal.lut;
    fractal.lut = Palette.makeLUTTexture(fractal.gl, entries);
    if (old) fractal.gl.deleteTexture(old);
    fractal.dirty = true;
  }

  function applyPalette(p) {
    setPaletteTexture(julia, p.data);
    setPaletteTexture(mandelbrot, p.data);
    paletteLabel.textContent = 'Palette: ' + p.name;
    paletteSwatch.style.background = gradientCSS(p.data);
    for (const opt of paletteMenu.children) {
      opt.classList.toggle('active', opt.dataset.paletteId === p.id);
    }
  }

  function buildPaletteMenu() {
    for (const p of PALETTE_LIST) {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'palette-option';
      opt.dataset.paletteId = p.id;
      const sw = document.createElement('span');
      sw.className = 'palette-option-swatch';
      sw.style.background = gradientCSS(p.data);
      const label = document.createElement('span');
      label.textContent = p.name;
      opt.appendChild(sw);
      opt.appendChild(label);
      opt.addEventListener('click', () => {
        applyPalette(p);
        closePaletteMenu();
      });
      paletteMenu.appendChild(opt);
    }
  }

  function openPaletteMenu() {
    paletteMenu.hidden = false;
    paletteBtn.setAttribute('aria-expanded', 'true');
  }

  function closePaletteMenu() {
    paletteMenu.hidden = true;
    paletteBtn.setAttribute('aria-expanded', 'false');
  }

  paletteBtn.addEventListener('click', () => {
    if (paletteMenu.hidden) openPaletteMenu();
    else closePaletteMenu();
  });

  document.addEventListener('click', (e) => {
    if (!paletteMenu.hidden && !e.target.closest('.palette-picker')) closePaletteMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !paletteMenu.hidden) closePaletteMenu();
  });

  // --- init ---
  buildPaletteMenu();
  applyPalette(PALETTE_LIST[0]); // inferno is the default palette
  applyC();
  applyMaxIter();
  updateReadout();
})(typeof window !== 'undefined' ? window : this);
