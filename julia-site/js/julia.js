// julia.js — Julia set view: picks the shared escape-time shader + default viewport.
// The fragment shader itself lives in fractal.js (shared with mandelbrot.js): both are the
// same iteration z <- z^2 + c. The Julia variant initializes z to the fragment's complex
// coordinate and uses the constant c = uC (driven by the c sliders).
// Per fragment: record first i in 1..maxIter where |z| > R (R = 2). Never-escape pixels
// stay 0 -> palette[0]. Color = log(1 + i) normalized, sampled in the LUT.
(function (global) {
  'use strict';

  const FRAG_SRC = global.FractalShaders.julia;

  const DEFAULT_VIEWPORT = { x: 0, y: 0, halfW: 2, halfH: 1.5 }; // x in [-2,2], y in [-1.5,1.5]

  function createJulia(canvas) {
    return new global.Fractal(canvas, FRAG_SRC, Object.assign({}, DEFAULT_VIEWPORT));
  }

  global.Julia = { create: createJulia, DEFAULT_VIEWPORT: DEFAULT_VIEWPORT };
})(typeof window !== 'undefined' ? window : this);
