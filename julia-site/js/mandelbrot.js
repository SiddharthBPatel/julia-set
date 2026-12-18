// mandelbrot.js — Mandelbrot set view: picks the shared escape-time shader + default viewport.
// The fragment shader itself lives in fractal.js (shared with julia.js): both are the same
// iteration z <- z^2 + c. The Mandelbrot variant initializes z to the origin and uses
// c = the fragment's complex coordinate, so it needs no uC uniform.
// Per fragment: record first i in 1..maxIter where |z| > R (R = 2). Never-escape pixels
// stay 0 -> palette[0]. Color = log(1 + i) normalized, sampled in the LUT.
(function (global) {
  'use strict';

  const FRAG_SRC = global.FractalShaders.mandelbrot;

  const DEFAULT_VIEWPORT = { x: -0.5, y: 0, halfW: 1.5, halfH: 1.5 }; // x in [-2,1], y in [-1.5,1.5]

  function createMandelbrot(canvas) {
    return new global.Fractal(canvas, FRAG_SRC, Object.assign({}, DEFAULT_VIEWPORT));
  }

  global.Mandelbrot = { create: createMandelbrot, DEFAULT_VIEWPORT: DEFAULT_VIEWPORT };
})(typeof window !== 'undefined' ? window : this);
