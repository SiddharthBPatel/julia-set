// fractal.js — shared WebGL1 machinery: context, fullscreen quad, uniform pipeline, rAF render loop
(function (global) {
  'use strict';

  const VERT_SRC = `
    attribute vec2 aPos;
    void main() {
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error('Shader compile error: ' + gl.getShaderInfoLog(sh) + '\n' + src);
    }
    return sh;
  }

  function makeProgram(gl, vertSrc, fragSrc, attribs, uniforms) {
    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vertSrc));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
    }
    const a = {};
    for (const name of attribs) a[name] = gl.getAttribLocation(prog, name);
    const u = {};
    for (const name of uniforms) u[name] = gl.getUniformLocation(prog, name);
    return { program: prog, attribs: a, uniforms: u };
  }

  function makeQuad(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    return buf;
  }

  // Fractal: renders one fractal into a canvas with a complex-plane viewport.
  // fragSrc must declare:
  //   precision highp float;
  //   uniform vec2 uRes; uniform vec2 uCenter; uniform float uHalfW; uniform float uHalfH;
  //   uniform int uMaxIter; uniform vec2 uC; uniform sampler2D uLUT;
  // and compute color from the fragment's complex coordinate z0.
  // lut is assigned after construction (it must be created on this fractal's own GL context).
  class Fractal {
    constructor(canvas, fragSrc, viewport) {
      this.canvas = canvas;
      const attrs = { webgl: true, antialias: false, depth: false, stencil: false, alpha: false, preserveDrawingBuffer: false };
      const gl = canvas.getContext('webgl', attrs);
      if (!gl) throw new Error('WebGL not supported');
      this.gl = gl;
      this.viewport = viewport; // { x, y, halfW, halfH }
      this.lut = null;
      this.program = makeProgram(gl, VERT_SRC, fragSrc,
        ['aPos'], ['uRes', 'uCenter', 'uHalfW', 'uHalfH', 'uMaxIter', 'uC', 'uLUT']);
      this.quad = makeQuad(gl);
      this.maxIter = 1000;
      this.c = [0, 0];
      this.dirty = true;
      this._onResize = () => this.resize();
      this.resize();
      global.addEventListener('resize', this._onResize);
    }

    resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.dirty = true;
      }
    }

    // Map a CSS pixel position (px, py in canvas client coords) to the complex plane.
    screenToComplex(px, py) {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const sx = (px - rect.left) * dpr;
      const sy = (py - rect.top) * dpr;
      const v = this.viewport;
      const x = v.x + (sx / this.canvas.width - 0.5) * 2 * v.halfW;
      const y = v.y - (sy / this.canvas.height - 0.5) * 2 * v.halfH;
      return [x, y];
    }

    // Pan by a complex-plane delta.
    pan(dxComplex, dyComplex) {
      this.viewport.x += dxComplex;
      this.viewport.y += dyComplex;
      this.dirty = true;
    }

    // Zoom at a CSS pixel position, factor < 1 zooms in.
    zoomAt(px, py, factor) {
      const [cx, cy] = this.screenToComplex(px, py);
      const v = this.viewport;
      v.x = cx + (v.x - cx) * factor;
      v.y = cy + (v.y - cy) * factor;
      v.halfW *= factor;
      v.halfH *= factor;
      this.dirty = true;
    }

    render() {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(this.program.attribs.aPos);
      gl.vertexAttribPointer(this.program.attribs.aPos, 2, gl.FLOAT, false, 0, 0);
      const v = this.viewport;
      gl.uniform2f(this.program.uniforms.uRes, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.program.uniforms.uCenter, v.x, v.y);
      gl.uniform1f(this.program.uniforms.uHalfW, v.halfW);
      gl.uniform1f(this.program.uniforms.uHalfH, v.halfH);
      gl.uniform1i(this.program.uniforms.uMaxIter, this.maxIter);
      gl.uniform2f(this.program.uniforms.uC, this.c[0], this.c[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.lut);
      if (this.lut) gl.uniform1i(this.program.uniforms.uLUT, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    destroy() {
      global.removeEventListener('resize', this._onResize);
    }
  }

  // Single rAF loop; renders each fractal only when its dirty flag is set.
  class RenderLoop {
    constructor(fractals) {
      this.fractals = fractals;
      const tick = () => {
        for (const f of fractals) {
          if (f.dirty) {
            f.dirty = false;
            f.render();
          }
        }
        global.requestAnimationFrame(tick);
      };
      global.requestAnimationFrame(tick);
    }
  }

  global.Fractal = Fractal;
  global.RenderLoop = RenderLoop;
})(typeof window !== 'undefined' ? window : this);
