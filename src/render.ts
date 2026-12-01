// SALT & THUNDER — software rasterizer, rebuilt from scratch.
// A plain RGB pixel buffer plus hard-edged drawing helpers. No blur,
// no soft glow anywhere: every shape has a crisp outline and solid fill.
// Sky and sea alone may use smooth vertical gradients.
import { GLYPHS } from "./font.ts";

export type RGB = [number, number, number];

// ---- palette ------------------------------------------------------------
export const INK: RGB = [22, 28, 38]; // near-black navy, outlines + text
export const NAVY: RGB = [16, 24, 42]; // deep navy background
export const NAVY2: RGB = [26, 38, 62]; // lighter navy panel
export const NAVY3: RGB = [38, 54, 86]; // navy highlight
export const GOLD: RGB = [232, 196, 106]; // gold trim + numbers
export const GOLDLT: RGB = [248, 216, 130]; // bright headline yellow
export const PARCH: RGB = [238, 222, 178]; // parchment panel
export const PARCH2: RGB = [245, 233, 201]; // light parchment
export const PARCHDK: RGB = [203, 182, 132]; // parchment edge / shadow
export const CREAM: RGB = [246, 238, 214]; // cream text
export const RED: RGB = [186, 52, 40]; // red accent
export const REDDK: RGB = [138, 34, 26]; // dark red
export const REDLT: RGB = [214, 84, 60]; // bright red
export const TEAL: RGB = [32, 84, 108]; // sea top
export const TEALDK: RGB = [16, 46, 74]; // sea deep
export const SEALT: RGB = [74, 132, 150]; // sea highlight line
export const SKY1: RGB = [236, 164, 104]; // sunset sky top
export const SKY2: RGB = [248, 205, 148]; // sunset sky horizon
export const SUN: RGB = [252, 232, 180]; // pale sun disc
export const HULL: RGB = [96, 60, 34]; // kestrel hull brown
export const HULLLT: RGB = [158, 106, 60]; // hull light side
export const HULLDK: RGB = [58, 34, 20]; // hull shadow side
export const SAIL: RGB = [243, 234, 208]; // cream sail
export const SAILSH: RGB = [212, 196, 158]; // sail shade
export const SAILDK: RGB = [176, 156, 116]; // sail dark edge
export const MAST: RGB = [70, 46, 28]; // masts + spars
export const RIG: RGB = [34, 26, 20]; // rigging lines
export const SKIN: RGB = [224, 182, 142]; // faces
export const COATRED: RGB = [178, 44, 36]; // mara's coat
export const LEAF: RGB = [96, 140, 78]; // isle green
export const LEAFDK: RGB = [64, 100, 56]; // isle dark

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

// shade(c, f): move colour toward white by fraction f (f=0 keeps c, f=1 white).
export function shade(c: RGB, f: number): RGB {
  return [
    Math.round(c[0] + (255 - c[0]) * f),
    Math.round(c[1] + (255 - c[1]) * f),
    Math.round(c[2] + (255 - c[2]) * f),
  ];
}

