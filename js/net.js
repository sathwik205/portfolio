/* A tiny convolutional network runner.
 * Runs FloraVision's trained corn model (four separable convolutions and a softmax)
 * in plain JavaScript and keeps every layer's output so the page can show it.
 * Tested against the Keras reference scores exported with the model.
 */
(function (root) {
  "use strict";
  function decode(base64) {
    const text = atob(base64);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes.buffer;
  }

  class LeafNet {
    constructor(pack) {
      const all = new Float32Array(decode(pack.weights));
      let at = 0;
      this.w = pack.shapes.map((shape) => {
        const size = shape.reduce((a, b) => a * b, 1);
        at += size;
        return all.subarray(at - size, at);
      });
      this.labels = pack.labels;
      this.blocks = [
        { size: 128, from: 3, to: 24 },
        { size: 64, from: 24, to: 48 },
        { size: 32, from: 48, to: 96 },
        { size: 16, from: 96, to: 128 },
      ];
      for (const b of this.blocks) {
        b.mid = new Float32Array(b.from);
        b.full = new Float32Array(b.size * b.size * b.to);
        b.out = new Float32Array((b.size / 2) * (b.size / 2) * b.to);
      }
    }

    /** input: Float32Array of 128 x 128 x 3 values between 0 and 1. */
    run(input) {
      let x = input;
      this.blocks.forEach((b, k) => {
        this.convolve(x, b, this.w[k * 3], this.w[k * 3 + 1], this.w[k * 3 + 2]);
        x = b.out;
      });
      const channels = 128;
      const mean = new Float32Array(channels);
      for (let i = 0; i < x.length; i++) mean[i % channels] += x[i];
      const kernel = this.w[12];
      const bias = this.w[13];
      const count = bias.length;
      const scores = Array.from(bias);
      for (let c = 0; c < channels; c++)
        for (let k = 0; k < count; k++) scores[k] += (mean[c] / 64) * kernel[c * count + k];
      const top = Math.max(...scores);
      const exp = scores.map((s) => Math.exp(s - top));
      const sum = exp.reduce((a, b) => a + b, 0);
      this.scores = exp.map((e) => e / sum);
      return this.scores;
    }

    convolve(x, b, depth, point, bias) {
      const { size, from, to, mid, full, out } = b;
      for (let r = 0; r < size; r++)
        for (let c = 0; c < size; c++) {
          mid.fill(0);
          for (let kr = 0; kr < 3; kr++) {
            const y = r + kr - 1;
            if (y < 0 || y >= size) continue;
            for (let kc = 0; kc < 3; kc++) {
              const z = c + kc - 1;
              if (z < 0 || z >= size) continue;
              const xi = (y * size + z) * from;
              const wi = (kr * 3 + kc) * from;
              for (let d = 0; d < from; d++) mid[d] += x[xi + d] * depth[wi + d];
            }
          }
          const o = (r * size + c) * to;
          for (let k = 0; k < to; k++) full[o + k] = bias[k];
          for (let d = 0; d < from; d++) {
            const m = mid[d];
            if (m === 0) continue;
            const pi = d * to;
            for (let k = 0; k < to; k++) full[o + k] += m * point[pi + k];
          }
        }
      const half = size / 2;
      for (let r = 0; r < half; r++)
        for (let c = 0; c < half; c++)
          for (let k = 0; k < to; k++) {
            const o = (r * 2 * size + c * 2) * to + k;
            const down = size * to;
            out[(r * half + c) * to + k] = Math.max(
              0,
              full[o],
              full[o + to],
              full[o + down],
              full[o + down + to],
            );
          }
    }
  }

  LeafNet.decode = decode;
  root.LeafNet = LeafNet;
  if (typeof module !== "undefined") module.exports = LeafNet;
})(typeof window === "undefined" ? globalThis : window);
