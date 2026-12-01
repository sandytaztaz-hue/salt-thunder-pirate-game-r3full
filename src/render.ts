// INKWAKE rasterizer — fresh rebuild, Dec 1 fix round.
// Software canvas, rendered internally at 2x and box-downsampled to 1280x720,
// so every edge and glyph comes out smooth while staying crisp.
import { GLYPHS, textWidth } from "./font.ts";

export const FW = 1280;
export const FH = 720;
export const SS = 2; // supersample factor
const W2 = FW * SS;
const H2 = FH * SS;

export type RGB = [number, number, number];
const rgb = (r: number, g: number, b: number): RGB => [r, g, b];

// Palette — parchment cream, deep navy, sunset peach, red, gold.
export const C = {
  navy: rgb(13, 28, 56),
  navy2: rgb(16, 35, 66),
  navyText: rgb(18, 35, 63),
  ink: rgb(20, 38, 74),
  parchment: rgb(243, 230, 194),
  parchment2: rgb(238, 220, 175),
  parchment3: rgb(226, 205, 155),
  cream: rgb(247, 234, 208),
  gold: rgb(242, 193, 78),
  goldDark: rgb(217, 164, 65),
  headline: rgb(246, 207, 93),
  red: rgb(194, 59, 46),
  redDark: rgb(142, 42, 32),
  sailRed: rgb(176, 58, 46),
  hullBrown: rgb(110, 69, 38),
  hullDark: rgb(74, 44, 23),
  sailCream: rgb(245, 234, 208),
  sailShade: rgb(228, 211, 176),
  skyTop: rgb(247, 165, 92),
  skyMid: rgb(250, 190, 120),
  skyLow: rgb(251, 217, 160),
  seaTop: rgb(27, 79, 104),
  seaBot: rgb(15, 47, 71),
  wave: rgb(143, 184, 201),
  green: rgb(63, 158, 88),
  greenDark: rgb(46, 122, 66),
  isle: rgb(63, 122, 78),
  white: rgb(250, 250, 246),
  smokeHi: rgb(242, 243, 238),
  smokeMid: rgb(201, 205, 199),
  smokeLo: rgb(169, 174, 167),
  smokeEdge: rgb(126, 131, 124),
  grey: rgb(120, 126, 122),
};

