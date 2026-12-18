// julia.js — Julia set fragment shader (faithful port of julia_set_quad from julia_set.ipynb)
// Per fragment: z <- z^2 + c, record first i in 1..maxIter where |z| > R (R = 2).
// Never-escape pixels stay 0 -> inferno[0]. Color = log(1 + i) normalized, sampled in the LUT.
(function (global) {
  'use strict';

  const FRAG_SRC = `
    precision highp float;
    uniform vec2 uRes;
    uniform vec2 uCenter;
    uniform float uHalfW;
    uniform float uHalfH;
    uniform int uMaxIter;
    uniform vec2 uC;
    uniform sampler2D uLUT;

    const float R2 = 4.0; // R = 2, escape test via |z|^2 > R^2 (no sqrt, same result)

    void main() {
      // Fragment pixel center -> complex plane.
      // uCenter is the viewport center; note the viewport keeps its aspect via halfW/halfH.
      vec2 uv = gl_FragCoord.xy / uRes; // 0..1, y up
      vec2 z = vec2(
        uCenter.x + (uv.x - 0.5) * 2.0 * uHalfW,
        uCenter.y + (uv.y - 0.5) * 2.0 * uHalfH
      );

      int i = 0;
      for (int n = 1; n < 4096; n++) {
        if (n >= uMaxIter) break;
        // z^2 = (x^2 - y^2, 2xy), then + c
        float x = z.x * z.x - z.y * z.y + uC.x;
        float y = 2.0 * z.x * z.y + uC.y;
        z = vec2(x, y);
        if (dot(z, z) > R2) {
          i = n;
          break;
        }
      }

      // norm="log": log(1 + i) / log(1 + maxIter)
      float t = i == 0 ? 0.0 : log(1.0 + float(i)) / log(1.0 + float(uMaxIter));
      gl_FragColor = vec4(texture2D(uLUT, vec2(t, 0.5)).rgb, 1.0);
    }
  `;

  const DEFAULT_VIEWPORT = { x: 0, y: 0, halfW: 2, halfH: 1.5 }; // x in [-2,2], y in [-1.5,1.5]

  function createJulia(canvas) {
    return new global.Fractal(canvas, FRAG_SRC, Object.assign({}, DEFAULT_VIEWPORT));
  }

  global.Julia = { create: createJulia, DEFAULT_VIEWPORT: DEFAULT_VIEWPORT };
})(typeof window !== 'undefined' ? window : this);
