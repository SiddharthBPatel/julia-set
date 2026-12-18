# Plan: Interactive Julia Set website

Derived from `julia_set.ipynb` in the working directory. Confirmed decisions (user-approved):

- **Framework:** static site + WebGL, zero dependencies, no build step. Math runs in the browser; the Python notebook stays as the math reference (its unvectorized loops take minutes per render at sz=3000 — too slow for live sliders).
- **Scope:** Julia set + Mandelbrot set (click a Mandelbrot point → picks c → Julia updates).
- **Interactivity:** sliders + mouse pan/zoom.

## Files to create

```
julia-site/
├── index.html        # two panels (Julia | Mandelbrot) + slider controls
├── css/style.css     # dark theme
└── js/
    ├── fractal.js    # shared: WebGL1 setup, fullscreen quad, uniform pipeline, rAF render loop w/ dirty flag
    ├── julia.js      # Julia fragment shader + viewport (pan/zoom state)
    ├── mandelbrot.js # Mandelbrot fragment shader + viewport
    ├── palette.js    # 256-entry inferno LUT sampled from matplotlib (pixel-identical to notebook)
    └── main.js       # slider wiring, click → c, header readout
```

## Shader math — faithful port of the notebook

- Per fragment: `z ← z² + c`, record the first iteration `i` where `|z| > R` (R = 2, as in `julia_set_quad`); pixels that never escape stay 0 → inferno[0] (dark), exactly like `z_space` in the notebook.
- Complex square in shader: `z² = (x²−y², 2xy)`.
- Escape test via `|z|² > R²` (no sqrt, same result).
- Color: `log(1 + i)` normalized → inferno 1D LUT texture (replicates `norm="log"` + `cmap="inferno"`).
- Julia defaults: `x ∈ [-2, 2]`, `y ∈ [-1.5, 1.5]`. Mandelbrot (notebook cell 4): `x ∈ [-2, 1]`, `y ∈ [-1.5, 1.5]`.

## Controls

| Control | Behavior |
|---|---|
| c real slider | −2 … 2, step 0.0001, default 0.34 |
| c imag slider | −2 … 2, step 0.0001, default 0.51 |
| max iterations slider | 10 … 1000, default 1000 |
| Mouse drag (either canvas) | pan view |
| Scroll wheel | zoom at cursor |
| Click Mandelbrot | sets c → both sliders + Julia update |
| Header | shows `c = 0.3400 + 0.5100i` (matches notebook title style) |

## Implementation notes

- WebGL1 / GLSL ES 100 for maximum browser compatibility; one program per fractal.
- Canvas sized by `devicePixelRatio` (cap at 2× for fill rate).
- Single rAF loop; render only when a dirty flag is set (max one render per frame → instant slider response).

## Verification

1. Open with defaults (c = 0.34 + 0.51j) and visually compare against the notebook's rendered image — should be near-identical.
2. Spot-check a known Mandelbrot click (e.g. −0.4 + 0.6i) produces a sensible Julia set.
3. Verify sliders at extremes (±2) and max-iter=10 render without artifacts.

## Running / hosting

- Local: `cd julia-site && python3 -m http.server 8000` (or open `index.html` directly — works from `file://`).
- Hosting: static — GitHub Pages, Netlify, or any static file host.