export function lerp(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function clamp255(v: number): number { return v < 0 ? 0 : v > 255 ? 255 : v; }

export class Canvas {
  w = FW;
  h = FH;
  buf: Uint8ClampedArray;
  private _rgb: Uint8ClampedArray | null = null;
  private _dirty = true;
  constructor(w: number = FW, h: number = FH) {
    this.w = w; this.h = h;
    this.buf = new Uint8ClampedArray(W2 * H2 * 3);
  }
  // Final 1280x720 RGB, downsampled from the 2x buffer by averaging 2x2 blocks.
  get data(): Uint8ClampedArray {
    if (this._dirty || !this._rgb) {
      const out = new Uint8ClampedArray(FW * FH * 3);
      const b = this.buf;
      for (let y = 0; y < FH; y++) {
        const r0 = (y * 2) * W2 * 3, r1 = (y * 2 + 1) * W2 * 3;
        for (let x = 0; x < FW; x++) {
          const i0 = r0 + x * 6, i1 = r1 + x * 6, o = (y * FW + x) * 3;
          out[o] = (b[i0] + b[i0 + 3] + b[i1] + b[i1 + 3]) * 0.25;
          out[o + 1] = (b[i0 + 1] + b[i0 + 4] + b[i1 + 1] + b[i1 + 4]) * 0.25;
          out[o + 2] = (b[i0 + 2] + b[i0 + 5] + b[i1 + 2] + b[i1 + 5]) * 0.25;
        }
      }
      this._rgb = out; this._dirty = false;
    }
    return this._rgb;
  }
  mark(): void { this._dirty = true; }
  // Blend one supersample pixel.
  blend2(sx: number, sy: number, c: RGB, a: number): void {
    if (sx < 0 || sy < 0 || sx >= W2 || sy >= H2 || a <= 0) return;
    const i = (sy * W2 + sx) * 3;
    if (a >= 1) { this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2]; }
    else {
      this.buf[i] = this.buf[i] + (c[0] - this.buf[i]) * a;
      this.buf[i + 1] = this.buf[i + 1] + (c[1] - this.buf[i + 1]) * a;
      this.buf[i + 2] = this.buf[i + 2] + (c[2] - this.buf[i + 2]) * a;
    }
    this._dirty = true;
  }
  // Fill a rect given in final coordinates (floats allowed).
  fillRect(x: number, y: number, w: number, h: number, c: RGB, a: number = 1): void {
    const x0 = Math.max(0, Math.round(x * SS)), x1 = Math.min(W2, Math.round((x + w) * SS));
    const y0 = Math.max(0, Math.round(y * SS)), y1 = Math.min(H2, Math.round((y + h) * SS));
    for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) this.blend2(sx, sy, c, a);
  }
  // Fill a rect given directly in supersample coordinates.
  fillRect2(x0: number, y0: number, w: number, h: number, c: RGB, a: number = 1): void {
    const xa = Math.max(0, Math.round(x0)), xb = Math.min(W2, Math.round(x0 + w));
    const ya = Math.max(0, Math.round(y0)), yb = Math.min(H2, Math.round(y0 + h));
    for (let sy = ya; sy < yb; sy++) for (let sx = xa; sx < xb; sx++) this.blend2(sx, sy, c, a);
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, lw: number = 1, a: number = 1): void {
    this.fillRect(x, y, w, lw, c, a);
    this.fillRect(x, y + h - lw, w, lw, c, a);
    this.fillRect(x, y, lw, h, c, a);
    this.fillRect(x + w - lw, y, lw, h, c, a);
  }
  // Anti-aliased line: distance-based coverage in supersample space.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, wd: number = 1, a: number = 1): void {
    const ax = x0 * SS, ay = y0 * SS, bx = x1 * SS, by = y1 * SS;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const half = (wd * SS) / 2;
    const pad = Math.ceil(half + 1.5);
    const minx = Math.max(0, Math.floor(Math.min(ax, bx) - pad)), maxx = Math.min(W2 - 1, Math.ceil(Math.max(ax, bx) + pad));
    const miny = Math.max(0, Math.floor(Math.min(ay, by) - pad)), maxy = Math.min(H2 - 1, Math.ceil(Math.max(ay, by) + pad));
    for (let sy = miny; sy <= maxy; sy++) {
      for (let sx = minx; sx <= maxx; sx++) {
        let t = len2 === 0 ? 0 : ((sx - ax) * dx + (sy - ay) * dy) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = ax + dx * t, py = ay + dy * t;
        const d = Math.hypot(sx - px, sy - py);
        const cov = half + 0.75 - d;
        if (cov > 0) this.blend2(sx, sy, c, Math.min(1, cov) * a);
      }
    }
  }
  // Dashed line along the segment.
  dashLine(x0: number, y0: number, x1: number, y1: number, c: RGB, wd: number, dash: number, gap: number): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len === 0) return;
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    let d = 0;
    while (d < len) {
      const e = Math.min(d + dash, len);
      this.line(x0 + ux * d, y0 + uy * d, x0 + ux * e, y0 + uy * e, c, wd);
      d = e + gap;
    }
  }
  // Polyline through points.
  polyline(pts: [number, number][], c: RGB, wd: number = 1, a: number = 1): void {
    for (let i = 0; i + 1 < pts.length; i++) this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, wd, a);
  }
  // Scanline polygon fill at supersample resolution (hard at 2x => smooth after downsample).
  poly(pts: [number, number][], fill: RGB | null, lineCol: RGB | null = null, lw: number = 1, a: number = 1): void {
    if (pts.length < 3) return;
    const sp = pts.map(([x, y]) => [x * SS, y * SS] as [number, number]);
    let minY = H2, maxY = 0;
    for (const [, y] of sp) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H2 - 1, Math.ceil(maxY));
    if (fill) {
      for (let sy = y0; sy <= y1; sy++) {
        const xs: number[] = [];
        for (let i = 0; i < sp.length; i++) {
          const [ax, ay] = sp[i], [bx, by] = sp[(i + 1) % sp.length];
          if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
            xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
          }
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const xa = Math.max(0, Math.ceil(xs[k])), xb = Math.min(W2 - 1, Math.floor(xs[k + 1]));
          for (let sx = xa; sx <= xb; sx++) this.blend2(sx, sy, fill, a);
        }
      }
    }
    if (lineCol) {
      const closed = [...pts, pts[0]];
      this.polyline(closed, lineCol, lw, a);
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB, a: number = 1): void {
    const rr = r * SS;
    const x0 = Math.max(0, Math.floor((cx - r) * SS)), x1 = Math.min(W2 - 1, Math.ceil((cx + r) * SS));
    const y0 = Math.max(0, Math.floor((cy - r) * SS)), y1 = Math.min(H2 - 1, Math.ceil((cy + r) * SS));
    const ccx = cx * SS, ccy = cy * SS;
    for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) {
      const d = Math.hypot(sx - ccx, sy - ccy);
      const cov = rr + 0.75 - d;
      if (cov > 0) this.blend2(sx, sy, c, Math.min(1, cov) * a);
    }
  }
  ring(cx: number, cy: number, r: number, c: RGB, wd: number = 1, a: number = 1): void {
    const rr = r * SS, half = (wd * SS) / 2;
    const x0 = Math.max(0, Math.floor((cx - r - wd) * SS)), x1 = Math.min(W2 - 1, Math.ceil((cx + r + wd) * SS));
    const y0 = Math.max(0, Math.floor((cy - r - wd) * SS)), y1 = Math.min(H2 - 1, Math.ceil((cy + r + wd) * SS));
    const ccx = cx * SS, ccy = cy * SS;
    for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) {
      const d = Math.abs(Math.hypot(sx - ccx, sy - ccy) - rr);
      const cov = half + 0.75 - d;
      if (cov > 0) this.blend2(sx, sy, c, Math.min(1, cov) * a);
    }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a: number = 1): void {
    const x0 = Math.max(0, Math.floor((cx - rx) * SS)), x1 = Math.min(W2 - 1, Math.ceil((cx + rx) * SS));
    const y0 = Math.max(0, Math.floor((cy - ry) * SS)), y1 = Math.min(H2 - 1, Math.ceil((cy + ry) * SS));
    const ccx = cx * SS, ccy = cy * SS, ex = rx * SS, ey = ry * SS;
    for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) {
      const d = Math.hypot((sx - ccx) / ex, (sy - ccy) / ey);
      const cov = 1.02 - d;
      if (cov > 0) this.blend2(sx, sy, c, Math.min(1, cov * 2) * a);
    }
  }
  // Text with the built-in 5x7 bitmap font. Glyphs are drawn offset by half a
  // final pixel in supersample space so their edges land between final pixels
  // and average into smooth anti-aliased edges on downsample.
  text(str: string, x: number, y: number, sc: number, col: RGB, opt: { align?: string; shadow?: RGB; outline?: RGB; alpha?: number } = {}): void {
    const s = String(str).toUpperCase();
    const w = textWidth(s, sc);
    let ox = x;
    if (opt.align === "c") ox = x - w / 2;
    else if (opt.align === "r") ox = x - w;
    const a = opt.alpha ?? 1;
    const drawAt = (dx: number, dy: number, cc: RGB): void => {
      for (let i = 0; i < s.length; i++) {
        const g = GLYPHS[s[i]] || GLYPHS["?"];
        if (!g) continue;
        for (let r = 0; r < 7; r++) {
          const row = g[r];
          for (let colI = 0; colI < 5; colI++) {
            if (row[colI] === "#") {
              const sx0 = (ox + dx + (i * 6 + colI) * sc) * SS + 1;
              const sy0 = (y + dy + r * sc) * SS + 1;
              this.fillRect2(sx0, sy0, sc * SS, sc * SS, cc, a);
            }
          }
        }
      }
    };
    if (opt.outline) {
      const o = Math.max(1, Math.round(sc * 0.28));
      drawAt(-o, 0, opt.outline); drawAt(o, 0, opt.outline);
      drawAt(0, -o, opt.outline); drawAt(0, o, opt.outline);
      drawAt(-o, -o, opt.outline); drawAt(o, -o, opt.outline);
      drawAt(-o, o, opt.outline); drawAt(o, o, opt.outline);
    } else if (opt.shadow) {
      drawAt(sc * 0.3, sc * 0.35, opt.shadow);
    }
    drawAt(0, 0, col);
  }
  textW(str: string, sc: number): number { return textWidth(String(str).toUpperCase(), sc); }
  textH(sc: number): number { return 7 * sc; }
}
export function createCanvas(w: number = FW, h: number = FH): Canvas { return new Canvas(w, h); }

