// mandelbrot.js — Mandelbrot set fragment shader (faithful port of mandelbrot from julia_set.ipynb)
// Per fragment: z starts at 0, c = fragment position; z <- z^2 + c.
// Same escape/iteration/color scheme as the Julia shader.
(function (global) {
  'use strict';

  const FRAG_SRC = `
    precision highp float;
    uniform vec2 uRes;
    uniform vec2 uCenter;
    uniform float uHalfW;
    uniform float uHalfH;
    uniform int uMaxIter;
    uniform vec2 uC; // unused, present for uniform pipeline compatibility
    uniform sampler2D uLUT;

    const float R2 = 4.0; // R = 2, escape test via |z|^2 > R^2

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes; // 0..1, y up
      vec2 c = vec2(
        uCenter.x + (uv.x - 0.5) * 2.0 * uHalfW,
        uCenter.y + (uv.y - 0.5) * 2.0 * uHalfH
      );

      vec2 z = vec2(0.0, 0.0);
      int i = 0;
      for (int n = 1; n < 4096; n++) {
        if (n >= uMaxIter) break;
        float x = z.x * z.x - z.y * z.y + c.x;
        float y = 2.0 * z.x * z.y + c.y;
        z = vec2(x, y);
        if (dot(z, z) > R2) {
          i = n;
          break;
        }
      }

      float t = i == 0 ? 0.0 : log(1.0 + float(i)) / log(1.0 + float(uMaxIter));
      gl_FragColor = vec4(texture2D(uLUT, vec2(t, 0.5)).rgb, 1.0);
    }
  `;

  const DEFAULT_VIEWPORT = { x: -0.5, y: 0, halfW: 1.5, halfH: 1.5 }; // x in [-2,1], y in [-1.5,1.5]

  function createMandelbrot(canvas) {
    return new global.Fractal(canvas, FRAG_SRC, Object.assign({}, DEFAULT_VIEWPORT));
  }

  global.Mandelbrot = { create: createMandelbrot, DEFAULT_VIEWPORT: DEFAULT_VIEWPORT };
})(typeof window !== 'undefined' ? window : this);