// darken(c, f): move colour toward black by fraction f.
export function dark(c: RGB, f: number): RGB {
  return [
    Math.round(c[0] * (1 - f)),
    Math.round(c[1] * (1 - f)),
    Math.round(c[2] * (1 - f)),
  ];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- canvas ---------------------------------------------------------------
export class Canvas {
  w: number;
  h: number;
  data: Uint8ClampedArray;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 3);
  }

  set(x: number, y: number, c: RGB): void {
    const xi = x | 0;
    const yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    const i = (yi * this.w + xi) * 3;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
  }

  blend(x: number, y: number, c: RGB, a: number): void {
    const xi = x | 0;
    const yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    const i = (yi * this.w + xi) * 3;
    this.data[i] = Math.round(this.data[i] * (1 - a) + c[0] * a);
    this.data[i + 1] = Math.round(this.data[i + 1] * (1 - a) + c[1] * a);
    this.data[i + 2] = Math.round(this.data[i + 2] * (1 - a) + c[2] * a);
  }

  get(x: number, y: number): RGB {
    const xi = clamp(x | 0, 0, this.w - 1);
    const yi = clamp(y | 0, 0, this.h - 1);
    const i = (yi * this.w + xi) * 3;
    return [this.data[i], this.data[i + 1], this.data[i + 2]];
  }

  fill(c: RGB): void {
    for (let i = 0; i < this.data.length; i += 3) {
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
    }
  }

  // Smooth vertical gradient (sky / sea only).
  vgrad(x: number, y: number, w: number, h: number, top: RGB, bottom: RGB): void {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x + w) | 0);
    const y1 = Math.min(this.h, (y + h) | 0);
    for (let yy = y0; yy < y1; yy++) {
      const t = h <= 1 ? 0 : (yy - y) / (h - 1);
      const c = mix(top, bottom, clamp(t, 0, 1));
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * this.w + xx) * 3;
        this.data[i] = c[0];
        this.data[i + 1] = c[1];
        this.data[i + 2] = c[2];
      }
    }
  }

  rect(x: number, y: number, w: number, h: number, c: RGB, outline?: RGB): void {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x + w) | 0);
    const y1 = Math.min(this.h, (y + h) | 0);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * this.w + xx) * 3;
        this.data[i] = c[0];
        this.data[i + 1] = c[1];
        this.data[i + 2] = c[2];
      }
    }
    if (outline) {
      this.line(x, y, x + w - 1, y, outline, 1);
      this.line(x, y + h - 1, x + w - 1, y + h - 1, outline, 1);
      this.line(x, y, x, y + h - 1, outline, 1);
      this.line(x + w - 1, y, x + w - 1, y + h - 1, outline, 1);
    }
  }

  // Hard-edged filled circle.
  disc(cx: number, cy: number, r: number, c: RGB): void {
    const ri = Math.max(0, Math.round(r));
    const cxi = Math.round(cx);
    const cyi = Math.round(cy);
    for (let dy = -ri; dy <= ri; dy++) {
      const dx = Math.floor(Math.sqrt(ri * ri - dy * dy));
      for (let xx = cxi - dx; xx <= cxi + dx; xx++) this.set(xx, cyi + dy, c);
    }
  }

  // Crisp disc with a lighter inner disc — hard edges, no blur.
  softDisc(cx: number, cy: number, r: number, c: RGB): void {
    this.disc(cx, cy, r, c);
    this.disc(cx - r * 0.18, cy - r * 0.18, r * 0.62, shade(c, 0.35));
  }

  // Disc with a small hard highlight offset up-left.
  litDisc(cx: number, cy: number, r: number, c: RGB): void {
    this.disc(cx, cy, r, c);
    this.disc(cx - r * 0.3, cy - r * 0.35, r * 0.42, shade(c, 0.55));
  }

  ring(cx: number, cy: number, r: number, c: RGB, thick: number): void {
    const ri = Math.round(r);
    const t = Math.max(1, Math.round(thick));
    for (let a = 0; a < 360; a += 1) {
      const rad = (a * Math.PI) / 180;
      for (let k = 0; k < t; k++) {
        this.set(
          Math.round(cx + Math.cos(rad) * (ri - k)),
          Math.round(cy + Math.sin(rad) * (ri - k)),
          c
        );
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
    const rxi = Math.max(1, Math.round(rx));
    const ryi = Math.max(1, Math.round(ry));
    const cxi = Math.round(cx);
    const cyi = Math.round(cy);
    for (let dy = -ryi; dy <= ryi; dy++) {
      const f = 1 - (dy * dy) / (ryi * ryi);
      const dx = Math.floor(rxi * Math.sqrt(Math.max(0, f)));
      for (let xx = cxi - dx; xx <= cxi + dx; xx++) this.set(xx, cyi + dy, c);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB, thick = 1): void {
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx - dy;
    const half = Math.floor(thick / 2);
    for (;;) {
      if (thick <= 1) this.set(ax, ay, c);
      else {
        for (let oy = -half; oy <= half; oy++)
          for (let ox = -half; ox <= half; ox++) this.set(ax + ox, ay + oy, c);
      }
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ax += sx;
      }
      if (e2 < dx) {
        err += dx;
        ay += sy;
      }
    }
  }

  curve(pts: [number, number][], c: RGB, thick = 1): void {
    for (let i = 0; i + 1 < pts.length; i++)
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, thick);
  }

  // Scanline-filled polygon, hard edges.
  poly(pts: [number, number][], c: RGB, outline?: RGB): void {
    if (pts.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    const y0 = Math.max(0, Math.ceil(minY));
    const y1 = Math.min(this.h - 1, Math.floor(maxY));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      const yc = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          const t = (yc - a[1]) / (b[1] - a[1]);
          xs.push(a[0] + t * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k]));
        const xb = Math.min(this.w - 1, Math.floor(xs[k + 1]));
        for (let x = xa; x <= xb; x++) this.set(x, y, c);
      }
    }
    if (outline) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        this.line(a[0], a[1], b[0], b[1], outline, 1);
      }
    }
  }

  // Polygon filled with a vertical gradient (top colour -> bottom colour).
  polyGrad(pts: [number, number][], top: RGB, bottom: RGB, outline?: RGB): void {
    if (pts.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    const y0 = Math.max(0, Math.ceil(minY));
    const y1 = Math.min(this.h - 1, Math.floor(maxY));
    const span = Math.max(1, maxY - minY);
    for (let y = y0; y <= y1; y++) {
      const c = mix(top, bottom, clamp((y - minY) / span, 0, 1));
      const xs: number[] = [];
      const yc = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          const t = (yc - a[1]) / (b[1] - a[1]);
          xs.push(a[0] + t * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k]));
        const xb = Math.min(this.w - 1, Math.floor(xs[k + 1]));
        for (let x = xa; x <= xb; x++) this.set(x, y, c);
      }
    }
    if (outline) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        this.line(a[0], a[1], b[0], b[1], outline, 1);
      }
    }
  }

  // Parchment panel: solid fill, 2px dark border, thin inner rule.
  panel(x: number, y: number, w: number, h: number, fillC: RGB = PARCH, borderC: RGB = INK): void {
    this.rect(x, y, w, h, fillC);
    this.rect(x, y, w, 2, borderC);
    this.rect(x, y + h - 2, w, 2, borderC);
    this.rect(x, y, 2, h, borderC);
    this.rect(x + w - 2, y, 2, h, borderC);
    this.rect(x + 4, y + 4, w - 8, 1, PARCHDK);
  }

  // Navy panel with a gold hairline border.
  navyPanel(x: number, y: number, w: number, h: number, fillC: RGB = NAVY2): void {
    this.rect(x, y, w, h, fillC);
    this.rect(x, y, w, 2, GOLD);
    this.rect(x, y + h - 2, w, 2, GOLD);
    this.rect(x, y, 2, h, GOLD);
    this.rect(x + w - 2, y, 2, h, GOLD);
  }

  // Horizontal status bar: background track + filled fraction + border.
  bar(x: number, y: number, w: number, h: number, frac: number, fillC: RGB, bgC: RGB = NAVY, borderC: RGB = INK): void {
    this.rect(x, y, w, h, bgC, borderC);
    const fw = Math.round((w - 4) * clamp(frac, 0, 1));
    if (fw > 0) this.rect(x + 2, y + 2, fw, h - 4, fillC);
  }

  // ---- bitmap text (font.ts glyphs are 5 wide x 7 tall) -------------------
  textW(s: string, scale: number): number {
    const up = s.toUpperCase();
    return up.length === 0 ? 0 : (up.length * 6 - 1) * scale;
  }

  textH(scale: number): number {
    return 7 * scale;
  }

  private drawGlyphs(x: number, y: number, s: string, scale: number, c: RGB): void {
    const up = s.toUpperCase();
    let cx = x;
    for (const ch of up) {
      const g = GLYPHS[ch] || GLYPHS[" "];
      for (let r = 0; r < 7; r++) {
        const row = g[r];
        for (let col = 0; col < 5; col++) {
          if (row[col] === "#") {
            for (let dy = 0; dy < scale; dy++)
              for (let dx = 0; dx < scale; dx++)
                this.set(cx + col * scale + dx, y + r * scale + dy, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  // Text with an optional hard dark outline (drawn as 8 offsets, no blur).
  text(x: number, y: number, s: string, scale: number, c: RGB, outline?: RGB): void {
    if (outline) {
      const o = scale >= 4 ? 2 : 1;
      const offs: [number, number][] = [
        [-o, 0], [o, 0], [0, -o], [0, o],
        [-o, -o], [o, -o], [-o, o], [o, o],
      ];
      for (const d of offs) this.drawGlyphs(x + d[0], y + d[1], s, scale, outline);
    }
    this.drawGlyphs(x, y, s, scale, c);
  }

  textC(cx: number, y: number, s: string, scale: number, c: RGB, outline?: RGB): void {
    const w = this.textW(s, scale);
    this.text(cx - Math.floor(w / 2), y, s, scale, c, outline);
  }
}

// ---- scene helpers ----------------------------------------------------------

// Big condensed headline: cream/yellow letters with a hard dark outline.
export function headline(c: Canvas, cx: number, y: number, s: string, scale: number, fillC: RGB = GOLDLT): void {
  c.textC(cx, y, s, scale, fillC, INK);
}

// Small dark chip label with parchment text.
export function chip(c: Canvas, x: number, y: number, w: number, h: number, s: string, scale: number): void {
  c.rect(x, y, w, h, INK);
  c.rect(x, y, w, 1, GOLD);
  c.rect(x, y + h - 1, w, 1, GOLD);
  c.textC(x + Math.floor(w / 2), y + Math.floor((h - 7 * scale) / 2), s, scale, CREAM);
}

// Row of small squares: `n` filled out of `total`.
export function dotBar(c: Canvas, x: number, y: number, n: number, total: number, size: number, fillC: RGB, emptyC: RGB = PARCHDK): void {
  for (let i = 0; i < total; i++) {
    const col = i < n ? fillC : emptyC;
    c.rect(x + i * (size + 2), y, size, size, col, INK);
  }
}

// Sunset sky band with a pale sun and flat hard-edged cloud bars.
export function skyGolden(c: Canvas, y0: number, y1: number): void {
  c.vgrad(0, y0, c.w, y1 - y0, SKY1, SKY2);
  c.disc(1052, 128, 34, SUN);
  c.ring(1052, 128, 34, shade(SUN, 0.4), 2);
  // flat cloud bars, hard edges
  c.rect(60, 96, 220, 10, shade(SKY1, 0.25));
  c.rect(120, 112, 150, 8, shade(SKY1, 0.35));
  c.rect(820, 70, 180, 9, shade(SKY1, 0.25));
  c.rect(180, 210, 260, 9, shade(SKY2, 0.1));
  c.rect(980, 216, 200, 8, shade(SKY2, 0.1));
}

// Dark storm sky (kept for the playable-game palette; shots use sunset).
export function skyStorm(c: Canvas, y0: number, y1: number): void {
  c.vgrad(0, y0, c.w, y1 - y0, [58, 54, 84], [30, 30, 52]);
  c.rect(80, y0 + 40, 300, 10, [72, 68, 100]);
  c.rect(700, y0 + 90, 340, 10, [72, 68, 100]);
}

// Sea with hard wave lines and whitecaps. Deterministic from `seed`.
export function sea(c: Canvas, x: number, y: number, w: number, h: number, base: RGB, seed: number): void {
  c.vgrad(x, y, w, h, base, dark(base, 0.45));
  const rng = mulberry32(seed);
  const rows = Math.floor(h / 26);
  for (let r = 0; r < rows; r++) {
    const yy = y + 14 + r * 26;
    const ph = rng() * 6.28;
    const amp = 3 + rng() * 3;
    const pts: [number, number][] = [];
    for (let xx = x; xx <= x + w; xx += 24) {
      pts.push([xx, yy + Math.round(Math.sin(xx * 0.02 + ph) * amp)]);
    }
    c.curve(pts, mix(base, SEALT, 0.45), 2);
    // a few whitecap dashes on the crest
    for (let k = 0; k < 5; k++) {
      const wx = x + Math.floor(rng() * w);
      c.line(wx, yy - 2, wx + 14 + Math.floor(rng() * 18), yy - 2, shade(base, 0.7), 2);
    }
  }
}

// Compass dial: parchment face, navy ring, cardinal letters, red needle.
export function compass(c: Canvas, cx: number, cy: number, r: number): void {
  c.disc(cx, cy, r, PARCH2);
  c.ring(cx, cy, r, INK, 3);
  c.ring(cx, cy, r - 5, GOLD, 1);
  for (let a = 0; a < 360; a += 30) {
    const rad = (a * Math.PI) / 180;
    const x0 = cx + Math.cos(rad) * (r - 12);
    const y0 = cy + Math.sin(rad) * (r - 12);
    const x1 = cx + Math.cos(rad) * (r - 6);
    const y1 = cy + Math.sin(rad) * (r - 6);
    c.line(x0, y0, x1, y1, INK, 1);
  }
  c.textC(cx, cy - r + 9, "N", 1, RED);
  c.textC(cx, cy + r - 16, "S", 1, INK);
  c.text(cx - r + 7, cy - 4, "W", 1, INK);
  c.text(cx + r - 12, cy - 4, "E", 1, INK);
  // needle: red north half, navy south half
  c.poly([[cx, cy - r + 18], [cx - 6, cy], [cx + 6, cy]], RED, INK);
  c.poly([[cx, cy + r - 18], [cx - 6, cy], [cx + 6, cy]], INK);
  c.disc(cx, cy, 4, GOLD);
  c.ring(cx, cy, 4, INK, 1);
  // tiny white ship silhouette in the lower half
  c.poly([[cx - 12, cy + 16], [cx + 12, cy + 16], [cx + 6, cy + 22], [cx - 6, cy + 22]], CREAM, INK);
  c.line(cx, cy + 16, cx, cy + 6, CREAM, 2);
}

// ---- people -----------------------------------------------------------------
// A small sailor standing at (x, y=feet), `hgt` pixels tall.
export function person(c: Canvas, x: number, y: number, hgt: number, coat: RGB, skin: RGB = SKIN): void {
  const s = hgt / 26;
  const xi = Math.round(x);
  const yi = Math.round(y);
  // legs
  c.line(xi - 2 * s, yi, xi - 3 * s, yi - 7 * s, INK, Math.max(1, Math.round(2 * s)));
  c.line(xi + 2 * s, yi, xi + 3 * s, yi - 7 * s, INK, Math.max(1, Math.round(2 * s)));
  // coat: flared trapezoid
  c.poly(
    [
      [xi - 4 * s, yi - 7 * s],
      [xi + 4 * s, yi - 7 * s],
      [xi + 6 * s, yi - 16 * s],
      [xi - 6 * s, yi - 16 * s],
    ],
    coat,
    INK
  );
  // belt + gold button
  c.line(xi - 5 * s, yi - 10 * s, xi + 5 * s, yi - 10 * s, GOLD, 1);
  // arms
  c.line(xi - 5 * s, yi - 15 * s, xi - 8 * s, yi - 9 * s, coat, Math.max(1, Math.round(2 * s)));
  c.line(xi + 5 * s, yi - 15 * s, xi + 8 * s, yi - 9 * s, coat, Math.max(1, Math.round(2 * s)));
  // head
  c.disc(xi, yi - 19 * s, 3.4 * s, skin);
  c.ring(xi, yi - 19 * s, 3.4 * s, INK, 1);
  // tricorn hat
  c.poly(
    [
      [xi - 6 * s, yi - 20 * s],
      [xi + 6 * s, yi - 20 * s],
      [xi + 3 * s, yi - 24 * s],
      [xi - 3 * s, yi - 24 * s],
    ],
    INK
  );
  c.line(xi - 6 * s, yi - 20 * s, xi + 6 * s, yi - 20 * s, GOLD, 1);
}

// ---- cannon + smoke ---------------------------------------------------------
export function cannon(c: Canvas, x: number, y: number, s: number, dir: number): void {
  // barrel points right when dir=1, left when dir=-1
  const bx = x + dir * 10 * s;
  c.line(x, y, bx, y - 4 * s, INK, Math.max(2, Math.round(5 * s)));
  c.disc(bx, y - 4 * s, 3 * s, INK);
  c.disc(x - dir * 2 * s, y + 2 * s, 4 * s, HULLDK);
  c.ring(x - dir * 2 * s, y + 2 * s, 4 * s, INK, 1);
  c.disc(x + dir * 6 * s, y + 2 * s, 4 * s, HULLDK);
  c.ring(x + dir * 6 * s, y + 2 * s, 4 * s, INK, 1);
}

// Crisp cannon smoke: a cluster of hard-edged puffs with dark outlines.
export function cannonSmoke(c: Canvas, x: number, y: number, s: number, seed: number): void {
  const rng = mulberry32(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const px = x + (rng() - 0.35) * 46 * s;
    const py = y - rng() * 26 * s - 4 * s;
    const pr = (9 + rng() * 9) * s;
    puffs.push([px, py, pr]);
  }
  puffs.sort((a, b) => a[2] - b[2]);
  for (const [px, py, pr] of puffs) {
    c.disc(px, py, pr, [226, 226, 218]);
    c.ring(px, py, pr, [120, 118, 110], 1);
    c.disc(px - pr * 0.25, py - pr * 0.25, pr * 0.5, [244, 244, 238]);
    c.disc(px + pr * 0.3, py + pr * 0.3, pr * 0.32, [196, 196, 188]);
  }
}

// ---- tall ship --------------------------------------------------------------
// Draws a real tall ship facing right. (cx, wy) = centre of the waterline,
// L = hull length in px. opts pick the colours, mast count and details.
export interface ShipOpts {
  hull?: RGB;
  hullLt?: RGB;
  hullDk?: RGB;
  sail?: RGB;
  sailSh?: RGB;
  sailDk?: RGB;
  trim?: RGB;
  flag?: RGB;
  masts?: number; // 2 = sloop, 3 = galleon
  helm?: boolean; // draw Mara at the helm
  coat?: RGB; // helmsperson coat colour
  emblem?: boolean; // draw the gold K mark on the main course (Kestrel only)
}

export function ship(c: Canvas, cx: number, wy: number, L: number, o: ShipOpts = {}): void {
  const hull = o.hull || HULL;
  const hullLt = o.hullLt || HULLLT;
  const hullDk = o.hullDk || HULLDK;
  const sail = o.sail || SAIL;
  const sailSh = o.sailSh || SAILSH;
  const sailDk = o.sailDk || SAILDK;
  const trim = o.trim || GOLD;
  const flag = o.flag || RED;
  const masts = o.masts || 2;
  const s = L / 400; // scale factor (design drawn at L=400)
  const sternX = cx - L / 2;
  const bowX = cx + L / 2;

  // dark water shadow directly under the hull (hard-edged ellipse)
  c.ellipse(cx, wy + 4, L * 0.52, Math.max(3, 6 * s), dark(TEALDK, 0.25));

  if (L < 110) {
    drawSmallShip(c, cx, wy, L, o);
    return;
  }

  // ---- masts (drawn before sails so yards sit behind cloth) --------------
  const foreX = cx + L * 0.16;
  const mainX = cx - L * 0.14;
  const mizX = cx - L * 0.34;
  const foreTop = wy - L * 0.47;
  const mainTop = wy - L * 0.53;
  const mizTop = wy - L * 0.4;
  const mastT = Math.max(2, Math.round(3 * s));
  // slight aft rake: tops shift left
  c.line(foreX, wy - 18, foreX - L * 0.02, foreTop, MAST, mastT);
  c.line(mainX, wy - 18, mainX - L * 0.02, mainTop, MAST, mastT);
  if (masts >= 3) c.line(mizX, wy - 18, mizX - L * 0.015, mizTop, MAST, mastT);
  // yards
  const yard = (mx: number, topY: number, yFrac: number, len: number) => {
    const yy = wy - 18 + (topY - (wy - 18)) * yFrac;
    c.line(mx - len / 2, yy, mx + len / 2, yy, MAST, Math.max(2, Math.round(2.5 * s)));
    return yy;
  };
  const foreYard1 = yard(foreX, foreTop, 0.42, L * 0.26);
  const foreYard2 = yard(foreX, foreTop, 0.78, L * 0.2);
  const mainYard1 = yard(mainX, mainTop, 0.42, L * 0.3);
  const mainYard2 = yard(mainX, mainTop, 0.78, L * 0.24);
  const mizYard = masts >= 3 ? yard(mizX, mizTop, 0.5, L * 0.18) : 0;

  // ---- sails: full bellied cloth, seams, panels, shaded edges ------------
  const belliedSail = (
    mx: number, topY: number, botY: number, topW: number, botW: number, belly: number
  ) => {
    const pts: [number, number][] = [
      [mx - topW / 2, topY],
      [mx + topW / 2, topY],
      [mx + botW / 2, botY - belly * 0.4],
      [mx + botW * 0.18, botY],
      [mx, botY + belly],
      [mx - botW * 0.18, botY],
      [mx - botW / 2, botY - belly * 0.4],
    ];
    c.poly(pts, sail, INK);
    // light belly in the middle, darker toward the edges
    c.poly(
      [
        [mx - botW * 0.16, topY + 4],
        [mx + botW * 0.16, topY + 4],
        [mx + botW * 0.14, botY - 2],
        [mx - botW * 0.14, botY - 2],
      ],
      shade(sail, 0.35)
    );
    c.poly(
      [
        [mx - topW / 2, topY],
        [mx - topW / 2 + botW * 0.09, topY],
        [mx - botW / 2 + botW * 0.06, botY],
        [mx - botW / 2, botY - belly * 0.4],
      ],
      sailSh
    );
    c.poly(
      [
        [mx + topW / 2, topY],
        [mx + topW / 2 - botW * 0.09, topY],
        [mx + botW / 2 - botW * 0.06, botY],
        [mx + botW / 2, botY - belly * 0.4],
      ],
      sailDk
    );
    // horizontal seams + vertical cloth panels
    const seams = 3;
    for (let i = 1; i <= seams; i++) {
      const yy = topY + ((botY - topY) * i) / (seams + 1);
      const wAt = topW + ((botW - topW) * i) / (seams + 1);
      c.line(mx - wAt / 2 + 2, yy, mx + wAt / 2 - 2, yy, sailDk, 1);
    }
    for (const f of [-0.22, 0, 0.22]) {
      c.line(mx + f * botW, topY + 3, mx + f * botW * 0.9, botY - 2, sailDk, 1);
    }
  };

  // main course + topsail on each mast
  belliedSail(mainX - L * 0.01, mainYard2, mainYard1 + (mainYard1 - mainYard2) * 0.55, L * 0.24, L * 0.3, L * 0.03);
  belliedSail(mainX - L * 0.01, mainYard1, wy - 26, L * 0.3, L * 0.34, L * 0.035);
  belliedSail(foreX - L * 0.01, foreYard2, foreYard1 + (foreYard1 - foreYard2) * 0.55, L * 0.2, L * 0.24, L * 0.025);
  belliedSail(foreX - L * 0.01, foreYard1, wy - 26, L * 0.26, L * 0.29, L * 0.03);
  if (masts >= 3) {
    belliedSail(mizX, mizYard, wy - 26, L * 0.18, L * 0.21, L * 0.025);
  }

  // gold emblem on the main course (Kestrel's mark only)
  if (o.emblem) {
    const embX = mainX - L * 0.01;
    const embY = mainYard1 + (wy - 26 - mainYard1) * 0.45;
    c.disc(embX, embY, Math.max(4, 9 * s), trim);
    c.ring(embX, embY, Math.max(4, 9 * s), INK, 1);
    c.textC(embX, embY - Math.max(2, 3 * s), "K", 1, INK);
  }

  // ---- bowsprit + jib ------------------------------------------------------
  const spritTipX = bowX + L * 0.16;
  const spritTipY = wy - L * 0.115;
  c.line(bowX - 4, wy - 24, spritTipX, spritTipY, MAST, Math.max(2, Math.round(3 * s)));
  // jib: bellied triangle from sprit tip to fore mast top
  const jib: [number, number][] = [
    [spritTipX, spritTipY],
    [foreX - L * 0.02, foreTop],
    [bowX - 2, wy - 24],
    [(spritTipX + bowX) / 2 + 6, (spritTipY + wy - 24) / 2 - 4],
  ];
  c.poly(jib, sail, INK);
  c.line(spritTipX, spritTipY, (spritTipX + foreX) / 2, (spritTipY + foreTop) / 2, sailDk, 1);

  // ---- rigging: stays + shrouds, taut thin dark lines ----------------------
  c.line(mainX - L * 0.02, mainTop, sternX + 6, wy - 30, RIG, 1);
  c.line(foreX - L * 0.02, foreTop, spritTipX, spritTipY, RIG, 1);
  c.line(foreX - L * 0.02, foreTop, mainX - L * 0.02, mainTop, RIG, 1);
  c.line(mainX - L * 0.02, mainTop, bowX - 6, wy - 24, RIG, 1);
  for (const fx of [0.3, 0.5, 0.7]) {
    c.line(mainX - L * 0.02, mainTop - L * 0.06, cx - L * 0.3 + fx * L * 0.4, wy - 16, RIG, 1);
    c.line(foreX - L * 0.02, foreTop - L * 0.05, cx + L * 0.05 + fx * L * 0.25, wy - 16, RIG, 1);
  }

  // ---- hull: long sleek sheer, light side / shadow side --------------------
  const sheer: [number, number][] = [
    [sternX, wy - 26],
    [sternX + L * 0.18, wy - 20],
    [cx - L * 0.05, wy - 15],
    [cx + L * 0.25, wy - 17],
    [cx + L * 0.42, wy - 21],
    [bowX, wy - 25],
  ];
  const hullPts: [number, number][] = [
    ...sheer,
    [bowX - L * 0.04, wy - 6],
    [cx + L * 0.25, wy + 1],
    [cx, wy + 3],
    [cx - L * 0.25, wy + 1],
    [sternX + L * 0.05, wy - 5],
  ];
  c.poly(hullPts, hull, INK);
  // light band along the sheer
  c.poly(
    [
      [sternX, wy - 26],
      [sternX + L * 0.18, wy - 20],
      [cx - L * 0.05, wy - 15],
      [cx + L * 0.25, wy - 17],
      [cx + L * 0.42, wy - 21],
      [bowX, wy - 25],
      [bowX, wy - 17],
      [cx + L * 0.42, wy - 13],
      [cx + L * 0.25, wy - 9],
      [cx - L * 0.05, wy - 7],
      [sternX + L * 0.18, wy - 12],
      [sternX, wy - 18],
    ],
    hullLt
  );
  // shadow band along the keel
  c.poly(
    [
      [bowX - L * 0.04, wy - 6],
      [cx + L * 0.25, wy + 1],
      [cx, wy + 3],
      [cx - L * 0.25, wy + 1],
      [sternX + L * 0.05, wy - 5],
      [sternX + L * 0.05, wy - 11],
      [cx - L * 0.25, wy - 5],
      [cx, wy - 3],
      [cx + L * 0.25, wy - 5],
      [bowX - L * 0.04, wy - 12],
    ],
    hullDk
  );
  // bright highlight stripe following the hull curve
  c.curve(
    [
      [sternX + 4, wy - 23],
      [sternX + L * 0.18, wy - 17],
      [cx - L * 0.05, wy - 12],
      [cx + L * 0.25, wy - 14],
      [cx + L * 0.42, wy - 18],
      [bowX - 4, wy - 22],
    ],
    shade(hullLt, 0.5),
    2
  );
  // gold rail trim along the sheer
  c.curve(sheer, trim, 2);
  // planking lines following the curve
  c.curve(
    [
      [sternX + 4, wy - 14],
      [sternX + L * 0.18, wy - 9],
      [cx, wy - 5],
      [cx + L * 0.3, wy - 7],
      [bowX - 4, wy - 12],
    ],
    hullDk,
    1
  );
  // gunports: 6 with cannon muzzles
  const gp = Math.max(3, Math.round(5 * s));
  for (let i = 0; i < 6; i++) {
    const gx = sternX + L * 0.16 + i * L * 0.115;
    c.rect(gx, wy - 12, gp, gp, INK);
    c.disc(gx + gp / 2, wy - 12 + gp / 2, Math.max(1, gp * 0.28), [60, 60, 60]);
  }

  // ---- sterncastle: raised quarterdeck, cabin, windows, flag ---------------
  c.poly(
    [
      [sternX + 2, wy - 26],
      [sternX + L * 0.17, wy - 26],
      [sternX + L * 0.15, wy - 52],
      [sternX + 4, wy - 52],
    ],
    hullDk,
    INK
  );
  c.line(sternX + 4, wy - 52, sternX + L * 0.15, wy - 52, trim, 2);
  c.rect(sternX + L * 0.045, wy - 46, Math.max(3, 5 * s), Math.max(3, 6 * s), GOLD);
  c.rect(sternX + L * 0.095, wy - 46, Math.max(3, 5 * s), Math.max(3, 6 * s), GOLD);
  // stern flag
  c.line(sternX + 6, wy - 52, sternX + 6, wy - 68, MAST, 2);
  c.poly(
    [
      [sternX + 6, wy - 68],
      [sternX + 6 + L * 0.07, wy - 64],
      [sternX + 6, wy - 60],
    ],
    flag,
    INK
  );
  // flag at the main mast top
  c.poly(
    [
      [mainX - L * 0.02, mainTop],
      [mainX - L * 0.02 + L * 0.06, mainTop + 4],
      [mainX - L * 0.02, mainTop + 8],
    ],
    flag,
    INK
  );

  // ---- Mara at the helm -----------------------------------------------------
  if (o.helm) {
    person(c, sternX + L * 0.09, wy - 52, Math.max(16, 26 * s), o.coat || COATRED);
  }

  // bow wake: hard white dashes
  c.line(bowX + 2, wy + 1, bowX + L * 0.06, wy + 3, CREAM, 2);
  c.line(bowX + 8, wy + 5, bowX + L * 0.09, wy + 7, shade(TEAL, 0.5), 1);
}

// Small simplified ship for icons (hull < 110px): same silhouette, less detail.
function drawSmallShip(c: Canvas, cx: number, wy: number, L: number, o: ShipOpts): void {
  const hull = o.hull || HULL;
  const hullLt = o.hullLt || HULLLT;
  const hullDk = o.hullDk || HULLDK;
  const sail = o.sail || SAIL;
  const sailDk = o.sailDk || SAILDK;
  const trim = o.trim || GOLD;
  const flag = o.flag || RED;
  const sternX = cx - L / 2;
  const bowX = cx + L / 2;
  const mastX = cx - L * 0.08;
  const mastTop = wy - L * 0.62;
  c.line(mastX, wy - 10, mastX - 2, mastTop, MAST, 2);
  c.line(mastX - L * 0.18, mastTop + L * 0.12, mastX + L * 0.18, mastTop + L * 0.12, MAST, 2);
  // one bellied sail
  c.poly(
    [
      [mastX - L * 0.17, mastTop + L * 0.12],
      [mastX + L * 0.17, mastTop + L * 0.12],
      [mastX + L * 0.2, wy - 14],
      [mastX, wy - 10],
      [mastX - L * 0.2, wy - 14],
    ],
    sail,
    INK
  );
  c.line(mastX, mastTop + L * 0.14, mastX, wy - 12, sailDk, 1);
  c.line(mastX - L * 0.16, mastTop + L * 0.3, mastX + L * 0.16, mastTop + L * 0.3, sailDk, 1);
  // bowsprit + jib
  c.line(bowX - 2, wy - 14, bowX + L * 0.14, wy - L * 0.28, MAST, 2);
  c.poly(
    [
      [bowX + L * 0.14, wy - L * 0.28],
      [mastX, mastTop],
      [bowX - 2, wy - 14],
    ],
    sail,
    INK
  );
  // hull
  c.poly(
    [
      [sternX, wy - 14],
      [sternX + L * 0.2, wy - 10],
      [cx, wy - 8],
      [bowX, wy - 12],
      [bowX - L * 0.05, wy - 2],
      [cx, wy],
      [sternX + L * 0.06, wy - 2],
    ],
    hull,
    INK
  );
  c.poly(
    [
      [sternX, wy - 14],
      [sternX + L * 0.2, wy - 10],
      [cx, wy - 8],
      [bowX, wy - 12],
      [bowX, wy - 8],
      [cx, wy - 4],
      [sternX + L * 0.2, wy - 6],
      [sternX, wy - 10],
    ],
    hullLt
  );
  c.line(sternX, wy - 14, bowX, wy - 12, trim, 1);
  c.rect(sternX + L * 0.06, wy - 22, L * 0.1, 8, hullDk, INK);
  c.poly(
    [
      [mastX, mastTop],
      [mastX + L * 0.09, mastTop + 3],
      [mastX, mastTop + 6],
    ],
    flag,
    INK
  );
  c.line(bowX + 1, wy + 1, bowX + L * 0.08, wy + 2, CREAM, 1);
}