// ---- scene helpers ----

// Vertical gradient band, drawn as thin strips (smooth after downsample).
export function vgrad(cv: Canvas, x: number, y: number, w: number, h: number, c0: RGB, c1: RGB, steps: number = 48): void {
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    cv.fillRect(x, y + (h * i) / steps, w, h / steps + 0.6, lerp(c0, c1, t));
  }
}
// Parchment panel with a hard navy frame and a thin inner rule.
export function panel(cv: Canvas, x: number, y: number, w: number, h: number, fill: RGB = C.parchment, border: RGB = C.ink, bw: number = 3): void {
  cv.fillRect(x, y, w, h, fill);
  cv.rect(x, y, w, h, border, bw);
  cv.rect(x + bw + 1, y + bw + 1, w - 2 * bw - 2, h - 2 * bw - 2, border, 1, 0.55);
}
export function navyPanel(cv: Canvas, x: number, y: number, w: number, h: number, fill: RGB = C.navy2, border: RGB = C.goldDark, bw: number = 2): void {
  cv.fillRect(x, y, w, h, fill);
  cv.rect(x, y, w, h, border, bw);
}
// Horizontal status bar with frame, fill fraction and optional right label.
export function hbar(cv: Canvas, x: number, y: number, w: number, h: number, frac: number, fill: RGB, bg: RGB = C.navy, border: RGB = C.ink): void {
  cv.fillRect(x, y, w, h, bg);
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) cv.fillRect(x + 1, y + 1, (w - 2) * f, h - 2, fill);
  cv.rect(x, y, w, h, border, 1);
}
// Row of small dots (crew skill bars).
export function dots(cv: Canvas, x: number, y: number, n: number, filled: number, col: RGB = C.navyText, size: number = 5, gap: number = 3): void {
  for (let i = 0; i < n; i++) {
    const c = i < filled ? col : C.parchment3;
    cv.fillRect(x + i * (size + gap), y, size, size, c);
    cv.rect(x + i * (size + gap), y, size, size, C.ink, 1, 0.6);
  }
}
// Parchment button with navy frame.
export function button(cv: Canvas, x: number, y: number, w: number, h: number, label: string, sc: number, fill: RGB = C.parchment, tcol: RGB = C.navyText): void {
  cv.fillRect(x, y, w, h, fill);
  cv.rect(x, y, w, h, C.ink, 3);
  cv.text(label, x + w / 2, y + h / 2 - cv.textH(sc) / 2 + 1, sc, tcol, { align: "c" });
}
// Compass dial: cream face, navy ring, cardinal ticks, red needle.
export function compass(cv: Canvas, cx: number, cy: number, r: number): void {
  cv.circle(cx, cy, r, C.cream);
  cv.ring(cx, cy, r, C.ink, 3);
  cv.ring(cx, cy, r - 5, C.ink, 1, 0.7);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const r1 = r - 6, r2 = r - (k % 2 === 0 ? 15 : 10);
    cv.line(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1, cx + Math.sin(a) * r2, cy - Math.cos(a) * r2, C.ink, 2);
  }
  cv.text("N", cx, cy - r + 4, 2, C.navyText, { align: "c" });
  cv.text("E", cx + r - 11, cy - 7, 2, C.navyText, { align: "c" });
  cv.text("S", cx, cy + r - 17, 2, C.navyText, { align: "c" });
  cv.text("W", cx - r + 2, cy - 7, 2, C.navyText, { align: "c" });
  // Needle points NNE (wind ENE) — red north half, navy south half.
  const a = -0.5;
  const tx = cx + Math.sin(a) * (r - 18), ty = cy - Math.cos(a) * (r - 18);
  const bx = cx - Math.sin(a) * (r - 20), by = cy + Math.cos(a) * (r - 20);
  cv.poly([[tx, ty], [cx + 5, cy + 2], [cx - 5, cy + 2]], C.red, C.ink, 1);
  cv.poly([[bx, by], [cx + 5, cy + 2], [cx - 5, cy + 2]], C.navyText, C.ink, 1);
  cv.circle(cx, cy, 4, C.gold);
  cv.ring(cx, cy, 4, C.ink, 1);
}
// Mini chart inset: parchment grid, inked squares, route, red mark.
export function miniMap(cv: Canvas, x: number, y: number, w: number, h: number): void {
  panel(cv, x, y, w, h, C.parchment, C.ink, 2);
  const cols = 8, rows = 6;
  const cw = (w - 8) / cols, ch = (h - 8) / rows;
  for (let i = 1; i < cols; i++) cv.line(x + 4 + i * cw, y + 4, x + 4 + i * cw, y + h - 4, C.parchment3, 1, 0.8);
  for (let j = 1; j < rows; j++) cv.line(x + 4, y + 4 + j * ch, x + w - 4, y + 4 + j * ch, C.parchment3, 1, 0.8);
  const inked: [number, number][] = [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [1, 2], [5, 3]];
  for (const [ci, rj] of inked) cv.fillRect(x + 4 + ci * cw + 1, y + 4 + rj * ch + 1, cw - 2, ch - 2, C.navy2, 0.85);
  cv.fillRect(x + 4 + 5 * cw + 1, y + 4 + 1 * ch + 1, cw - 2, ch - 2, C.red, 0.9);
  cv.dashLine(x + 8, y + 8, x + w - 12, y + h - 10, C.goldDark, 2, 6, 5);
  cv.circle(x + w - 12, y + h - 10, 4, C.red);
  cv.ring(x + w - 12, y + h - 10, 4, C.ink, 1);
}
// Sunset sky + sea with sun, clouds and wave dashes. Deterministic.
export function skySea(cv: Canvas, skyY0: number, seaY0: number, bot: number, sunX: number, sunY: number, seed: number): void {
  vgrad(cv, 0, skyY0, FW, seaY0 - skyY0, C.skyTop, C.skyLow, 40);
  cv.circle(sunX, sunY, 34, rgb(252, 236, 190), 0.95);
  cv.circle(sunX, sunY, 26, rgb(253, 244, 214), 0.95);
  // Flat pale cloud streaks.
  const rnd = mulberry(seed);
  for (let i = 0; i < 7; i++) {
    const cx = 40 + rnd() * 1200, cy = skyY0 + 12 + rnd() * (seaY0 - skyY0 - 60);
    const cw = 90 + rnd() * 130;
    cv.fillRect(cx, cy, cw, 7, rgb(252, 226, 180), 0.8);
    cv.fillRect(cx + 18, cy + 8, cw * 0.7, 5, rgb(252, 226, 180), 0.55);
  }
  vgrad(cv, 0, seaY0, FW, bot - seaY0, C.seaTop, C.seaBot, 36);
  // Wave dashes in staggered rows.
  for (let yy = seaY0 + 14; yy < bot - 8; yy += 26) {
    for (let xx = 14 + ((yy / 26) % 2) * 34; xx < FW - 30; xx += 68) {
      const wob = ((xx * 7 + yy * 13) % 17) - 8;
      cv.line(xx + wob, yy, xx + wob + 26, yy, C.wave, 2, 0.5);
    }
  }
  cv.fillRect(0, seaY0, FW, 3, rgb(214, 232, 238), 0.9);
}
// Small green isles on the horizon.
export function isles(cv: Canvas, seaY0: number, spots: [number, number][]): void {
  for (const [x, s] of spots) {
    cv.ellipse(x, seaY0 + 2, 34 * s, 9 * s, C.isle);
    cv.poly([[x - 8 * s, seaY0], [x, seaY0 - 12 * s], [x + 8 * s, seaY0]], C.greenDark, null);
    cv.circle(x - 12 * s, seaY0 - 2, 4 * s, C.isle);
    cv.circle(x + 14 * s, seaY0 - 1, 5 * s, C.isle);
  }
}
// Whirlpool: concentric broken rings.
export function whirlpool(cv: Canvas, cx: number, cy: number, r: number): void {
  for (let k = 0; k < 4; k++) {
    const rr = r - k * (r / 4);
    for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const a2 = a + 0.42;
      cv.line(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.42, cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr * 0.42, C.wave, 2, 0.85);
    }
  }
  cv.ellipse(cx, cy, 7, 3, C.navy);
}
// Tiny officer figure: head, hat, coat.
export function sailor(cv: Canvas, x: number, y: number, s: number, coat: RGB, hat: RGB, skin: RGB = rgb(232, 190, 150)): void {
  cv.circle(x, y - 13 * s, 4.5 * s, skin);
  cv.circle(x, y - 13 * s, 4.5 * s, C.ink, 0); // keep shape round
  cv.poly([[x - 6 * s, y - 16 * s], [x + 6 * s, y - 16 * s], [x + 3 * s, y - 20 * s], [x - 3 * s, y - 20 * s]], hat, C.ink, 1);
  cv.poly([[x - 6 * s, y], [x + 6 * s, y], [x + 4.5 * s, y - 9 * s], [x - 4.5 * s, y - 9 * s]], coat, C.ink, 1);
  cv.fillRect(x - 1 * s, y - 9 * s, 2 * s, 9 * s, C.gold, 0.9);
}
// Deterministic PRNG (fixed seeds only — no clocks, no Math.random).
export function mulberry(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let z = t;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- tall ship ----
// Draws a tall ship with curved hull, raked bow, bowsprit + jib, raised
// sterncastle, bellied sails with seams, taut rigging and gunports.
// (x, y) = waterline centre; s = scale; heel = sideways lean in px at mast top.
export interface ShipOpts {
  x: number; y: number; s: number;
  hull: RGB; sail: RGB; sailShade: RGB; trim?: RGB;
  heel?: number; masts?: number; red?: boolean; flag?: RGB;
  emblem?: boolean; guns?: boolean; person?: boolean; detail?: boolean;
}
export function ship(cv: Canvas, o: ShipOpts): void {
  const s = o.s, L = 340 * s, heel = o.heel ?? 0, detail = o.detail ?? true;
  const trim = o.trim ?? C.goldDark;
  const hull = o.hull, sail = o.sail, shade = o.sailShade;
  // Local (lx, ly) -> screen, with heel shear (top leans by `heel` px).
  const P = (lx: number, ly: number): [number, number] =>
    [o.x + lx + (heel * ly) / 160, o.y + ly];
  const PL = (pts: [number, number][]): [number, number][] => pts.map(([a, b]) => P(a, b));
  const outline = C.ink;
  const lw = Math.max(1, 1.6 * s);

  // Hull: graceful sheer, pointed raked bow, raised sterncastle.
  const hullPts: [number, number][] = [
    [-L / 2, -46], [-L / 2 + 8, -62], [-L / 2 + 56, -56],
    [-L / 2 + 120, -50], [L / 2 - 90, -44], [L / 2 - 34, -40],
    [L / 2 + 8, -30], [L / 2 - 4, -8], [L / 2 - 40, 0],
    [-L / 2 + 30, 0], [-L / 2 + 4, -10],
  ];
  cv.poly(PL(hullPts), hull, outline, lw);
  // Gold rail trim along the deck line.
  cv.polyline(PL([[-L / 2, -46], [-L / 2 + 56, -56], [-L / 2 + 120, -50], [L / 2 - 90, -44], [L / 2 - 34, -40], [L / 2 + 8, -30]]), trim, Math.max(1, 2.4 * s));
  // Sterncastle block + windows.
  cv.poly(PL([[-L / 2 - 2, -62], [-L / 2 + 58, -56], [-L / 2 + 58, -40], [-L / 2 - 2, -44]]), hull, outline, lw);
  if (detail) {
    for (let i = 0; i < 3; i++) {
      const [wx, wy] = P(-L / 2 + 12 + i * 16 * s, -52);
      cv.fillRect(wx - 3 * s, wy - 3 * s, 6 * s, 6 * s, C.cream);
      cv.rect(wx - 3 * s, wy - 3 * s, 6 * s, 6 * s, outline, 1);
    }
  }
  // Gunports + muzzles along the hull side.
  if (o.guns) {
    for (let i = 0; i < 5; i++) {
      const gx = -L / 2 + 80 * s + i * 46 * s;
      const [px, py] = P(gx, -18);
      cv.fillRect(px - 4 * s, py - 4 * s, 8 * s, 8 * s, C.navy);
      cv.rect(px - 4 * s, py - 4 * s, 8 * s, 8 * s, outline, 1);
      if (i % 2 === 0) {
        const [mx, my] = P(gx + 4 * s, -14);
        cv.line(mx, my, mx + 12 * s, my + 5 * s, C.navy, 3 * s);
      }
    }
  }
  // Bowsprit + jib sail.
  const bowTip = P(L / 2 + 8, -30);
  const spritTip = P(L / 2 + 96 * s, -80 * s);
  cv.line(bowTip[0], bowTip[1], spritTip[0], spritTip[1], C.hullDark, Math.max(1.5, 2.6 * s));

  const masts = o.masts ?? 2;
  const mastX = masts === 2 ? [-L * 0.20, L * 0.16] : [-L * 0.22, 0, L * 0.18];
  const mastH = [152 * s, 132 * s, 142 * s];
  const yardW = [128 * s, 112 * s, 120 * s];
  // Sails first (behind masts), then masts + yards + rigging on top.
  for (let m = 0; m < mastX.length; m++) {
    const mx = mastX[m], mh = mastH[m], yw = yardW[m];
    const topY = -56 - mh, botY = -56 - mh * 0.42;
    // Bellied square sail: sides bulge outward at mid height.
    const midY = (topY + botY) / 2;
    const sailPts: [number, number][] = [
      [-yw / 2 + 6 * s, topY], [yw / 2 - 6 * s, topY],
      [yw / 2 + 9 * s, midY], [yw / 2 - 4 * s, botY],
      [-yw / 2 + 4 * s, botY], [-yw / 2 - 9 * s, midY],
    ].map(([a, b]) => [mx + a, b] as [number, number]);
    cv.poly(PL(sailPts), sail, outline, lw);
    // Shaded (lee) half of the sail.
    const shadePts: [number, number][] = [
      [mx + 2 * s, topY], [yw / 2 - 6 * s, topY],
      [yw / 2 + 9 * s, midY], [yw / 2 - 4 * s, botY], [mx + 2 * s, botY],
    ];
    cv.poly(PL(shadePts), shade, null, 0, 0.55);
    if (detail) {
      // Horizontal seams + vertical cloth panels.
      for (let k = 1; k <= 3; k++) {
        const yy = topY + ((botY - topY) * k) / 4;
        cv.line(...P(mx - yw / 2 + 2 * s, yy), ...P(mx + yw / 2 - 2 * s, yy), C.ink, 1, 0.45);
      }
      for (let k = -2; k <= 2; k++) {
        cv.line(...P(mx + (k * yw) / 5, topY + 2), ...P(mx + (k * yw) / 5, botY - 2), C.ink, 1, 0.35);
      }
    }
    // Emblem disc on the mainsail.
    if (o.emblem && m === 0) {
      const [ex, ey] = P(mx, (topY + botY) / 2);
      cv.circle(ex, ey, 10 * s, C.gold);
      cv.ring(ex, ey, 10 * s, outline, Math.max(1, 1.4 * s));
      cv.text("K", ex, ey - 5 * s, 1.4 * s, C.navyText, { align: "c" });
    }
  }
  // Jib: triangle from sprit tip to fore-mast top to bow deck.
  const foreTop = P(mastX[mastX.length - 1], -56 - mastH[mastX.length - 1]);
  const bowDeck = P(L / 2 - 30, -40);
  cv.poly([spritTip, foreTop, bowDeck], sail, outline, lw);
  // Masts, yards, tops.
  for (let m = 0; m < mastX.length; m++) {
    const mx = mastX[m], mh = mastH[m], yw = yardW[m];
    const topY = -56 - mh;
    cv.line(...P(mx, -52), ...P(mx, topY - 14 * s), C.hullDark, Math.max(1.5, 3 * s));
    cv.line(...P(mx - yw / 2, topY + 4 * s), ...P(mx + yw / 2, topY + 4 * s), C.hullDark, Math.max(1.2, 2.2 * s));
    cv.line(...P(mx - yw / 2 + 8 * s, -56 - mh * 0.42), ...P(mx + yw / 2 - 8 * s, -56 - mh * 0.42), C.hullDark, Math.max(1.2, 2.2 * s));
    const [tx, ty] = P(mx, topY - 14 * s);
    cv.circle(tx, ty, 3 * s, C.goldDark);
  }
  // Rigging: stays + shrouds.
  if (detail) {
    const mainTop = P(mastX[0], -56 - mastH[0] - 12 * s);
    const foreTop2 = P(mastX[mastX.length - 1], -56 - mastH[mastX.length - 1] - 12 * s);
    const sternTop = P(-L / 2 + 4, -62);
    cv.line(mainTop[0], mainTop[1], bowTip[0], bowTip[1], C.ink, 1.1, 0.9);
    cv.line(mainTop[0], mainTop[1], sternTop[0], sternTop[1], C.ink, 1.1, 0.9);
    cv.line(foreTop2[0], foreTop2[1], spritTip[0], spritTip[1], C.ink, 1.1, 0.9);
    for (let k = -1; k <= 1; k++) {
      const [rx, ry] = P(mastX[0] + k * 26 * s, -48);
      cv.line(mainTop[0], mainTop[1], rx, ry, C.ink, 1, 0.7);
      const [rx2, ry2] = P(mastX[mastX.length - 1] + k * 24 * s, -46);
      cv.line(foreTop2[0], foreTop2[1], rx2, ry2, C.ink, 1, 0.7);
    }
  }
  // Flag at the main top.
  if (o.flag) {
    const [fx, fy] = P(mastX[0], -56 - mastH[0] - 14 * s);
    cv.poly([[fx, fy], [fx + 26 * s, fy + 6 * s], [fx, fy + 12 * s]], o.flag, C.ink, 1);
  }
  // Mara at the helm on the quarterdeck.
  if (o.person) {
    const [hx, hy] = P(-L / 2 + 34 * s, -56);
    sailor(cv, hx, hy, s, C.red, C.navyText);
  }
  // Waterline shadow under the hull.
  cv.ellipse(o.x, o.y + 4, L / 2 + 8 * s, 6 * s, rgb(10, 32, 48), 0.55);
}

// ---- cannon smoke ----
// One billowing puff: grey body, bright top, dark underside, thin hard edge.
export function smokePuff(cv: Canvas, cx: number, cy: number, r: number, a: number = 1): void {
  cv.circle(cx, cy, r, C.smokeMid, a);
  cv.ring(cx, cy, r, C.smokeEdge, 1.2, 0.75 * a);
  cv.circle(cx + r * 0.18, cy + r * 0.30, r * 0.58, C.smokeLo, 0.9 * a);
  cv.circle(cx - r * 0.22, cy - r * 0.28, r * 0.62, C.smokeHi, 0.95 * a);
  cv.circle(cx - r * 0.05, cy - r * 0.42, r * 0.34, C.white, 0.95 * a);
}
// A bank of overlapping puffs centred at (cx, cy), overall radius R.
// Pattern is fixed (no randomness) so the render is deterministic.
export function smokeBank(cv: Canvas, cx: number, cy: number, R: number, a: number = 1): void {
  const pat: [number, number, number][] = [
    [-0.95, 0.30, 0.52], [-0.55, -0.18, 0.68], [-0.10, 0.12, 0.82],
    [0.42, -0.22, 0.70], [0.92, 0.22, 0.55], [-0.30, 0.48, 0.60],
    [0.38, 0.46, 0.58], [0.02, -0.48, 0.55], [-0.72, -0.42, 0.48],
    [0.72, -0.48, 0.46],
  ];
  for (const [dx, dy, rr] of pat) smokePuff(cv, cx + dx * R, cy + dy * R, rr * R, a);
}
// Faint drifting haze: paler, lower alpha, no hard ring.
export function smokeHaze(cv: Canvas, cx: number, cy: number, R: number, a: number = 0.5): void {
  const pat: [number, number, number][] = [
    [-0.6, 0.1, 0.6], [0.1, -0.15, 0.75], [0.7, 0.15, 0.55], [0.0, 0.35, 0.6],
  ];
  for (const [dx, dy, rr] of pat) {
    cv.circle(cx + dx * R, cy + dy * R, rr * R, C.smokeHi, a);
    cv.circle(cx + dx * R - rr * R * 0.2, cy + dy * R - rr * R * 0.25, rr * R * 0.55, C.white, a * 0.9);
  }
}
