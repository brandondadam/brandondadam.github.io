/*!
 * Glitch: vanilla build of the Canvas UI Glitch component (https://canvasui.dev/docs/components/glitch).
 * Ported from components/canvasui/Glitch.tsx: React wrapper removed, TypeScript stripped.
 * Site patch: adds a `clip` option (an Element); when set, glitching is confined to
 * that element's box. Also adds a `spots` option (up to 8 { el, radius }); when set,
 * glitching happens only inside those elements' boxes, in the same 28px cells the
 * cursor focus uses, centred on each element. Search for "[site patch]".
 * Exposes window.CanvasGlitch = { createGlitch, GLITCH_PRESETS, resolveGlitchOptions, supportsHtmlInCanvas }.
 *
 * # MIT + Commons Clause License Condition v1.0
 *
 * Copyright (c) 2026 David Haz
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, and distribute the Software **as part of
 * an application, website, or product**, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * ## Commons Clause Restriction
 *
 * You may use this Software, including for any commercial purpose, **so long as
 * you do not sell, sublicense, or redistribute the components themselves -
 * whether alone, in a bundle, or as a ported version.**
 *
 * ## No Warranty
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
var CanvasGlitch = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // glitch-core.ts
  var glitch_core_exports = {};
  __export(glitch_core_exports, {
    GLITCH_PRESETS: () => GLITCH_PRESETS,
    createGlitch: () => createGlitch,
    resolveGlitchOptions: () => resolveGlitchOptions,
    supportsHtmlInCanvas: () => supportsHtmlInCanvas
  });
  var canvasDimensionLimits = /* @__PURE__ */ new WeakMap();
  function getCanvasPixelRatio(element, context) {
    const scale = window.visualViewport?.scale || 1;
    const requested = Math.min(window.devicePixelRatio || 1, 2) * scale;
    const width = Math.max(element.clientWidth, 1);
    const height = Math.max(element.clientHeight, 1);
    let maxDimension = 8192;
    if (context) {
      let limit = canvasDimensionLimits.get(context);
      if (limit === void 0) {
        limit = Math.min(
          maxDimension,
          context.getParameter(context.MAX_TEXTURE_SIZE),
          context.getParameter(context.MAX_RENDERBUFFER_SIZE)
        );
        canvasDimensionLimits.set(context, limit);
      }
      maxDimension = limit;
    }
    return Math.min(
      requested,
      maxDimension / Math.max(width, height),
      Math.sqrt(16777216 / (width * height))
    );
  }
  function createCanvasResizeObserver(onResize) {
    const viewport = window.visualViewport;
    let frame = 0;
    let disconnected = false;
    const schedule = () => {
      if (frame || disconnected) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        onResize();
      });
    };
    const observer = new ResizeObserver(schedule);
    window.addEventListener("resize", schedule, { passive: true });
    viewport?.addEventListener("resize", schedule, { passive: true });
    return {
      observe(element, options) {
        observer.observe(element, options);
      },
      unobserve(element) {
        observer.unobserve(element);
      },
      disconnect() {
        disconnected = true;
        observer.disconnect();
        cancelAnimationFrame(frame);
        window.removeEventListener("resize", schedule);
        viewport?.removeEventListener("resize", schedule);
      }
    };
  }
  function isHtmlInCanvasBlocked() {
    if (typeof navigator === "undefined") return false;
    const platform = navigator.userAgentData?.platform;
    return platform === "Android" || /Android/i.test(navigator.userAgent);
  }
  function prepareHtmlInCanvas(source, content) {
    if ("content" in source) {
      source.setAttribute("content", "drawable");
      content.setAttribute("drawable", "");
    } else {
      source.setAttribute("layoutsubtree", "");
    }
  }
  var captureBackdrops = /* @__PURE__ */ new WeakMap();
  function captureBackdrop(source) {
    const now = performance.now();
    const cached = captureBackdrops.get(source);
    if (cached && now - cached.at < 500) return cached.layers;
    const layers = [];
    for (let node = source; node; node = node.parentElement) {
      const color = getComputedStyle(node).backgroundColor;
      let alpha = 1;
      if (!color || color === "transparent") {
        alpha = 0;
      } else {
        const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
        const rgba = /^rgba\(([^)]+)\)$/.exec(color);
        if (slash) alpha = Number(slash[1]) / (slash[2] ? 100 : 1);
        else if (rgba) alpha = Number(rgba[1].split(",")[3] ?? 1);
      }
      if (!(alpha > 0)) continue;
      layers.unshift(color);
      if (alpha >= 1) break;
    }
    captureBackdrops.set(source, { at: now, layers });
    return layers;
  }
  function drawHtmlInCanvas(source, context, content, fillBackdrop = false) {
    if (fillBackdrop) {
      for (const color of captureBackdrop(source)) {
        context.fillStyle = color;
        context.fillRect(0, 0, source.width, source.height);
      }
    }
    const transform = context.drawElementImage(content, 0, 0);
    const canvas = source;
    if (transform && typeof canvas.updateElementGeometry === "function") {
      canvas.updateElementGeometry(content, { canvasTransform: transform });
    }
  }
  function resolveOptions(defaults, options) {
    const resolved = {};
    for (const key of Object.keys(options)) {
      const value = options[key];
      resolved[key] = value === void 0 ? defaults[key] : value;
    }
    return resolved;
  }
  function createRectCache(element) {
    let current = element.getBoundingClientRect();
    const refresh = () => {
      current = element.getBoundingClientRect();
    };
    const settle = (event) => {
      if (event.target instanceof Node && event.target.contains(element)) {
        refresh();
      }
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(element);
    window.addEventListener("resize", refresh, { passive: true });
    window.addEventListener("scroll", refresh, {
      capture: true,
      passive: true
    });
    document.addEventListener("animationend", settle, true);
    document.addEventListener("transitionend", settle, true);
    return {
      get current() {
        return current;
      },
      destroy() {
        observer.disconnect();
        window.removeEventListener("resize", refresh);
        window.removeEventListener("scroll", refresh, true);
        document.removeEventListener("animationend", settle, true);
        document.removeEventListener("transitionend", settle, true);
      }
    };
  }
  var DEFAULTS = {
    preset: "signal",
    src: "",
    media: null,
    fit: "cover",
    trigger: "auto",
    burstKey: 0,
    intensity: 1,
    interval: 3,
    duration: 0.4,
    rate: 24,
    radius: 0,
    legibility: 0.8,
    slices: 24,
    shift: 30,
    angle: 0,
    blocks: 0.5,
    blockSize: 64,
    wave: 0,
    jitter: 0,
    roll: 0,
    smear: 0,
    pixelate: 0,
    pixelSize: 10,
    mosh: 0,
    rgbShift: 4,
    rgbAngle: 0,
    colorA: [1, 0, 0],
    colorB: [0, 0, 1],
    corrupt: 0,
    bars: 0,
    noise: 0.35,
    scanlines: 0,
    flicker: 0,
    // [site patch] Element whose box limits where the glitch can appear; null = no limit.
    clip: null,
    // [site patch] Up to 8 { el, radius }: glitch only inside each element's box, in
    // cells thinning out from its centre over `radius` CSS px (like the cursor focus,
    // one per element). Replaces the cursor focus while set; null = off.
    spots: null
  };
  var GLITCH_PRESETS = {
    signal: {},
    subtle: { intensity: 0.5, interval: 5, rgbShift: 2, blocks: 0.15 },
    static: {
      interval: 0,
      intensity: 0.6,
      rate: 14,
      shift: 14,
      blocks: 0.2,
      jitter: 1,
      rgbShift: 1.5,
      noise: 0.55,
      scanlines: 0.4,
      flicker: 0.25
    },
    datamosh: {
      interval: 2.5,
      duration: 1.4,
      rate: 16,
      shift: 10,
      blocks: 0.9,
      blockSize: 44,
      mosh: 1,
      corrupt: 0.12,
      rgbShift: 1.5,
      noise: 0.05
    },
    stretch: {
      interval: 2.5,
      duration: 0.9,
      rate: 12,
      slices: 48,
      shift: 8,
      blocks: 0,
      smear: 1,
      rgbShift: 2,
      noise: 0.1
    },
    mosaic: {
      interval: 2.5,
      duration: 0.8,
      rate: 10,
      shift: 12,
      blocks: 0.3,
      pixelate: 0.75,
      pixelSize: 9,
      rgbShift: 3,
      noise: 0.15
    },
    corrupt: {
      interval: 2.5,
      duration: 0.7,
      rate: 14,
      shift: 22,
      blocks: 0.7,
      corrupt: 1,
      bars: 0.7,
      rgbShift: 5,
      colorA: [1, 0.1, 0.55],
      colorB: [0, 0.9, 1],
      noise: 0.2
    },
    sync: {
      interval: 3,
      duration: 1.1,
      shift: 6,
      blocks: 0,
      wave: 14,
      jitter: 2,
      roll: 0.5,
      rgbShift: 3,
      noise: 0.45,
      scanlines: 0.5,
      flicker: 0.4
    },
    split: {
      interval: 2.5,
      duration: 0.6,
      slices: 14,
      shift: 18,
      blocks: 0.15,
      rgbShift: 9,
      rgbAngle: 18,
      colorA: [1, 0.05, 0.4],
      colorB: [0, 1, 0.95],
      noise: 0.12
    },
    meltdown: {
      intensity: 2,
      interval: 1.5,
      duration: 0.9,
      shift: 80,
      smear: 0.35,
      mosh: 0.4,
      corrupt: 0.35,
      bars: 0.4,
      flicker: 0.3
    }
  };
  var VIDEO_URL = /\.(?:mp4|webm|mov|m4v|ogv)(?:[?#]|$)/i;
  var VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main () {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
  var INK_FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uContent;
uniform vec2 uResolution;
uniform vec2 uTexel;

float tone (vec2 p) {
  return dot(textureLod(uContent, p, 0.0).rgb, vec3(0.299, 0.587, 0.114));
}

void main () {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 across = vec2(uTexel.x, 0.0);
  vec2 down = vec2(0.0, uTexel.y);
  float sx = 0.0;
  float sy = 0.0;
  for (int y = 0; y < 6; y++) {
    for (int x = 0; x < 6; x++) {
      vec2 p = uv + (vec2(float(x), float(y)) - 2.5) * 1.3333 * uTexel;
      float gx = tone(p + across) - tone(p - across);
      float gy = tone(p + down) - tone(p - down);
      sx += gx * gx * gx * gx;
      sy += gy * gy * gy * gy;
    }
  }
  outColor = vec4(vec3(pow(min(sx, sy) / 36.0, 0.25)), 1.0);
}`;
  var POOL_FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uInk;
uniform vec2 uResolution;
uniform vec2 uReach;

void main () {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float ink = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float trace = texture(uInk, uv + vec2(float(x), float(y)) * uReach).r;
      ink += smoothstep(0.09, 0.17, trace)
        * (2.0 - abs(float(x))) * (2.0 - abs(float(y)));
    }
  }
  outColor = vec4(vec3(smoothstep(0.0, 0.75, ink / 16.0)), 1.0);
}`;
  var COPY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFrameTex;
void main () {
  outColor = texture(uFrameTex, vUv);
}`;
  var FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uContent;
uniform sampler2D uPrev;
uniform sampler2D uKeep;
uniform vec2 uSize;
uniform vec4 uFrame;
uniform vec4 uTex;
uniform float uRadius;
uniform float uPixelRatio;
uniform float uHasContent;
uniform float uHasKeep;
uniform float uSeed;
uniform float uHold;
uniform float uTime;
uniform float uAmp;
uniform float uTextAmp;
uniform float uLegibility;
uniform float uVeil;
uniform vec3 uFocus;
uniform vec4 uClip; // [site patch] x, y, w, h in CSS px; w <= 0 means no clip
uniform vec4 uSpotBox[8]; // [site patch] x, y, w, h in CSS px
uniform float uSpotRadius[8]; // [site patch] CSS px
uniform float uSpotCount; // [site patch] 0 = spots off
uniform vec2 uAxis;
uniform float uSlices;
uniform float uShift;
uniform float uBlocks;
uniform float uBlockSize;
uniform float uWave;
uniform float uJitter;
uniform float uRoll;
uniform float uSmear;
uniform float uPixelate;
uniform float uPixelSize;
uniform float uMosh;
uniform float uMoshStep;
uniform float uCorrupt;
uniform float uBars;
uniform float uNoise;
uniform float uScanlines;
uniform float uFlicker;
uniform vec2 uSplit;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uMixA;
uniform vec3 uMixB;
uniform vec3 uMixC;

float hash12 (vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 frameUv (vec2 P) {
  vec2 p = P / uFrame.zw;
  if (uRoll != 0.0) p.y = fract(p.y);
  return clamp(p, 0.0005, 0.9995);
}

vec4 page (vec2 P) {
  vec2 t = frameUv(P) * uTex.xy + uTex.zw;
  vec2 inside = step(vec2(0.0), t) * step(t, vec2(1.0));
  return texture(uContent, t) * inside.x * inside.y;
}

vec2 snap (vec2 P, float grid) {
  return grid > 0.0 ? (floor(P / grid) + 0.5) * grid : P;
}

float keepAt (vec2 P) {
  return texture(uKeep, frameUv(P) * uTex.xy + uTex.zw).r;
}

void veil (inout vec3 rgb, inout float a, vec3 tint, float o) {
  o = clamp(o, 0.0, 1.0);
  float next = o + a * (1.0 - o);
  rgb = (tint * o + rgb * a * (1.0 - o)) / max(next, 0.0001);
  a = next;
}

void main () {
  vec2 S = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 P = S - uFrame.xy;
  float framed = step(0.0, P.x) * step(0.0, P.y)
    * step(P.x, uFrame.z) * step(P.y, uFrame.w);
  bool content = uHasContent * framed > 0.5;

  float e = uAmp;
  // [site patch] Spots: each element box glitches like the cursor focus centred on it.
  if (uSpotCount > 0.5 && e > 0.0) {
    vec2 cellId = floor(S / 28.0);
    float pickCell = hash12(cellId + uSeed * 0.37) * 0.998 + 0.001;
    float hit = 0.0;
    for (int i = 0; i < 8; i++) {
      if (float(i) >= uSpotCount) break;
      vec4 b = uSpotBox[i];
      float inside = step(b.x, S.x) * step(b.y, S.y)
        * step(S.x, b.x + b.z) * step(S.y, b.y + b.w);
      float d = distance((cellId + 0.5) * 28.0, b.xy + b.zw * 0.5) / max(uSpotRadius[i], 1.0);
      hit = max(hit, inside * step(pickCell, 1.0 - smoothstep(0.35, 1.0, d)));
    }
    e *= hit;
  } else if (uFocus.z > 0.0 && e > 0.0) {
    vec2 spot = floor(S / 28.0);
    float d = distance((spot + 0.5) * 28.0, uFocus.xy) / uFocus.z;
    float local = 1.0 - smoothstep(0.35, 1.0, d);
    e *= step(hash12(spot + uSeed * 0.37) * 0.998 + 0.001, local);
  }
  // [site patch] Nothing glitches outside the clip box.
  if (uClip.z > 0.0 && e > 0.0) {
    e *= step(uClip.x, S.x) * step(uClip.y, S.y)
      * step(S.x, uClip.x + uClip.z) * step(S.y, uClip.y + uClip.w);
  }
  float e1 = min(e, 1.0);

  vec2 T = uAxis;
  vec2 N = vec2(-uAxis.y, uAxis.x);
  float extent = abs(N.x) * uFrame.z + abs(N.y) * uFrame.w;
  float span = abs(T.x) * uFrame.z + abs(T.y) * uFrame.w;
  float across = dot(P, N) - min(0.0, N.x * uFrame.z) - min(0.0, N.y * uFrame.w);
  float tBase = min(0.0, T.x * uFrame.z) + min(0.0, T.y * uFrame.w);
  float thick = extent / uSlices;
  float band = floor(across / thick);

  vec2 Pd = P;
  float torn = 0.0;
  float tornDir = 0.0;
  float jumped = 0.0;

  if (e > 0.001) {
    Pd += T * (sin(across * 0.035 + uTime * 9.0) + 0.5 * sin(across * 0.091 - uTime * 14.0))
      * uWave * e * 0.67;

    float row = floor(across / 2.0);
    Pd += T * (hash12(vec2(row, uSeed + 57.0)) - 0.5) * 2.0 * uJitter * e;

    float pick = hash12(vec2(band, uSeed));
    float tear = step(1.0 - 0.3 * e1, pick);
    tornDir = hash12(vec2(band, uSeed + 13.0)) * 2.0 - 1.0;
    Pd += T * tear * tornDir * e * uShift;
    torn = tear;

    float sub = floor(across / thick * 7.0);
    Pd += T * (hash12(vec2(sub, uSeed + 29.0)) - 0.5) * e * uNoise * 2.0;

    vec2 cell = floor(Pd / vec2(uBlockSize * 1.75, uBlockSize));
    float br = hash12(cell + uSeed * 0.0173);
    if (br > 1.0 - 0.14 * uBlocks * e1) {
      vec2 jump = vec2(
        hash12(cell + uSeed + 3.1) - 0.5,
        hash12(cell + uSeed + 7.7) - 0.5
      );
      Pd += jump * vec2(1.5, 0.25) * uBlockSize * e;
      jumped = 1.0;
    }

    Pd.y += uRoll * uFrame.w;
  }

  float k = 0.0;
  float still = 0.0;
  if (uHasKeep > 0.5 && content) {
    k = max(keepAt(P), keepAt(Pd));
    still = step(0.5, k) * (1.0 - uTextAmp);
    if (still > 0.5) Pd = P;
  }

  vec2 Px = Pd;
  float grid = 0.0;
  if (e > 0.001) {
    if (uSmear > 0.0) {
      float wide = floor(across / (thick * 1.5));
      float lane = hash12(vec2(wide, uHold + 3.0)) > 0.5
        ? wide * 7.0 + 0.5
        : floor(across / (thick * 0.375));
      float chance = hash12(vec2(lane, uHold + 71.0));
      if (chance > 1.0 - 0.45 * uSmear * e1) {
        float anchor = tBase + hash12(vec2(lane, uHold + 83.0)) * span;
        float reach = (0.15 + 0.85 * hash12(vec2(lane, uHold + 97.0))) * span * 0.7 * e1;
        float way = hash12(vec2(lane, uHold + 101.0)) > 0.5 ? 1.0 : -1.0;
        float rel = (dot(Pd, T) - anchor) * way;
        if (rel > 0.0 && rel < reach) Px -= T * rel * way;
      }
    }
    if (uPixelate > 0.0) {
      vec2 region = floor(P / (uBlockSize * vec2(3.5, 2.0)));
      if (hash12(region + uHold * 0.731 + 5.0) < uPixelate * e1) {
        grid = uPixelSize * exp2(floor(hash12(region + uHold + 19.0) * 3.0));
      }
    }
  }

  float calm = 1.0;
  if (uHasKeep > 0.5 && content) {
    k = max(k, keepAt(snap(Px, grid)));
    calm = 1.0 - clamp(k * uLegibility * 2.0, 0.0, 1.0);
    if (calm < 0.5) {
      Px = Pd;
      grid = 0.0;
    }
  }

  vec3 rgb = vec3(0.0);
  float a = 0.0;
  float cap = 1.0;
  if (content) {
    vec2 split = uSplit * e * (1.0 - still);
    if (uHasKeep > 0.5 && uTextAmp < 0.5 && max(keepAt(Px + split), keepAt(Px - split)) > 0.5) {
      split = vec2(0.0);
    }
    vec4 c = page(snap(Px, grid));
    rgb = c.rgb * uMixC
      + page(snap(Px + split, grid)).rgb * uMixA
      + page(snap(Px - split, grid)).rgb * uMixB;
    a = c.a;
  } else {
    cap = uVeil;
  }

  if (e > 0.001) {
    if (!content) {
      float edge = 1.0 - step(1.5, fract(across / thick) * thick);
      veil(rgb, a, tornDir > 0.0 ? uColorA : uColorB, torn * abs(tornDir) * 0.16 * cap);
      veil(rgb, a, vec3(1.0), torn * edge * 0.5 * e1 * cap);
      veil(rgb, a, uColorB, jumped * 0.2 * cap);
    }

    if (uCorrupt > 0.0) {
      float form = hash12(vec2(uHold, 3.0));
      vec2 shape = form < 0.34 ? vec2(1.75, 1.0)
        : form < 0.67 ? vec2(3.5, 0.5)
        : vec2(0.875, 0.5);
      vec2 cc = floor(P / (shape * uBlockSize));
      if (hash12(cc + uHold * 1.37 + 11.0) < 0.3 * uCorrupt * e1) {
        float op = floor(hash12(cc + uHold + 23.0) * 5.0);
        if (content) {
          vec3 x = rgb;
          if (op < 1.0) x = x.gbr;
          else if (op < 2.0) x = 1.0 - x;
          else if (op < 3.0) x = mix(uColorA, uColorB, step(0.5, dot(x, vec3(0.299, 0.587, 0.114))));
          else if (op < 4.0) x = abs(x - uColorB);
          else x = floor(x * 3.0 + 0.5) / 3.0;
          rgb = mix(rgb, x, calm);
        } else {
          veil(rgb, a, op < 2.5 ? uColorA : uColorB, 0.45 * cap);
        }
      }
    }

    if (uBars > 0.0) {
      for (int i = 0; i < 2; i++) {
        float tall = i == 0 ? 5.0 : 17.0;
        float lane = floor(across / tall) + float(i) * 311.0;
        if (hash12(vec2(lane, uSeed + 61.0)) < 0.07 * uBars * e1) {
          float from = tBase + hash12(vec2(lane, uSeed + 67.0)) * span;
          float len = 40.0 + hash12(vec2(lane, uSeed + 73.0)) * span * 0.6;
          float at = dot(P, T);
          if (at > from && at < from + len) {
            float kind = hash12(vec2(lane, uSeed + 79.0));
            vec3 tint = kind < 0.3 ? uColorA
              : kind < 0.6 ? uColorB
              : kind < 0.72 ? vec3(1.0)
              : kind < 0.84 ? vec3(0.0)
              : vec3(hash12(floor(S / 2.0) + uSeed * 3.1));
            veil(rgb, a, tint, calm * cap);
          }
        }
      }
    }

    if (uNoise > 0.001) {
      float grain = hash12(S * uPixelRatio + uSeed * 5.3) - 0.5;
      float line = floor(S.y * uPixelRatio);
      float flick = hash12(vec2(line, uSeed + 41.0));
      float lines = step(0.985 - 0.01 * uNoise * e, flick);
      float add = (grain * 0.22 + lines * 0.35) * uNoise * e1;
      if (content) rgb += add * a;
      else veil(rgb, a, vec3(step(0.0, add)), abs(add) * 1.6 * cap);
    }

    if (uScanlines > 0.0) {
      float dark = mod(floor(S.y / 2.0), 2.0) * 0.35 * uScanlines * e1;
      if (content) rgb *= 1.0 - dark;
      else veil(rgb, a, vec3(0.0), dark * cap);
    }

    if (uFlicker > 0.0) {
      float f = (hash12(vec2(uSeed, 91.0)) - 0.65) * 0.6 * uFlicker * e1;
      if (content) rgb *= 1.0 + f;
      else veil(rgb, a, vec3(step(0.0, f)), abs(f) * 0.6 * cap);
    }

    if (uRoll != 0.0 && content) {
      float turn = fract(Px.y / uFrame.w);
      float seam = min(turn, 1.0 - turn) * uFrame.w;
      rgb *= 1.0 - (1.0 - smoothstep(0.0, 12.0, seam)) * 0.85 * (1.0 - still);
    }
  }

  vec4 cur = vec4(clamp(rgb, 0.0, 1.0) * a, a);
  if (content) {
    vec2 mid = uFrame.zw * 0.5;
    vec2 q = abs(P - mid) - mid + uRadius;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
    cur *= clamp(0.5 - sd * uPixelRatio, 0.0, 1.0);
  }

  if (uMosh > 0.0 && e > 0.001 && content) {
    vec2 mc = floor(P / vec2(uBlockSize * 1.75, uBlockSize));
    if (hash12(mc + uHold * 0.513 + 31.0) < 0.75 * uMosh * e1) {
      vec2 drift = vec2(hash12(mc + uHold + 41.0), hash12(mc + uHold + 43.0)) - 0.5;
      drift = normalize(drift + 0.0001) * (1.0 + 5.0 * hash12(mc + 47.0)) * uMoshStep;
      vec2 from = clamp((S + drift) / uSize, 0.001, 0.999);
      cur = mix(cur, texture(uPrev, vec2(from.x, 1.0 - from.y)), calm);
    }
  }

  outColor = cur;
}`;
  function supportsHtmlInCanvas() {
    if (typeof document === "undefined" || isHtmlInCanvasBlocked()) return false;
    const probe = document.createElement("canvas");
    const ctx = probe.getContext("2d");
    return Boolean(
      ctx && typeof ctx.drawElementImage === "function" && typeof probe.requestPaint === "function"
    );
  }
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }
  function sameValue(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every((item, index) => item === b[index]);
    }
    return a === b;
  }
  function resolveGlitchOptions(options) {
    const preset = options.preset ?? DEFAULTS.preset;
    const base = {
      ...DEFAULTS,
      ...GLITCH_PRESETS[preset] ?? {},
      preset
    };
    return { ...base, ...resolveOptions(base, options) };
  }
  function mediaSize(media) {
    if (media instanceof HTMLVideoElement) return [media.videoWidth, media.videoHeight];
    if (media instanceof HTMLImageElement) return [media.naturalWidth, media.naturalHeight];
    return [media.width, media.height];
  }
  function mediaReady(media) {
    if (media instanceof HTMLVideoElement) return media.readyState >= 2 && media.videoWidth > 0;
    if (media instanceof HTMLImageElement) return media.complete && media.naturalWidth > 0;
    return media.width > 0 && media.height > 0;
  }
  function fitTransform(fit, frameW, frameH, mediaW, mediaH, posX = 0.5, posY = 0.5) {
    const frame = frameW / Math.max(frameH, 1);
    const media = mediaW / Math.max(mediaH, 1);
    let sx = 1;
    let sy = 1;
    if (fit === "cover") {
      if (media > frame) sx = frame / media;
      else sy = media / frame;
    } else if (fit !== "fill") {
      if (media > frame) sy = media / frame;
      else sx = frame / media;
    }
    return [sx, sy, (1 - sx) * posX, (1 - sy) * posY];
  }
  function createGlitch(elements, options = {}) {
    let raw = { ...options };
    const config = resolveGlitchOptions(raw);
    const { output } = elements;
    const source = elements.source ?? null;
    const content = elements.content ?? null;
    const gl = output.getContext("webgl2", {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: true
    });
    if (!gl || gl.isContextLost()) return null;
    const sourceCtx = source ? source.getContext("2d") : null;
    const paintable = source;
    const htmlInCanvas = Boolean(
      !isHtmlInCanvasBlocked() && source && content && source.contains(content) && sourceCtx && typeof sourceCtx.drawElementImage === "function" && typeof paintable?.requestPaint === "function"
    );
    if (htmlInCanvas) prepareHtmlInCanvas(source, content);
    let contentDirty = false;
    let destroyed = false;
    let wake = () => {
    };
    if (htmlInCanvas) {
      paintable.onpaint = () => {
        try {
          sourceCtx.reset();
          drawHtmlInCanvas(source, sourceCtx, content);
          contentDirty = true;
          wake();
        } catch {
        }
      };
    }
    function compile(type, text) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Glitch shader error:", gl.getShaderInfoLog(shader));
      }
      return shader;
    }
    function link(fragSource) {
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, fragSource);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      const uniforms = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      return { program, vs, fs, uniforms };
    }
    const glitch = link(FRAG);
    const inkPass = link(INK_FRAG);
    const poolPass = link(POOL_FRAG);
    const copyPass = link(COPY_FRAG);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    function makeTexture() {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0])
      );
      return texture;
    }
    const contentTexture = makeTexture();
    const inkTexture = makeTexture();
    const keepTexture = makeTexture();
    const feedback = [makeTexture(), makeTexture()];
    const fbo = gl.createFramebuffer();
    let inkW = 1;
    let inkH = 1;
    let hasKeep = false;
    let feedbackW = 0;
    let feedbackH = 0;
    let feedbackIndex = 0;
    let primed = false;
    const styleWidth = output.style.width;
    const styleHeight = output.style.height;
    let dpr = 1;
    let contentScaleX = 1;
    let contentScaleY = 1;
    function syncCanvasSize() {
      if (htmlInCanvas) {
        const cw = content.clientWidth;
        const ch = content.clientHeight;
        if (cw > 0 && ch > 0) {
          const wpx = `${cw}px`;
          const hpx = `${ch}px`;
          if (output.style.width !== wpx) output.style.width = wpx;
          if (output.style.height !== hpx) output.style.height = hpx;
        }
        contentScaleX = Math.min(1, cw / Math.max(source.clientWidth, 1));
        contentScaleY = Math.min(1, ch / Math.max(source.clientHeight, 1));
      }
      dpr = getCanvasPixelRatio(output, gl);
      const width = Math.max(1, Math.round(output.clientWidth * dpr));
      const height = Math.max(1, Math.round(output.clientHeight * dpr));
      if (output.width !== width || output.height !== height) {
        output.width = width;
        output.height = height;
      }
      if (htmlInCanvas) {
        const sourceWidth = Math.max(1, Math.round(source.clientWidth * dpr));
        const sourceHeight = Math.max(1, Math.round(source.clientHeight * dpr));
        if (source.width !== sourceWidth || source.height !== sourceHeight) {
          source.width = sourceWidth;
          source.height = sourceHeight;
        }
        paintable.requestPaint();
      }
      stale = true;
    }
    function drawTo(texture, width, height) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, texture ? fbo : null);
      if (texture) {
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          texture,
          0
        );
      }
      gl.viewport(0, 0, width, height);
    }
    function uploadContent() {
      if (!htmlInCanvas || !contentDirty) return;
      contentDirty = false;
      gl.bindTexture(gl.TEXTURE_2D, contentTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source
      );
      if (clamp(config.legibility, 0, 1) <= 0) {
        hasKeep = false;
        return;
      }
      const cssW = Math.max(source.clientWidth, 1);
      const cssH = Math.max(source.clientHeight, 1);
      const nextW = Math.max(1, Math.ceil(cssW / 8));
      const nextH = Math.max(1, Math.ceil(cssH / 8));
      if (nextW !== inkW || nextH !== inkH) {
        inkW = nextW;
        inkH = nextH;
        for (const texture of [inkTexture, keepTexture]) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            inkW,
            inkH,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null
          );
        }
      }
      gl.activeTexture(gl.TEXTURE0);
      drawTo(inkTexture, inkW, inkH);
      gl.useProgram(inkPass.program);
      gl.bindTexture(gl.TEXTURE_2D, contentTexture);
      gl.uniform1i(inkPass.uniforms.uContent, 0);
      gl.uniform2f(inkPass.uniforms.uResolution, inkW, inkH);
      gl.uniform2f(inkPass.uniforms.uTexel, 1 / cssW, 1 / cssH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawTo(keepTexture, inkW, inkH);
      gl.useProgram(poolPass.program);
      gl.bindTexture(gl.TEXTURE_2D, inkTexture);
      gl.uniform1i(poolPass.uniforms.uInk, 0);
      gl.uniform2f(poolPass.uniforms.uResolution, inkW, inkH);
      gl.uniform2f(poolPass.uniforms.uReach, 10 / cssW, 10 / cssH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      hasKeep = true;
    }
    let owned = null;
    let ownedSrc = "";
    let media = null;
    let found = null;
    let foundRadius = 0;
    let foundFit = "fill";
    let foundAt = -1;
    let uploaded = null;
    let mediaDirty = false;
    let lastVideoTime = -1;
    let mediaW = 1;
    let mediaH = 1;
    const blocked = /* @__PURE__ */ new WeakSet();
    function releaseOwned() {
      if (owned instanceof HTMLVideoElement) {
        owned.pause();
        owned.removeAttribute("src");
        owned.load();
      } else if (owned) {
        owned.onload = null;
        owned.onerror = null;
      }
      owned = null;
      ownedSrc = "";
    }
    function syncMedia() {
      if (htmlInCanvas) return;
      if (config.media) {
        releaseOwned();
        media = config.media;
      } else if (config.src) {
        if (config.src !== ownedSrc) {
          releaseOwned();
          const url = config.src;
          ownedSrc = url;
          const settle = () => {
            if (destroyed || ownedSrc !== url) return;
            mediaDirty = true;
            wake();
          };
          if (VIDEO_URL.test(url)) {
            const video = document.createElement("video");
            video.crossOrigin = "anonymous";
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.preload = "auto";
            video.addEventListener("loadeddata", settle);
            video.addEventListener("error", () => {
              if (!destroyed) console.warn("Glitch could not load its video:", url);
            });
            video.src = url;
            video.play().catch(() => {
            });
            owned = video;
          } else {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.decoding = "async";
            img.onload = settle;
            img.onerror = () => {
              if (!destroyed) console.warn("Glitch could not load its image:", url);
            };
            img.src = url;
            owned = img;
          }
        }
        media = owned;
      } else {
        releaseOwned();
        media = null;
      }
      uploaded = null;
      mediaDirty = true;
    }
    function findMedia() {
      found = null;
      if (!content) return;
      const bounds = rectCache.current;
      let best = 0;
      for (const el of content.querySelectorAll(
        "img, video"
      )) {
        if (blocked.has(el) || !mediaReady(el)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 48 || rect.height < 48) continue;
        const w = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left);
        const h = Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top);
        if (w <= 0 || h <= 0 || w * h <= best) continue;
        best = w * h;
        found = el;
      }
      if (found) {
        const style = getComputedStyle(found);
        foundRadius = parseFloat(style.borderTopLeftRadius) || 0;
        foundFit = style.objectFit || "fill";
      }
    }
    let scaled = null;
    let uploadedW = 0;
    function fitted(target, needW, needH) {
      const scale = Math.max(needW / target.naturalWidth, needH / target.naturalHeight);
      if (scale >= 0.67) return target;
      scaled ?? (scaled = document.createElement("canvas"));
      scaled.width = Math.max(1, Math.round(target.naturalWidth * scale));
      scaled.height = Math.max(1, Math.round(target.naturalHeight * scale));
      const ctx = scaled.getContext("2d");
      if (!ctx) return target;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(target, 0, 0, scaled.width, scaled.height);
      return scaled;
    }
    function uploadMedia(target, needW, needH) {
      if (!mediaReady(target)) return false;
      const video = target instanceof HTMLVideoElement ? target : null;
      const image = target instanceof HTMLImageElement ? target : null;
      const fresh = uploaded !== target || (image ? needW > uploadedW * 1.25 || needW < uploadedW * 0.5 : false) || (video ? video.currentTime !== lastVideoTime : target instanceof HTMLCanvasElement);
      if (!fresh) return true;
      try {
        gl.bindTexture(gl.TEXTURE_2D, contentTexture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          image ? fitted(image, needW, needH) : target
        );
      } catch (error) {
        blocked.add(target);
        if (target === media) {
          console.warn("Glitch could not read its media (is it missing CORS headers?):", error);
          media = null;
        }
        return false;
      }
      uploaded = target;
      uploadedW = needW;
      if (video) lastVideoTime = video.currentTime;
      [mediaW, mediaH] = mediaSize(target);
      return true;
    }
    function ensureFeedback() {
      if (feedbackW === output.width && feedbackH === output.height) return;
      feedbackW = output.width;
      feedbackH = output.height;
      for (const texture of feedback) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          feedbackW,
          feedbackH,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null
        );
      }
      primed = false;
    }
    let auto = true;
    let onHover = false;
    let onClick = false;
    let onScroll = false;
    function syncTriggers() {
      const list = Array.isArray(config.trigger) ? config.trigger : [config.trigger];
      auto = list.includes("auto");
      onHover = list.includes("hover");
      onClick = list.includes("click");
      onScroll = list.includes("scroll");
      if (auto && burstAt === Infinity) burstAt = time + 0.6;
    }
    let time = 0;
    let burstAt = Infinity;
    let burstSeed = 1;
    let envelope = 0;
    let energy = 0;
    let rollAt = 0;
    let tokens = Infinity;
    let textOpen = true;
    let stale = true;
    function hash(n) {
      const s = Math.sin(n * 127.1) * 43758.5453;
      return s - Math.floor(s);
    }
    function advanceTimeline(delta) {
      time += delta;
      const rate = clamp(config.rate, 1, 60);
      const stutter = 0.7 + 0.3 * hash(burstSeed + Math.floor(time * rate));
      const duration = Math.max(config.duration, 0.05);
      let level = 0;
      if (auto && config.interval <= 0) {
        level = 1;
      } else {
        const sinceBurst = time - burstAt;
        if (sinceBurst >= 0 && sinceBurst < duration) {
          level = (1 - Math.pow(sinceBurst / duration, 2)) * stutter;
        } else if (sinceBurst >= duration) {
          burstSeed = Math.floor(Math.random() * 1e3);
          burstAt = auto ? time + Math.max(config.interval, 0.3) * (0.75 + 0.5 * Math.random()) : Infinity;
        }
      }
      energy *= Math.pow(0.5, delta / (duration * 0.6));
      if (energy < 0.02) energy = 0;
      envelope = Math.max(level, Math.min(energy, 1) * stutter);
      if (envelope > 0 && config.roll > 0) {
        rollAt += delta * config.roll * (0.5 + 2 * hash(burstSeed + 5)) * (hash(burstSeed + 9) > 0.5 ? 1 : -1);
      } else {
        rollAt = 0;
      }
      const guard = clamp(config.legibility, 0, 1);
      if (guard <= 0) {
        textOpen = true;
      } else if (guard >= 1) {
        textOpen = false;
      } else {
        const share = 1 - guard;
        const most = share * 3.4;
        if (tokens > most) tokens = most;
        if (envelope > 0 && textOpen) {
          tokens -= delta;
          if (tokens <= 0) {
            tokens = 0;
            textOpen = false;
          }
        } else {
          tokens = Math.min(most, tokens + delta * share / (1 - share));
          if (tokens >= most * 0.7) textOpen = true;
        }
      }
    }
    const rectCache = createRectCache(output);
    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    let lastX = 0;
    let lastY = 0;
    let tracking = false;
    function mixWeights() {
      const a = config.colorA;
      const b = config.colorB;
      const wa = [];
      const wb = [];
      const wc = [];
      for (let i = 0; i < 3; i++) {
        const x = clamp(a[i] ?? 0, 0, 1);
        const y = clamp(b[i] ?? 0, 0, 1);
        const rest = Math.max(0, 1 - x - y);
        const total = x + y + rest;
        wa.push(x / total);
        wb.push(y / total);
        wc.push(rest / total);
      }
      return { wa, wb, wc };
    }
    function render(delta) {
      mediaDirty = false;
      uploadContent();
      const cssW = Math.max(output.clientWidth, 1);
      const cssH = Math.max(output.clientHeight, 1);
      const amp = envelope * Math.max(config.intensity, 0);
      let hasContent = htmlInCanvas;
      let frameX = 0;
      let frameY = 0;
      let frameW = cssW;
      let frameH = cssH;
      let radius = 0;
      let tex = [contentScaleX, contentScaleY, 0, 0];
      if (!htmlInCanvas) {
        if (media) {
          hasContent = uploadMedia(media, output.width, output.height);
          if (hasContent) tex = fitTransform(config.fit, cssW, cssH, mediaW, mediaH);
        }
        if (!media && amp > 0) {
          if (!found || !found.isConnected || time - foundAt > 0.5) {
            findMedia();
            foundAt = time;
          }
          const ratio = output.width / cssW;
          while (found) {
            const size = found.getBoundingClientRect();
            if (uploadMedia(found, size.width * ratio, size.height * ratio)) break;
            findMedia();
          }
          if (found) {
            const bounds = output.getBoundingClientRect();
            const rect = found.getBoundingClientRect();
            hasContent = true;
            frameX = rect.left - bounds.left;
            frameY = rect.top - bounds.top;
            frameW = Math.max(rect.width, 1);
            frameH = Math.max(rect.height, 1);
            radius = Math.min(foundRadius, frameW / 2, frameH / 2);
            tex = fitTransform(
              foundFit === "cover" || foundFit === "fill" ? foundFit : "contain",
              frameW,
              frameH,
              mediaW,
              mediaH
            );
          }
        }
        if (!media && amp <= 0) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, output.width, output.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          primed = false;
          return;
        }
      }
      const moshing = config.mosh > 0 && amp > 0 && hasContent;
      if (moshing) ensureFeedback();
      else primed = false;
      const rate = clamp(config.rate, 1, 60);
      const angle = config.angle * Math.PI / 180;
      const splitAngle = config.rgbAngle * Math.PI / 180;
      const split = Math.max(config.rgbShift, 0);
      const guard = clamp(config.legibility, 0, 1);
      const { wa, wb, wc } = mixWeights();
      const u = glitch.uniforms;
      gl.useProgram(glitch.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, contentTexture);
      gl.uniform1i(u.uContent, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, feedback[feedbackIndex]);
      gl.uniform1i(u.uPrev, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, keepTexture);
      gl.uniform1i(u.uKeep, 2);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(u.uSize, cssW, cssH);
      gl.uniform4f(u.uFrame, frameX, frameY, frameW, frameH);
      gl.uniform4f(u.uTex, tex[0], tex[1], tex[2], tex[3]);
      gl.uniform1f(u.uRadius, radius);
      gl.uniform1f(u.uPixelRatio, output.width / cssW);
      gl.uniform1f(u.uHasContent, hasContent ? 1 : 0);
      gl.uniform1f(u.uHasKeep, htmlInCanvas && hasKeep && guard > 0 ? 1 : 0);
      gl.uniform1f(u.uSeed, Math.floor(time * rate) + burstSeed);
      gl.uniform1f(u.uHold, Math.floor(time * rate / 4) + burstSeed);
      gl.uniform1f(u.uTime, time % 1e3);
      gl.uniform1f(u.uAmp, amp);
      gl.uniform1f(u.uTextAmp, textOpen ? 1 : 0);
      gl.uniform1f(u.uLegibility, guard);
      gl.uniform1f(u.uVeil, 1 - 0.7 * guard);
      gl.uniform3f(
        u.uFocus,
        pointerX,
        pointerY,
        hasPointer ? Math.max(config.radius, 0) : 0
      );
      // [site patch] Clip box, measured each frame so it follows scrolling/animation.
      if (config.clip && config.clip.isConnected) {
        const c = config.clip.getBoundingClientRect();
        const o = output.getBoundingClientRect();
        gl.uniform4f(u.uClip, c.left - o.left, c.top - o.top, Math.max(c.width, 1e-3), c.height);
      } else {
        gl.uniform4f(u.uClip, 0, 0, 0, 0);
      }
      // [site patch] Spot boxes, measured each frame like the clip box.
      const spots = Array.isArray(config.spots)
        ? config.spots.filter((spot) => spot && spot.el && spot.el.isConnected).slice(0, 8)
        : [];
      if (spots.length) {
        const o = output.getBoundingClientRect();
        const boxes = new Float32Array(32);
        const radii = new Float32Array(8);
        spots.forEach((spot, i) => {
          const r = spot.el.getBoundingClientRect();
          boxes.set([r.left - o.left, r.top - o.top, r.width, r.height], i * 4);
          radii[i] = spot.radius || Math.max(r.width, r.height) / 2;
        });
        gl.uniform4fv(u["uSpotBox[0]"], boxes);
        gl.uniform1fv(u["uSpotRadius[0]"], radii);
      }
      gl.uniform1f(u.uSpotCount, spots.length);
      gl.uniform2f(u.uAxis, Math.cos(angle), Math.sin(angle));
      gl.uniform1f(u.uSlices, Math.max(config.slices, 3));
      gl.uniform1f(u.uShift, Math.max(config.shift, 0));
      gl.uniform1f(u.uBlocks, clamp(config.blocks, 0, 1));
      gl.uniform1f(u.uBlockSize, Math.max(config.blockSize, 8));
      gl.uniform1f(u.uWave, Math.max(config.wave, 0));
      gl.uniform1f(u.uJitter, Math.max(config.jitter, 0));
      gl.uniform1f(u.uRoll, hasContent ? rollAt : 0);
      gl.uniform1f(u.uSmear, clamp(config.smear, 0, 1));
      gl.uniform1f(u.uPixelate, clamp(config.pixelate, 0, 1));
      gl.uniform1f(u.uPixelSize, Math.max(config.pixelSize, 2));
      gl.uniform1f(u.uMosh, moshing && primed ? clamp(config.mosh, 0, 1) : 0);
      gl.uniform1f(u.uMoshStep, Math.min(delta * 60, 2));
      gl.uniform1f(u.uCorrupt, clamp(config.corrupt, 0, 1));
      gl.uniform1f(u.uBars, clamp(config.bars, 0, 1));
      gl.uniform1f(u.uNoise, clamp(config.noise, 0, 1));
      gl.uniform1f(u.uScanlines, clamp(config.scanlines, 0, 1));
      gl.uniform1f(u.uFlicker, clamp(config.flicker, 0, 1));
      gl.uniform2f(u.uSplit, Math.cos(splitAngle) * split, Math.sin(splitAngle) * split);
      gl.uniform3f(u.uColorA, config.colorA[0], config.colorA[1], config.colorA[2]);
      gl.uniform3f(u.uColorB, config.colorB[0], config.colorB[1], config.colorB[2]);
      gl.uniform3f(u.uMixA, wa[0], wa[1], wa[2]);
      gl.uniform3f(u.uMixB, wb[0], wb[1], wb[2]);
      gl.uniform3f(u.uMixC, wc[0], wc[1], wc[2]);
      if (moshing) {
        const next = feedback[1 - feedbackIndex];
        drawTo(next, feedbackW, feedbackH);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        drawTo(null, output.width, output.height);
        gl.useProgram(copyPass.program);
        gl.bindTexture(gl.TEXTURE_2D, next);
        gl.uniform1i(copyPass.uniforms.uFrameTex, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        feedbackIndex = 1 - feedbackIndex;
        primed = true;
      } else {
        drawTo(null, output.width, output.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    let raf = 0;
    let lastTime = performance.now();
    let running = false;
    let visible = true;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    function playing() {
      return media instanceof HTMLVideoElement && !media.paused && !media.ended;
    }
    function frame(now) {
      if (destroyed) return;
      if (!visible) {
        running = false;
        return;
      }
      const delta = Math.min(Math.max((now - lastTime) / 1e3, 0), 1 / 30);
      lastTime = now;
      const wasActive = envelope > 0;
      if (!reducedMotion) {
        advanceTimeline(delta);
      } else {
        envelope = 0;
        energy = 0;
      }
      const fresh = playing() && media.currentTime !== lastVideoTime;
      if (envelope > 0 || wasActive || contentDirty || mediaDirty || fresh || stale) {
        stale = false;
        render(delta);
      }
      if (reducedMotion && !contentDirty && !mediaDirty && !playing()) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (destroyed || running || !visible) return;
      running = true;
      lastTime = performance.now();
      raf = requestAnimationFrame(frame);
    }
    wake = start;
    syncCanvasSize();
    syncTriggers();
    syncMedia();
    start();
    function onMotionChange() {
      reducedMotion = motionQuery.matches;
      stale = true;
      start();
    }
    motionQuery.addEventListener("change", onMotionChange);
    const observer = createCanvasResizeObserver(() => {
      syncCanvasSize();
      start();
    });
    observer.observe(output);
    if (content) observer.observe(content);
    let intersecting = true;
    function syncVisibility() {
      visible = intersecting && document.visibilityState !== "hidden";
      if (owned instanceof HTMLVideoElement) {
        if (visible) owned.play().catch(() => {
        });
        else owned.pause();
      }
      if (visible) {
        start();
      } else if (running) {
        cancelAnimationFrame(raf);
        running = false;
      }
    }
    const intersection = new IntersectionObserver((entries) => {
      intersecting = entries[entries.length - 1]?.isIntersecting ?? true;
      syncVisibility();
    });
    document.addEventListener("visibilitychange", syncVisibility);
    intersection.observe(output);
    function locate(event) {
      const rect = rectCache.current;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        tracking = false;
        return false;
      }
      pointerX = x;
      pointerY = y;
      hasPointer = true;
      return true;
    }
    function fire() {
      burstAt = time;
      burstSeed = Math.floor(Math.random() * 1e3);
      start();
    }
    function onPointerMove(event) {
      if (!locate(event)) return;
      if (tracking && onHover && !reducedMotion) {
        energy = Math.min(
          energy + Math.hypot(event.clientX - lastX, event.clientY - lastY) / 220,
          1.5
        );
        start();
      }
      lastX = event.clientX;
      lastY = event.clientY;
      tracking = true;
    }
    function onPointerDown(event) {
      if (locate(event) && onClick && !reducedMotion) fire();
    }
    const scrolled = /* @__PURE__ */ new WeakMap();
    function onScrollMove(event) {
      if (!onScroll || reducedMotion) return;
      const target = event.target;
      const top = target instanceof Element ? target.scrollTop : window.scrollY;
      const key = target instanceof Element ? target : document;
      const before = scrolled.get(key);
      scrolled.set(key, top);
      if (before === void 0) return;
      if (target instanceof Element && !target.contains(output) && !output.parentElement?.contains(target)) {
        return;
      }
      energy = Math.min(energy + Math.min(Math.abs(top - before) / 400, 0.6), 1.5);
      start();
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScrollMove, { capture: true, passive: true });
    return {
      setOptions(next) {
        raw = { ...raw, ...next };
        const resolved = resolveGlitchOptions(raw);
        const changed = Object.keys(resolved).filter(
          (key) => !sameValue(config[key], resolved[key])
        );
        if (!changed.length) return;
        Object.assign(config, resolved);
        if (changed.includes("src") || changed.includes("media")) syncMedia();
        if (changed.includes("trigger") || changed.includes("preset")) syncTriggers();
        if (changed.includes("legibility") && htmlInCanvas) contentDirty = true;
        if (changed.includes("burstKey") && !reducedMotion) fire();
        stale = true;
        start();
      },
      burst() {
        if (!reducedMotion) fire();
      },
      resize() {
        syncCanvasSize();
        start();
      },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        observer.disconnect();
        intersection.disconnect();
        rectCache.destroy();
        document.removeEventListener("visibilitychange", syncVisibility);
        motionQuery.removeEventListener("change", onMotionChange);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("scroll", onScrollMove, true);
        releaseOwned();
        output.style.width = styleWidth;
        output.style.height = styleHeight;
        for (const texture of [contentTexture, inkTexture, keepTexture, ...feedback]) {
          gl.deleteTexture(texture);
        }
        gl.deleteFramebuffer(fbo);
        for (const pass of [glitch, inkPass, poolPass, copyPass]) {
          gl.deleteProgram(pass.program);
          gl.deleteShader(pass.vs);
          gl.deleteShader(pass.fs);
        }
        gl.deleteBuffer(quad);
        if (htmlInCanvas) paintable.onpaint = null;
      }
    };
  }
  return __toCommonJS(glitch_core_exports);
})();
