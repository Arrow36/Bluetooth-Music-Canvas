/*
 * apple-like-waves spectrum analyzer and canvas renderer.
 * Source: https://github.com/kmgcc/apple-like-waves/tree/a9599c679a7e29429a1fcc556285d9e80b4f77a1/web/packages
 * Local change: SpectrumAnalyzer accepts a 1024- or 2048-point windowSize and shares it
 * between the ring buffer, Hann/FFT window, and frequency-bin spacing; default 2048.
 * Transpiled to ES5 with TypeScript 5.7.3 and bundled as an IIFE with esbuild 0.27.3.

MIT License

Copyright (c) 2026 apple-like-waves contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/
var Alwave = (function() {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = function(target, all) {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = function(to, from, except, desc) {
    if (from && typeof from === "object" || typeof from === "function")
      for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
        key = keys[i];
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: function(k) {
            return from[k];
          }.bind(null, key), enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
    return to;
  };
  var __toCommonJS = function(mod) {
    return __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  };

  // alwave-full/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    AlwaveCanvasRenderer: function() {
      return AlwaveCanvasRenderer;
    },
    createSpectrumAnalyzer: function() {
      return createSpectrumAnalyzer;
    }
  });

  // alwave-full/core/src/band-layout.js
  var BandLayout = (
    /** @class */
    (function() {
      function BandLayout2(edges, parent, binWidth) {
        if (binWidth === void 0) {
          binWidth = 0;
        }
        this.edges = edges;
        this.parent = parent !== null && parent !== void 0 ? parent : Array.from({ length: Math.max(0, edges.length - 1) }, function(_, i) {
          return i;
        });
        this.binWidth = binWidth;
      }
      Object.defineProperty(BandLayout2.prototype, "count", {
        get: function() {
          return Math.max(0, this.edges.length - 1);
        },
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(BandLayout2.prototype, "centres", {
        get: function() {
          var res = new Array(this.count);
          for (var i = 0; i < this.count; i++) {
            res[i] = Math.sqrt(this.edges[i] * this.edges[i + 1]);
          }
          return res;
        },
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(BandLayout2.prototype, "widths", {
        get: function() {
          var res = new Array(this.count);
          for (var i = 0; i < this.count; i++) {
            res[i] = this.edges[i + 1] - this.edges[i];
          }
          return res;
        },
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(BandLayout2.prototype, "octaves", {
        get: function() {
          var res = new Array(this.count);
          for (var i = 0; i < this.count; i++) {
            res[i] = Math.log2(this.edges[i + 1] / this.edges[i]);
          }
          return res;
        },
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(BandLayout2.prototype, "densityScale", {
        get: function() {
          var res = new Array(this.count);
          var defaultBase = BandLayout2.defaultBaseEdges;
          for (var i = 0; i < this.count; i++) {
            var p = Math.min(Math.max(this.parent[i], 0), 5);
            if (this.binWidth <= 0) {
              var pw = defaultBase[p + 1] - defaultBase[p];
              res[i] = pw / this.widths[i];
            } else {
              var selfBins = this.binCount(this.edges[i], this.edges[i + 1]);
              var parentLo = p === 0 ? this.edges[0] : defaultBase[p];
              var parentBins = this.binCount(parentLo, defaultBase[p + 1]);
              res[i] = parentBins / selfBins;
            }
          }
          return res;
        },
        enumerable: false,
        configurable: true
      });
      BandLayout2.prototype.binCount = function(lo, hi) {
        if (this.binWidth <= 0)
          return 1;
        var first = Math.ceil(lo / this.binWidth);
        var last = Math.ceil(hi / this.binWidth);
        return Math.max(1, last - first);
      };
      BandLayout2.smoothCal = function(v, f, baseEdges) {
        var _a;
        if (baseEdges === void 0) {
          baseEdges = BandLayout2.defaultBaseEdges;
        }
        if (v.length < 6)
          return (_a = v[0]) !== null && _a !== void 0 ? _a : 0;
        var anchors = new Array(6);
        for (var i = 0; i < 6; i++) {
          anchors[i] = Math.log2(Math.sqrt(baseEdges[i] * baseEdges[i + 1]));
        }
        var x = Math.log2(Math.max(f, 1e-9));
        if (x <= anchors[0])
          return v[0];
        if (x >= anchors[5])
          return v[5];
        for (var i = 0; i < 5; i++) {
          if (x < anchors[i + 1]) {
            var t = (x - anchors[i]) / (anchors[i + 1] - anchors[i]);
            var s = t * t * (3 - 2 * t);
            return v[i] + (v[i + 1] - v[i]) * s;
          }
        }
        return v[5];
      };
      BandLayout2.make = function(n, binWidth, baseEdges, lowEdge) {
        var _a;
        if (baseEdges === void 0) {
          baseEdges = BandLayout2.defaultBaseEdges;
        }
        if (lowEdge === void 0) {
          lowEdge = 40;
        }
        var base = Array.from(baseEdges);
        if (n <= 6) {
          return new BandLayout2(base, Array.from({ length: Math.max(0, base.length - 1) }, function(_, i) {
            return i;
          }), binWidth);
        }
        var lo0 = Math.min(Math.max(lowEdge, 20), base[1] * 0.9);
        var lows = Array.from({ length: 6 }, function(_, i) {
          return i === 0 ? lo0 : base[i];
        });
        var firstBin = function(p2) {
          return Math.ceil(lows[p2] / binWidth - 1e-9);
        };
        var lastBin = function(p2) {
          return Math.ceil(base[p2 + 1] / binWidth - 1e-9);
        };
        var avail = Array.from({ length: 6 }, function(_, p2) {
          return Math.max(1, lastBin(p2) - firstBin(p2));
        });
        var oct = Array.from({ length: 6 }, function(_, p2) {
          return Math.log2(base[p2 + 1] / lows[p2]);
        });
        var totalOct = oct.reduce(function(a, b2) {
          return a + b2;
        }, 0);
        var ideal = oct.map(function(o) {
          return n * o / totalOct;
        });
        var alloc = Array.from({ length: 6 }, function(_, p2) {
          return Math.min(Math.max(1, Math.floor(ideal[p2])), avail[p2]);
        });
        var carry = Array.from({ length: 6 }, function(_, p2) {
          return ideal[p2] - Math.floor(ideal[p2]);
        });
        var delta = n - alloc.reduce(function(a, b2) {
          return a + b2;
        }, 0);
        while (delta > 0) {
          var bestCandidate = -1;
          var maxCarry = -Infinity;
          for (var p = 0; p < 6; p++) {
            if (alloc[p] < avail[p] && carry[p] > maxCarry) {
              maxCarry = carry[p];
              bestCandidate = p;
            }
          }
          if (bestCandidate === -1)
            break;
          alloc[bestCandidate] += 1;
          carry[bestCandidate] -= 1;
          delta -= 1;
        }
        while (delta < 0) {
          var bestCandidate = -1;
          var minCarry = Infinity;
          for (var p = 0; p < 6; p++) {
            if (alloc[p] > 1 && carry[p] < minCarry) {
              minCarry = carry[p];
              bestCandidate = p;
            }
          }
          if (bestCandidate === -1)
            break;
          alloc[bestCandidate] -= 1;
          carry[bestCandidate] += 1;
          delta += 1;
        }
        while (delta > 0) {
          var bestCandidate = -1;
          var minRatio = Infinity;
          for (var p = 0; p < 6; p++) {
            var ratio = oct[p] / alloc[p];
            if (ratio < minRatio) {
              minRatio = ratio;
              bestCandidate = p;
            }
          }
          if (bestCandidate === -1)
            break;
          alloc[bestCandidate] += 1;
          delta -= 1;
        }
        var edges = [];
        var parent = [];
        for (var p = 0; p < 6; p++) {
          var lo = lows[p];
          var hi = base[p + 1];
          var b0 = firstBin(p);
          var b1 = lastBin(p);
          var m = Math.max(1, Math.min(alloc[p], Math.max(1, b1 - b0)));
          var bounds = [b0];
          for (var j = 1; j < m; j++) {
            var hz = lo * Math.pow(hi / lo, j / m);
            var b = Math.ceil(hz / binWidth - 1e-9);
            var lastBound = (_a = bounds[bounds.length - 1]) !== null && _a !== void 0 ? _a : b0;
            b = Math.max(b, lastBound + 1);
            b = Math.min(b, b1 - (m - j));
            bounds.push(b);
          }
          bounds.push(b1);
          for (var j = 0; j < m; j++) {
            var e = j === 0 ? lo : bounds[j] * binWidth;
            edges.push(Math.min(Math.max(e, lo), hi));
            parent.push(p);
          }
        }
        edges.push(base[6]);
        return new BandLayout2(edges, parent, binWidth);
      };
      BandLayout2.prototype.isWholeParentBand = function(index, baseEdges) {
        if (baseEdges === void 0) {
          baseEdges = BandLayout2.defaultBaseEdges;
        }
        if (index >= this.parent.length)
          return false;
        var p = Math.min(Math.max(this.parent[index], 0), 5);
        return Math.abs(this.edges[index] - baseEdges[p]) < 0.01 && Math.abs(this.edges[index + 1] - baseEdges[p + 1]) < 0.01;
      };
      BandLayout2.defaultBaseEdges = [
        20,
        81,
        170,
        527,
        1500,
        4500,
        1e4
      ];
      return BandLayout2;
    })()
  );

  // alwave-full/core/src/fft.js
  var RealFFT = (
    /** @class */
    (function() {
      function RealFFT2(fftSize) {
        if (fftSize === void 0) {
          fftSize = 2048;
        }
        if (fftSize < 2 || (fftSize & fftSize - 1) !== 0) {
          throw new Error("fftSize must be a power of 2 >= 2, got ".concat(fftSize));
        }
        this.fftSize = fftSize;
        this.halfSize = fftSize / 2;
        this.magScale = Math.fround(1 / this.halfSize);
        this.window = new Float32Array(fftSize);
        for (var i = 0; i < fftSize; i++) {
          this.window[i] = Math.fround(0.5 - 0.5 * Math.cos(2 * Math.PI * i / fftSize));
        }
        var bits = Math.round(Math.log2(fftSize));
        this.bitRev = new Int32Array(fftSize);
        for (var i = 0; i < fftSize; i++) {
          var rev = 0;
          for (var b = 0; b < bits; b++) {
            rev = rev << 1 | i >> b & 1;
          }
          this.bitRev[i] = rev;
        }
        this.cosTable = new Float32Array(fftSize);
        this.sinTable = new Float32Array(fftSize);
        for (var i = 0; i < fftSize; i++) {
          var angle = -2 * Math.PI * i / fftSize;
          this.cosTable[i] = Math.fround(Math.cos(angle));
          this.sinTable[i] = Math.fround(Math.sin(angle));
        }
        this.real = new Float32Array(fftSize);
        this.imag = new Float32Array(fftSize);
        this.mags = new Float32Array(this.halfSize);
      }
      RealFFT2.prototype.computeMagnitudes = function(samples) {
        if (samples.length < this.fftSize) {
          return new Float32Array(0);
        }
        var n = this.fftSize;
        var real = this.real;
        var imag = this.imag;
        var win = this.window;
        var bitRev = this.bitRev;
        var cosTable = this.cosTable;
        var sinTable = this.sinTable;
        for (var i = 0; i < n; i++) {
          var j = bitRev[i];
          real[j] = Math.fround(samples[i] * win[i]);
          imag[j] = 0;
        }
        for (var m = 2; m <= n; m <<= 1) {
          var m2 = m >> 1;
          var step = n / m;
          for (var j = 0; j < m2; j++) {
            var k = j * step;
            var wr = cosTable[k];
            var wi = sinTable[k];
            for (var i = j; i < n; i += m) {
              var idx2 = i + m2;
              var tr = Math.fround(Math.fround(wr * real[idx2]) - Math.fround(wi * imag[idx2]));
              var ti = Math.fround(Math.fround(wr * imag[idx2]) + Math.fround(wi * real[idx2]));
              real[idx2] = Math.fround(real[i] - tr);
              imag[idx2] = Math.fround(imag[i] - ti);
              real[i] = Math.fround(real[i] + tr);
              imag[i] = Math.fround(imag[i] + ti);
            }
          }
        }
        var half = this.halfSize;
        var scale = this.magScale;
        var dcNyquist = Math.fround(2 * Math.fround(Math.hypot(real[0], real[half])));
        this.mags[0] = Math.fround(dcNyquist * scale);
        for (var k = 1; k < half; k++) {
          var mag = Math.fround(2 * Math.fround(Math.hypot(real[k], imag[k])));
          this.mags[k] = Math.fround(mag * scale);
        }
        return this.mags;
      };
      RealFFT2.bands = function(mags, binWidth, layout, cleanAssignment) {
        if (cleanAssignment === void 0) {
          cleanAssignment = false;
        }
        var count = layout.count;
        if (count <= 0 || mags.length === 0)
          return [];
        var kFactor = 2 * Math.sqrt(8 / 3);
        var row = new Array(count).fill(0);
        var band = 0;
        for (var k = 0; k < mags.length; k++) {
          var f = k * binWidth;
          var m = mags[k];
          if (cleanAssignment) {
            if (f < layout.edges[0] || f >= layout.edges[count])
              continue;
            while (band + 1 < count && f >= layout.edges[band + 1]) {
              band++;
            }
            row[band] += m;
            continue;
          }
          var lo = layout.edges[band];
          var hi = layout.edges[band + 1];
          if (f < lo || f > hi) {
            if (band + 1 < count && f >= hi) {
              while (band + 1 < count && f >= layout.edges[band + 1]) {
                band++;
              }
            }
            row[band] += m / (hi - lo);
          } else {
            row[band] += m;
          }
        }
        for (var b = 0; b < count; b++) {
          row[b] *= kFactor;
        }
        return row;
      };
      return RealFFT2;
    })()
  );

  // alwave-full/core/src/ring-buffer.js
  var RingBuffer = (
    /** @class */
    (function() {
      function RingBuffer2(capacity) {
        if (capacity === void 0) {
          capacity = 2048;
        }
        this.writeIndex = 0;
        this.filled = 0;
        this.capacity = capacity;
        this.buffer = new Float32Array(capacity);
      }
      RingBuffer2.prototype.push = function(samples) {
        var len = samples.length;
        if (len === 0)
          return;
        if (len >= this.capacity) {
          var start = len - this.capacity;
          for (var i = 0; i < this.capacity; i++) {
            this.buffer[i] = samples[start + i];
          }
          this.writeIndex = 0;
          this.filled = this.capacity;
          return;
        }
        var srcOffset = 0;
        var remaining = len;
        while (remaining > 0) {
          var chunk = Math.min(remaining, this.capacity - this.writeIndex);
          for (var i = 0; i < chunk; i++) {
            this.buffer[this.writeIndex + i] = samples[srcOffset + i];
          }
          this.writeIndex = (this.writeIndex + chunk) % this.capacity;
          srcOffset += chunk;
          remaining -= chunk;
        }
        this.filled = Math.min(this.capacity, this.filled + len);
      };
      RingBuffer2.prototype.getLatest = function(out) {
        if (out.length !== this.capacity) {
          throw new Error("Output buffer length (".concat(out.length, ") must match capacity (").concat(this.capacity, ")"));
        }
        if (this.filled < this.capacity) {
          out.fill(0);
          var start_1 = (this.writeIndex - this.filled + this.capacity) % this.capacity;
          var targetStart = this.capacity - this.filled;
          for (var i = 0; i < this.filled; i++) {
            out[targetStart + i] = this.buffer[(start_1 + i) % this.capacity];
          }
          return false;
        }
        var start = this.writeIndex;
        var firstChunk = this.capacity - start;
        for (var i = 0; i < firstChunk; i++) {
          out[i] = this.buffer[start + i];
        }
        for (var i = 0; i < start; i++) {
          out[firstChunk + i] = this.buffer[i];
        }
        return true;
      };
      RingBuffer2.prototype.reset = function() {
        this.buffer.fill(0);
        this.writeIndex = 0;
        this.filled = 0;
      };
      return RingBuffer2;
    })()
  );

  // alwave-full/core/src/spectrum-chain.js
  var __spreadArray = function(to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
      if (ar || !(i in from)) {
        if (!ar) ar = Array.prototype.slice.call(from, 0, i);
        ar[i] = from[i];
      }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
  };
  var SpectrumChain = (
    /** @class */
    (function() {
      function SpectrumChain2(bandCount, layout, profile) {
        this.bandCount = bandCount;
        this.layout = layout;
        var centres = layout.centres;
        this.gain = centres.map(function(f) {
          return BandLayout.smoothCal(profile.gains, f, profile.baseEdges);
        });
        this.exponent = centres.map(function(f) {
          return BandLayout.smoothCal(profile.exponents, f, profile.baseEdges);
        });
        this.punch = centres.map(function(f) {
          return BandLayout.smoothCal(profile.punch, f, profile.baseEdges);
        });
        var n = Math.max(1, layout.count);
        this.history = [
          new Array(n).fill(0),
          new Array(n).fill(0),
          new Array(n).fill(0)
        ];
        this.slow = new Array(n).fill(0);
        this.output = new Array(n).fill(0);
      }
      SpectrumChain2.prototype.updateProfile = function(profile) {
        var centres = this.layout.centres;
        this.gain = centres.map(function(f) {
          return BandLayout.smoothCal(profile.gains, f, profile.baseEdges);
        });
        this.exponent = centres.map(function(f) {
          return BandLayout.smoothCal(profile.exponents, f, profile.baseEdges);
        });
        this.punch = centres.map(function(f) {
          return BandLayout.smoothCal(profile.punch, f, profile.baseEdges);
        });
      };
      SpectrumChain2.prototype.step = function(acc, dt, reactivity, noiseGateScale, profile) {
        var n = this.output.length;
        if (n === 0)
          return [];
        var value = new Array(n);
        for (var i = 0; i < n; i++) {
          var energy = i < acc.length ? acc[i] : 0;
          var raw = energy * this.gain[i];
          value[i] = Math.min(1, Math.max(0, Math.pow(Math.max(0, raw), this.exponent[i])));
        }
        var stepDt = Math.max(1e-3, Math.min(0.2, dt));
        var alpha = 1 - Math.exp(-stepDt / Math.max(1e-6, profile.slowTau));
        for (var i = 0; i < n; i++) {
          this.slow[i] += (value[i] - this.slow[i]) * alpha;
        }
        var smoothed = new Array(n).fill(0);
        for (var k = 0; k < profile.referenceKernel.length; k++) {
          var weight = profile.referenceKernel[k];
          var src = this.history[Math.min(k, 2)];
          for (var i = 0; i < n; i++) {
            smoothed[i] += weight * src[i];
          }
        }
        var low = profile.deadbandLow * Math.max(0, noiseGateScale);
        var high = profile.deadbandHigh * Math.max(0, noiseGateScale);
        for (var i = 0; i < n; i++) {
          var rise = Math.max(0, value[i] - smoothed[i]);
          var gate = Math.min(1, Math.max(0, 1 - this.slow[i] / Math.max(1e-6, profile.gateLow)));
          var amount = (this.punch[i] * gate + profile.punchBase) * Math.max(0, reactivity);
          var shape = high > low ? Math.min(1, Math.max(0, (rise - low) / (high - low))) : 1;
          this.output[i] = Math.fround(Math.min(1, Math.max(0, value[i] + amount * rise * shape)));
        }
        this.history[2] = __spreadArray([], this.history[1], true);
        this.history[1] = __spreadArray([], this.history[0], true);
        this.history[0] = __spreadArray([], value, true);
        return this.output;
      };
      SpectrumChain2.prototype.reset = function() {
        var n = this.output.length;
        this.history = [
          new Array(n).fill(0),
          new Array(n).fill(0),
          new Array(n).fill(0)
        ];
        this.slow = new Array(n).fill(0);
        this.output.fill(0);
      };
      return SpectrumChain2;
    })()
  );

  // alwave-full/core/src/tuning.js
  var DEFAULT_TUNING_PROFILE = {
    version: "1.0.0",
    baseEdges: [20, 81, 170, 527, 1500, 4500, 1e4],
    gains: [0.706, 0.706, 0.433, 0.433, 0.339, 0.3],
    exponents: [1.15, 0.85, 0.75, 0.85, 0.7, 0.75],
    punch: [3.45, 2.07, 3.45, 11.5, 1.38, 1.38],
    referenceKernel: [0.5, 0.3, 0.2],
    punchBase: 1.05,
    gateLow: 0.35,
    slowTau: 0.8,
    deadbandLow: 0.01,
    deadbandHigh: 0.06,
    multiBandLowEdge: 40,
    windowCalibration: [1.828, 1.765, 1.324, 1.351, 1.369, 1.424],
    subBandTrim: 0.85,
    spring: {
      duration: 0.325,
      damping: 0.83,
      widthExpansion: 0.145,
      pauseDuration: 0.6,
      pauseDamping: 1
    }
  };

  // alwave-full/core/src/analyzer.js
  var SpectrumAnalyzer = (
    /** @class */
    (function() {
      function SpectrumAnalyzer2(options) {
        if (options === void 0) {
          options = {};
        }
        var _a, _b, _c, _d, _e, _f, _g;
        var bandCount = Math.max(1, (_a = options.bandCount) !== null && _a !== void 0 ? _a : 6);
        var sampleRate = Math.max(1, (_b = options.sampleRate) !== null && _b !== void 0 ? _b : 48e3);
        var tuningProfile = (_c = options.tuningProfile) !== null && _c !== void 0 ? _c : DEFAULT_TUNING_PROFILE;
        this.bandCount = bandCount;
        this.sampleRate = sampleRate;
        this.windowSize = (_d = options.windowSize) !== null && _d !== void 0 ? _d : 2048;
        this.tuningProfile = tuningProfile;
        this.reactivity = Math.max(0, (_e = options.reactivity) !== null && _e !== void 0 ? _e : 1);
        this.noiseGateScale = Math.max(0, (_f = options.noiseGateScale) !== null && _f !== void 0 ? _f : 1);
        this.inputGain = Math.max(0, (_g = options.inputGain) !== null && _g !== void 0 ? _g : 1);
        this.ringBuffer = new RingBuffer(this.windowSize);
        this.fft = new RealFFT(this.windowSize);
        this.windowBuf = new Float32Array(this.windowSize);
        var binWidth = this.sampleRate / this.windowSize;
        this.baseLayout = new BandLayout(Array.from(tuningProfile.baseEdges), Array.from({ length: Math.max(0, tuningProfile.baseEdges.length - 1) }, function(_, i) {
          return i;
        }), binWidth);
        this.layout = BandLayout.make(bandCount, binWidth, tuningProfile.baseEdges, tuningProfile.multiBandLowEdge);
        this.chain = new SpectrumChain(bandCount, this.layout, tuningProfile);
      }
      SpectrumAnalyzer2.prototype.pushSamples = function(pcm) {
        this.ringBuffer.push(pcm);
      };
      SpectrumAnalyzer2.prototype.step = function(dt) {
        this.ringBuffer.getLatest(this.windowBuf);
        var mags = this.fft.computeMagnitudes(this.windowBuf);
        if (mags.length === 0) {
          return this.chain.step(new Array(this.bandCount).fill(0), dt, this.reactivity, this.noiseGateScale, this.tuningProfile);
        }
        var binWidth = this.sampleRate / this.windowSize;
        var baseMags = RealFFT.bands(mags, binWidth, this.baseLayout, false);
        var coarse = new Array(Math.min(6, baseMags.length));
        for (var i = 0; i < coarse.length; i++) {
          coarse[i] = baseMags[i] / this.tuningProfile.windowCalibration[i];
        }
        var acc;
        if (this.bandCount <= 6) {
          acc = coarse;
        } else {
          var rows = RealFFT.bands(mags, binWidth, this.layout, true);
          var weights = this.layout.densityScale;
          acc = new Array(this.layout.count).fill(0);
          for (var i = 0; i < this.layout.count; i++) {
            var p = Math.min(Math.max(this.layout.parent[i], 0), 5);
            var scale = this.tuningProfile.windowCalibration[p];
            if (this.layout.isWholeParentBand(i, this.tuningProfile.baseEdges)) {
              acc[i] = coarse[p];
            } else {
              acc[i] = rows[i] * weights[i] / scale * this.tuningProfile.subBandTrim;
            }
          }
        }
        if (this.inputGain !== 1) {
          var g = Math.max(0, this.inputGain);
          for (var i = 0; i < acc.length; i++) {
            acc[i] *= g;
          }
        }
        return this.chain.step(acc, dt, this.reactivity, this.noiseGateScale, this.tuningProfile);
      };
      SpectrumAnalyzer2.prototype.reset = function() {
        this.ringBuffer.reset();
        this.chain.reset();
      };
      SpectrumAnalyzer2.recommendedBandCount = function(width, baseline, baseWidth, step) {
        if (baseline === void 0) {
          baseline = 6;
        }
        if (baseWidth === void 0) {
          baseWidth = 168;
        }
        if (step === void 0) {
          step = 28;
        }
        if (width <= baseWidth || step <= 0)
          return baseline;
        var extra = Math.floor((width - baseWidth) / step);
        return baseline + Math.max(0, extra);
      };
      return SpectrumAnalyzer2;
    })()
  );
  function createSpectrumAnalyzer(options) {
    return new SpectrumAnalyzer(options);
  }

  // alwave-full/canvas/src/geometry.js
  var CapsuleMetrics = (
    /** @class */
    (function() {
      function CapsuleMetrics2(barWidth, spacing, minHeight, maxBarHeight, originX, centerY, cornerRadius, widthExpansion) {
        if (widthExpansion === void 0) {
          widthExpansion = 0.145;
        }
        this.barWidth = barWidth;
        this.spacing = spacing;
        this.minHeight = minHeight;
        this.maxBarHeight = maxBarHeight;
        this.originX = originX;
        this.centerY = centerY;
        this.cornerRadius = cornerRadius;
        this.widthExpansion = widthExpansion;
      }
      CapsuleMetrics2.centered = function(boundsWidth, boundsHeight, count, capsuleWidth, capsuleSpacing, maxHeightRatio, widthExpansion) {
        if (capsuleWidth === void 0) {
          capsuleWidth = 4;
        }
        if (capsuleSpacing === void 0) {
          capsuleSpacing = 3;
        }
        if (maxHeightRatio === void 0) {
          maxHeightRatio = 0.9;
        }
        if (widthExpansion === void 0) {
          widthExpansion = 0.145;
        }
        var n = Math.max(1, count);
        var totalWidth = n * capsuleWidth + Math.max(0, n - 1) * capsuleSpacing;
        return new CapsuleMetrics2(capsuleWidth, capsuleSpacing, capsuleWidth, boundsHeight * maxHeightRatio, (boundsWidth - totalWidth) * 0.5, boundsHeight * 0.5, capsuleWidth * 0.5, widthExpansion);
      };
      CapsuleMetrics2.prototype.frame = function(index, normalizedHeight) {
        var value = Math.min(1, Math.max(0, normalizedHeight));
        var height = this.minHeight + (this.maxBarHeight - this.minHeight) * value;
        var width = this.barWidth * (1 + this.widthExpansion * value);
        var centerX = this.originX + index * (this.barWidth + this.spacing) + this.barWidth * 0.5;
        return {
          x: centerX - width * 0.5,
          y: this.centerY - height * 0.5,
          width: width,
          height: height,
          cornerRadius: width * 0.5
        };
      };
      return CapsuleMetrics2;
    })()
  );

  // alwave-full/canvas/src/spring.js
  var CapsuleSpringSolver = (
    /** @class */
    (function() {
      function CapsuleSpringSolver2(response, dampingFraction) {
        if (response === void 0) {
          response = 0.2282;
        }
        if (dampingFraction === void 0) {
          dampingFraction = 0.83;
        }
        this.response = Math.max(1e-3, response);
        this.dampingFraction = Math.max(0, dampingFraction);
      }
      CapsuleSpringSolver2.fromDuration = function(duration, dampingFraction) {
        if (duration === void 0) {
          duration = 0.325;
        }
        if (dampingFraction === void 0) {
          dampingFraction = 0.83;
        }
        var omega = 8.95 / Math.max(0.01, duration);
        var response = 2 * Math.PI / omega;
        return new CapsuleSpringSolver2(response, dampingFraction);
      };
      CapsuleSpringSolver2.step = function(position, velocity, target, omega, zeta, dt) {
        if (omega <= 0 || dt <= 0) {
          return { position: position, velocity: velocity };
        }
        var d0 = position - target;
        var v0 = velocity;
        var edge = 1e-4;
        if (zeta < 1 - edge) {
          var omegaD = omega * Math.sqrt(Math.max(0, 1 - zeta * zeta));
          var e = Math.exp(-zeta * omega * dt);
          var cosw = Math.cos(omegaD * dt);
          var sinw = Math.sin(omegaD * dt);
          var a = d0;
          var b = (v0 + zeta * omega * d0) / Math.max(1e-12, omegaD);
          var d = e * (a * cosw + b * sinw);
          var v = e * (-zeta * omega * (a * cosw + b * sinw) + omegaD * (-a * sinw + b * cosw));
          return { position: target + d, velocity: v };
        } else if (zeta <= 1 + edge) {
          var e = Math.exp(-omega * dt);
          var a = d0;
          var b = v0 + omega * d0;
          var d = (a + b * dt) * e;
          var v = (b - omega * (a + b * dt)) * e;
          return { position: target + d, velocity: v };
        } else {
          var s = Math.sqrt(Math.max(0, zeta * zeta - 1));
          var r1 = -omega * (zeta - s);
          var r2 = -omega * (zeta + s);
          var denom = r2 - r1;
          var c2 = Math.abs(denom) > 1e-12 ? (v0 - r1 * d0) / denom : 0;
          var c1 = d0 - c2;
          var e1 = Math.exp(r1 * dt);
          var e2 = Math.exp(r2 * dt);
          var d = c1 * e1 + c2 * e2;
          var v = c1 * r1 * e1 + c2 * r2 * e2;
          return { position: target + d, velocity: v };
        }
      };
      return CapsuleSpringSolver2;
    })()
  );
  var CapsuleSpringFollower = (
    /** @class */
    (function() {
      function CapsuleSpringFollower2(count, solver) {
        if (count === void 0) {
          count = 6;
        }
        if (solver === void 0) {
          solver = CapsuleSpringSolver.fromDuration(0.325, 0.83);
        }
        this.count = Math.max(1, count);
        this.solver = solver;
        this.positions = new Array(this.count).fill(0);
        this.velocities = new Array(this.count).fill(0);
      }
      CapsuleSpringFollower2.prototype.setCount = function(newCount) {
        var count = Math.max(1, newCount);
        if (count === this.count)
          return;
        var newPositions = new Array(count).fill(0);
        var newVelocities = new Array(count).fill(0);
        var copyLen = Math.min(count, this.count);
        for (var i = 0; i < copyLen; i++) {
          newPositions[i] = this.positions[i];
          newVelocities[i] = this.velocities[i];
        }
        this.count = count;
        this.positions = newPositions;
        this.velocities = newVelocities;
      };
      CapsuleSpringFollower2.prototype.step = function(targets, rawDt) {
        var dt = Math.max(0, Math.min(rawDt, 1 / 30));
        if (dt <= 0)
          return this.positions;
        var omega = 2 * Math.PI / Math.max(1e-3, this.solver.response);
        var zeta = this.solver.dampingFraction;
        var maxStep = 1 / 120;
        var remaining = dt;
        while (remaining > 0) {
          var stepDt = Math.min(remaining, maxStep);
          var limit = Math.min(this.count, targets.length);
          for (var i = 0; i < limit; i++) {
            var _a = CapsuleSpringSolver.step(this.positions[i], this.velocities[i], targets[i], omega, zeta, stepDt), position = _a.position, velocity = _a.velocity;
            this.positions[i] = position;
            this.velocities[i] = velocity;
          }
          remaining -= stepDt;
        }
        return this.positions;
      };
      CapsuleSpringFollower2.prototype.isSettled = function(targets, positionEpsilon, velocityEpsilon) {
        if (positionEpsilon === void 0) {
          positionEpsilon = 8e-4;
        }
        if (velocityEpsilon === void 0) {
          velocityEpsilon = 16e-4;
        }
        var limit = Math.min(this.count, targets.length);
        for (var i = 0; i < limit; i++) {
          if (Math.abs(targets[i] - this.positions[i]) > positionEpsilon)
            return false;
          if (Math.abs(this.velocities[i]) > velocityEpsilon)
            return false;
        }
        return true;
      };
      CapsuleSpringFollower2.prototype.reset = function(to) {
        if (to === void 0) {
          to = 0;
        }
        this.positions.fill(to);
        this.velocities.fill(0);
      };
      return CapsuleSpringFollower2;
    })()
  );

  // alwave-full/canvas/src/renderer.js
  var AlwaveCanvasRenderer = (
    /** @class */
    (function() {
      function AlwaveCanvasRenderer2(canvas, options) {
        if (options === void 0) {
          options = {};
        }
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
        this.artworkCanvas = null;
        this.isPlaying = true;
        this.cssWidth = 0;
        this.cssHeight = 0;
        this.canvas = canvas;
        var ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Failed to acquire 2D rendering context from canvas");
        }
        this.ctx = ctx;
        this.bandCount = Math.max(1, (_a = options.bandCount) !== null && _a !== void 0 ? _a : 6);
        this.color = (_b = options.color) !== null && _b !== void 0 ? _b : "#ffffff";
        this.capsuleWidth = (_c = options.capsuleWidth) !== null && _c !== void 0 ? _c : 4;
        this.capsuleSpacing = (_d = options.capsuleSpacing) !== null && _d !== void 0 ? _d : 3;
        this.widthExpansion = (_e = options.widthExpansion) !== null && _e !== void 0 ? _e : 0.145;
        this.maxHeightRatio = (_f = options.maxHeightRatio) !== null && _f !== void 0 ? _f : 0.9;
        this.dpr = (_g = options.dpr) !== null && _g !== void 0 ? _g : typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
        this.playSolver = CapsuleSpringSolver.fromDuration((_h = options.springDuration) !== null && _h !== void 0 ? _h : 0.325, (_j = options.springDamping) !== null && _j !== void 0 ? _j : 0.83);
        this.pauseSolver = CapsuleSpringSolver.fromDuration((_k = options.pauseDuration) !== null && _k !== void 0 ? _k : 0.6, (_l = options.pauseDamping) !== null && _l !== void 0 ? _l : 1);
        this.follower = new CapsuleSpringFollower(this.bandCount, this.playSolver);
        if (options.artwork) {
          this.setArtwork(options.artwork);
        }
        this.resize();
      }
      AlwaveCanvasRenderer2.prototype.setPlaying = function(playing) {
        if (this.isPlaying !== playing) {
          this.isPlaying = playing;
          this.follower.solver = playing ? this.playSolver : this.pauseSolver;
        }
      };
      AlwaveCanvasRenderer2.prototype.setBandCount = function(count) {
        var n = Math.max(1, count);
        if (n !== this.bandCount) {
          this.bandCount = n;
          this.follower.setCount(n);
        }
      };
      AlwaveCanvasRenderer2.prototype.setSpringParameters = function(duration, dampingFraction) {
        var omega = 8.95 / Math.max(0.01, duration);
        this.playSolver.response = 2 * Math.PI / omega;
        this.playSolver.dampingFraction = Math.max(0, dampingFraction);
        if (this.isPlaying) {
          this.follower.solver = this.playSolver;
        }
      };
      AlwaveCanvasRenderer2.prototype.setPauseParameters = function(duration, dampingFraction) {
        var omega = 8.95 / Math.max(0.01, duration);
        this.pauseSolver.response = 2 * Math.PI / omega;
        this.pauseSolver.dampingFraction = Math.max(0, dampingFraction);
        if (!this.isPlaying) {
          this.follower.solver = this.pauseSolver;
        }
      };
      AlwaveCanvasRenderer2.prototype.setColor = function(color) {
        this.color = color;
      };
      AlwaveCanvasRenderer2.prototype.setArtwork = function(source, options) {
        var _a;
        if (!source) {
          this.artworkCanvas = null;
          return;
        }
        if (typeof document === "undefined") {
          this.artworkCanvas = null;
          return;
        }
        var size = 96;
        var offscreen = document.createElement("canvas");
        offscreen.width = size;
        offscreen.height = size;
        var offCtx = offscreen.getContext("2d");
        if (!offCtx) {
          this.artworkCanvas = null;
          return;
        }
        var sw = 0;
        var sh = 0;
        var srcAny = source;
        if (typeof srcAny.naturalWidth === "number" && srcAny.naturalWidth > 0) {
          sw = srcAny.naturalWidth;
          sh = srcAny.naturalHeight;
        } else if (typeof srcAny.videoWidth === "number" && srcAny.videoWidth > 0) {
          sw = srcAny.videoWidth;
          sh = srcAny.videoHeight;
        } else if (typeof srcAny.width === "number" && srcAny.width > 0) {
          sw = srcAny.width;
          sh = srcAny.height;
        }
        if (sw <= 0 || sh <= 0) {
          sw = size;
          sh = size;
        }
        var minDim = Math.min(sw, sh);
        var sx = (sw - minDim) * 0.5;
        var sy = (sh - minDim) * 0.5;
        try {
          offCtx.drawImage(source, sx, sy, minDim, minDim, 0, 0, size, size);
          var imgData = offCtx.getImageData(0, 0, size, size);
          var blurRadius = (_a = options === null || options === void 0 ? void 0 : options.blurRadius) !== null && _a !== void 0 ? _a : 12;
          applyBoxBlur(imgData, blurRadius);
          offCtx.putImageData(imgData, 0, 0);
          this.artworkCanvas = offscreen;
        } catch (_b) {
          this.artworkCanvas = offscreen;
        }
      };
      AlwaveCanvasRenderer2.prototype.resize = function(width, height) {
        var w = width !== null && width !== void 0 ? width : this.canvas.clientWidth || 300;
        var h = height !== null && height !== void 0 ? height : this.canvas.clientHeight || 150;
        this.cssWidth = w;
        this.cssHeight = h;
        var physicalWidth = Math.round(w * this.dpr);
        var physicalHeight = Math.round(h * this.dpr);
        if (this.canvas.width !== physicalWidth || this.canvas.height !== physicalHeight) {
          this.canvas.width = physicalWidth;
          this.canvas.height = physicalHeight;
        }
      };
      AlwaveCanvasRenderer2.prototype.render = function(energyTargets, dt, isPlaying) {
        if (isPlaying !== void 0) {
          this.setPlaying(isPlaying);
        }
        var targets = this.isPlaying ? energyTargets : new Array(this.bandCount).fill(0);
        var positions = this.follower.step(targets, dt);
        var ctx = this.ctx;
        var dpr = this.dpr;
        var width = this.cssWidth || (this.canvas.clientWidth || 300);
        var height = this.cssHeight || (this.canvas.clientHeight || 150);
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);
        var metrics = CapsuleMetrics.centered(width, height, this.bandCount, this.capsuleWidth, this.capsuleSpacing, this.maxHeightRatio, this.widthExpansion);
        if (this.artworkCanvas) {
          ctx.save();
          ctx.beginPath();
          for (var i = 0; i < this.bandCount; i++) {
            var normH = i < positions.length ? positions[i] : 0;
            var rect = metrics.frame(i, normH);
            this.appendCapsulePath(rect.x, rect.y, rect.width, rect.height, rect.cornerRadius);
          }
          ctx.clip();
          var clusterW = this.bandCount * this.capsuleWidth + Math.max(0, this.bandCount - 1) * this.capsuleSpacing;
          var squareSize = Math.max(clusterW, metrics.maxBarHeight) * 1.1;
          ctx.drawImage(this.artworkCanvas, (width - squareSize) * 0.5, (height - squareSize) * 0.5, squareSize, squareSize);
          ctx.restore();
        } else {
          for (var i = 0; i < this.bandCount; i++) {
            var normH = i < positions.length ? positions[i] : 0;
            var rect = metrics.frame(i, normH);
            var color = typeof this.color === "function" ? this.color(i, this.bandCount) : this.color;
            ctx.fillStyle = color;
            this.drawCapsule(rect.x, rect.y, rect.width, rect.height, rect.cornerRadius);
          }
        }
        ctx.restore();
      };
      AlwaveCanvasRenderer2.prototype.appendCapsulePath = function(x, y, width, height, radius) {
        var ctx = this.ctx;
        var r = Math.min(radius, width * 0.5, height * 0.5);
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, width, height, r);
        } else {
          ctx.moveTo(x + r, y);
          ctx.lineTo(x + width - r, y);
          ctx.arcTo(x + width, y, x + width, y + r, r);
          ctx.lineTo(x + width, y + height - r);
          ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
          ctx.lineTo(x + r, y + height);
          ctx.arcTo(x, y + height, x, y + height - r, r);
          ctx.lineTo(x, y + r);
          ctx.arcTo(x, y, x + r, y, r);
          ctx.closePath();
        }
      };
      AlwaveCanvasRenderer2.prototype.drawCapsule = function(x, y, width, height, radius) {
        var ctx = this.ctx;
        ctx.beginPath();
        this.appendCapsulePath(x, y, width, height, radius);
        ctx.fill();
      };
      AlwaveCanvasRenderer2.prototype.reset = function() {
        this.follower.reset();
      };
      return AlwaveCanvasRenderer2;
    })()
  );
  function applyBoxBlur(imageData, radius) {
    var data = imageData.data;
    var w = imageData.width;
    var h = imageData.height;
    var r = Math.max(1, Math.floor(radius));
    var tmp = new Uint8ClampedArray(data.length);
    for (var pass = 0; pass < 3; pass++) {
      for (var y = 0; y < h; y++) {
        var row = y * w;
        for (var x = 0; x < w; x++) {
          var rSum = 0, gSum = 0, bSum = 0, aSum = 0, cnt = 0;
          var xMin = Math.max(0, x - r);
          var xMax = Math.min(w - 1, x + r);
          for (var k = xMin; k <= xMax; k++) {
            var idx = (row + k) * 4;
            rSum += data[idx];
            gSum += data[idx + 1];
            bSum += data[idx + 2];
            aSum += data[idx + 3];
            cnt++;
          }
          var outIdx = (row + x) * 4;
          tmp[outIdx] = rSum / cnt | 0;
          tmp[outIdx + 1] = gSum / cnt | 0;
          tmp[outIdx + 2] = bSum / cnt | 0;
          tmp[outIdx + 3] = aSum / cnt | 0;
        }
      }
      for (var x = 0; x < w; x++) {
        for (var y = 0; y < h; y++) {
          var rSum = 0, gSum = 0, bSum = 0, aSum = 0, cnt = 0;
          var yMin = Math.max(0, y - r);
          var yMax = Math.min(h - 1, y + r);
          for (var k = yMin; k <= yMax; k++) {
            var idx = (k * w + x) * 4;
            rSum += tmp[idx];
            gSum += tmp[idx + 1];
            bSum += tmp[idx + 2];
            aSum += tmp[idx + 3];
            cnt++;
          }
          var outIdx = (y * w + x) * 4;
          data[outIdx] = rSum / cnt | 0;
          data[outIdx + 1] = gSum / cnt | 0;
          data[outIdx + 2] = bSum / cnt | 0;
          data[outIdx + 3] = aSum / cnt | 0;
        }
      }
    }
    for (var i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(20, data[i]));
      data[i + 1] = Math.min(255, Math.max(20, data[i + 1]));
      data[i + 2] = Math.min(255, Math.max(20, data[i + 2]));
    }
  }
  return __toCommonJS(entry_exports);
})();
