// palette.js — inferno LUT as a 256x1 RGBA texture (matplotlib colormaps['inferno'], pixel-identical)
(function (global) {
  'use strict';

  function makeLUTTexture(gl, entries) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // 256 entries wide, 1 row; alpha = 255
    const data = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
      data[i * 4 + 0] = entries[i][0];
      data[i * 4 + 1] = entries[i][1];
      data[i * 4 + 2] = entries[i][2];
      data[i * 4 + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return tex;
  }

  global.Palette = { makeLUTTexture: makeLUTTexture };
})(typeof window !== 'undefined' ? window : this);
