// Pure-stdlib software rasterizer: a 24-bit framebuffer plus the shaded
// primitives the four pirate scenes are painted from. Nothing here reads a
// file or a network; every pixel comes from these functions and a seeded
// generator, so the same code always paints the same frame.
import { GLYPHS, textWidth, textHeight } from './font.ts';

export type RGB = [number, number, number];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/** Brighten (>0) or darken (<0) a colour by a fraction. */
export function shade(c: RGB, f: number): RGB {
  if (f >= 0) return [c[0] + (255 - c[0]) * f, c[1] + (255 - c[1]) * f, c[2] + (255 - c[2]) * f];
  return [c[0] * (1 + f), c[1] * (1 + f), c[2] * (1 + f)];
}

export class Canvas {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 3);
  }
  set(x: number, y: number, c: RGB): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const o = (iy * this.w + ix) * 3;
    this.data[o] = clamp(c[0], 0, 255);
    this.data[o + 1] = clamp(c[1], 0, 255);
    this.data[o + 2] = clamp(c[2], 0, 255);
  }
  blend(x: number, y: number, c: RGB, a: number): void {
    if (a <= 0) return;
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const o = (iy * this.w + ix) * 3;
    if (a >= 1) {
      this.data[o] = clamp(c[0], 0, 255);
      this.data[o + 1] = clamp(c[1], 0, 255);
      this.data[o + 2] = clamp(c[2], 0, 255);
      return;
    }
    this.data[o] = this.data[o] + (c[0] - this.data[o]) * a;
    this.data[o + 1] = this.data[o + 1] + (c[1] - this.data[o + 1]) * a;
    this.data[o + 2] = this.data[o + 2] + (c[2] - this.data[o + 2]) * a;
  }
  get(x: number, y: number): RGB {
    const ix = clamp(Math.round(x), 0, this.w - 1);
    const iy = clamp(Math.round(y), 0, this.h - 1);
    const o = (iy * this.w + ix) * 3;
    return [this.data[o], this.data[o + 1], this.data[o + 2]];
  }
  fill(c: RGB): void {
    for (let i = 0; i < this.w * this.h; i++) {
      this.data[i * 3] = c[0];
      this.data[i * 3 + 1] = c[1];
      this.data[i * 3 + 2] = c[2];
    }
  }
  /** Vertical gradient over the whole canvas between two y stops. */
  vgrad(y0: number, y1: number, top: RGB, bottom: RGB): void {
    for (let y = 0; y < this.h; y++) {
      const t = clamp((y - y0) / Math.max(1, y1 - y0), 0, 1);
      const c = mix(top, bottom, t);
      for (let x = 0; x < this.w; x++) {
        const o = (y * this.w + x) * 3;
        this.data[o] = c[0];
        this.data[o + 1] = c[1];
        this.data[o + 2] = c[2];
      }
    }
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.blend(xx, yy, c, a);
    }
  }
  /** Soft radial disc: solid core fading to transparent at the rim. */
  softDisc(cx: number, cy: number, r: number, c: RGB, a: number, core = 0.45): void {
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / r;
        if (d >= 1) continue;
        const fall = d <= core ? 1 : 1 - (d - core) / (1 - core);
        this.blend(x, y, c, a * fall * fall);
      }
    }
  }
  /** Hard disc with a radial light falloff: brighter toward (lx, ly). */
  litDisc(cx: number, cy: number, r: number, c: RGB, lx: number, ly: number, strength = 0.5): void {
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / r;
        const dy = (y - cy) / r;
        if (dx * dx + dy * dy > 1) continue;
        const toward = (dx * lx + dy * ly) * 0.5 + 0.5;
        this.set(x, y, shade(c, (toward - 0.5) * strength));
      }
    }
  }
  disc(cx: number, cy: number, r: number, c: RGB, a = 1): void {
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r) this.blend(x, y, c, a);
      }
    }
  }
  ring(cx: number, cy: number, r: number, w: number, c: RGB, a = 1): void {
    const x0 = Math.max(0, Math.floor(cx - r - w));
    const y0 = Math.max(0, Math.floor(cy - r - w));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r + w));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r + w));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
        if (Math.abs(d - r) <= w / 2) this.blend(x, y, c, a);
      }
    }
  }
  /** Thick line drawn as a chain of discs; optional per-step shading. */
  line(x0: number, y0: number, x1: number, y1: number, width: number, c: RGB, a = 1): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(len));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.disc(x0 + dx * t, y0 + dy * t, width / 2, c, a);
    }
  }
  /** Quadratic bezier sampled as a thick shaded line. */
  curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, width: number, c: RGB, a = 1): void {
    let px = x0;
    let py = y0;
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      this.line(px, py, qx, qy, width, c, a);
      px = qx;
      py = qy;
    }
  }
  /** Scanline polygon fill with a vertical two-colour gradient. */
  polyGrad(pts: [number, number][], top: RGB, bottom: RGB, a = 1): void {
    if (pts.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of pts) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
      }
      xs.sort((p, q) => p - q);
      const t = clamp((y - minY) / Math.max(1, maxY - minY), 0, 1);
      const c = mix(top, bottom, t);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k]));
        const xb = Math.min(this.w - 1, Math.floor(xs[k + 1]));
        for (let x = xa; x <= xb; x++) this.blend(x, y, c, a);
      }
    }
  }
  poly(pts: [number, number][], c: RGB, a = 1): void {
    this.polyGrad(pts, c, c, a);
  }
  /** Rounded rectangle: dark translucent body, gold rim, top sheen. */
  panel(x: number, y: number, w: number, h: number, rim: RGB = [212, 175, 105]): void {
    this.rect(x + 2, y + 3, w, h, [0, 0, 0], 0.45);
    this.rect(x, y, w, h, [10, 16, 26], 0.88);
    this.rect(x, y, w, 2, rim, 0.9);
    this.rect(x, y + h - 2, w, 2, rim, 0.9);
    this.rect(x, y, 2, h, rim, 0.9);
    this.rect(x + w - 2, y, 2, h, rim, 0.9);
    this.rect(x + 3, y + 3, w - 6, 1, [255, 255, 255], 0.12);
  }
  bar(x: number, y: number, w: number, h: number, frac: number, fill: RGB, bg: RGB = [40, 52, 66]): void {
    this.rect(x, y, w, h, bg);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    if (fw > 0) {
      this.rect(x, y, fw, h, fill);
      this.rect(x, y, fw, Math.max(1, h / 3), shade(fill, 0.35));
    }
    this.rect(x, y, w, 1, [255, 255, 255], 0.25);
  }
  /** Text with the built-in font. Returns the width drawn. */
  text(x: number, y: number, s: string, scale: number, c: RGB, shadow: RGB | null = [0, 0, 0]): string {
    const up = s.toUpperCase();
    let cx = x;
    for (const ch of up) {
      const g = GLYPHS[ch] ?? GLYPHS['?'];
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r][col] === '#') {
            for (let dy = 0; dy < scale; dy++) {
              for (let dx = 0; dx < scale; dx++) {
                if (shadow) this.set(cx + col * scale + dx + scale * 0.6, y + r * scale + dy + scale * 0.6, shadow);
                this.set(cx + col * scale + dx, y + r * scale + dy, c);
              }
            }
          }
        }
      }
      cx += 6 * scale;
    }
    return up;
  }
  textW(s: string, scale: number): number {
    return textWidth(s.toUpperCase(), scale);
  }
  textH(scale: number): number {
    return textHeight(scale);
  }
  /** Centred text. */
  textC(cx: number, y: number, s: string, scale: number, c: RGB, shadow: RGB | null = [0, 0, 0]): void {
    this.text(cx - this.textW(s, scale) / 2, y, s, scale, c, shadow);
  }
}

// ---- scene painters shared by the four shots ----

export const GOLD: RGB = [232, 196, 106];
export const PARCH: RGB = [238, 222, 178];
export const INK: RGB = [22, 28, 38];

/** Golden-hour sky: warm gradient, low sun with halo, lit clouds, haze band. */
export function skyGolden(c: Canvas, sunX: number, sunY: number): void {
  c.vgrad(0, 330, [58, 72, 128], [238, 150, 72]);
  c.softDisc(sunX, sunY, 150, [255, 214, 130], 0.5);
  c.softDisc(sunX, sunY, 90, [255, 232, 170], 0.65);
  c.litDisc(sunX, sunY, 34, [255, 240, 196], 0, -1, 0.15);
  const rng = mulberry32(41);
  for (let i = 0; i < 9; i++) {
    const cx = rng() * c.w;
    const cy = 40 + rng() * 150;
    const r = 26 + rng() * 46;
    c.softDisc(cx, cy, r, [255, 196, 150], 0.35);
    c.softDisc(cx + 12, cy + 10, r * 0.7, [120, 70, 90], 0.22);
  }
  c.rect(0, 300, c.w, 34, [226, 170, 110], 0.35);
}

/** Storm sky: bruised purple-grey gradient, cloud bellies, lightning. */
export function skyStorm(c: Canvas, boltX: number): void {
  c.vgrad(0, 330, [24, 26, 48], [74, 62, 96]);
  const rng = mulberry32(97);
  for (let i = 0; i < 14; i++) {
    const cx = rng() * c.w;
    const cy = 20 + rng() * 130;
    const r = 40 + rng() * 70;
    c.softDisc(cx, cy, r, [52, 50, 78], 0.55);
    c.softDisc(cx + 16, cy + 18, r * 0.6, [30, 28, 52], 0.5);
  }
  // Lightning: jagged bright core with a violet halo.
  let x = boltX;
  let y = 10;
  const pts: [number, number][] = [[x, y]];
  while (y < 300) {
    x += (rng() - 0.5) * 90;
    y += 34 + rng() * 30;
    pts.push([x, y]);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 9, [150, 130, 255], 0.35);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    c.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3, [245, 244, 255], 0.95);
  }
  c.softDisc(boltX, 60, 90, [190, 180, 255], 0.25);
}

/** Open sea from yTop to the bottom: layered swells, foam flecks, sun glint. */
export function sea(c: Canvas, yTop: number, deep: RGB, crest: RGB, glintX: number, glintW: number, seed: number): void {
  const rng = mulberry32(seed);
  for (let y = yTop; y < c.h; y++) {
    const t = (y - yTop) / Math.max(1, c.h - yTop);
    const col = mix(deep, shade(deep, 0.35), t * 0.6);
    for (let x = 0; x < c.w; x++) {
      const wave = Math.sin((x * 0.02 + y * 0.11) * 2.1) * 0.5 + Math.sin(x * 0.043 - y * 0.05) * 0.5;
      const lift = wave * 10 * t;
      c.blend(x, y, shade(col, lift / 255), 1);
    }
  }
  // Rolling swell ridges with lit crests and dark troughs.
  for (let row = 0; row < 7; row++) {
    const yBase = yTop + 26 + row * ((c.h - yTop) / 7);
    for (let x = 0; x < c.w; x += 6) {
      const y = yBase + Math.sin(x * 0.018 + row * 2.4) * 7;
      c.softDisc(x, y, 9, crest, 0.09);
      c.softDisc(x + 4, y + 7, 10, [6, 18, 30], 0.1);
    }
  }
  // Sun glint: a shimmering vertical path on the water.
  for (let i = 0; i < 45; i++) {
    const y = yTop + 8 + rng() * (c.h - yTop - 16);
    const spread = glintW * (0.3 + ((y - yTop) / (c.h - yTop)) * 0.9);
    const x = glintX + (rng() - 0.5) * spread;
    c.softDisc(x, y, 2 + rng() * 6, [255, 214, 140], 0.22);
  }
  // Foam flecks and drifting barrels.
  for (let i = 0; i < 40; i++) {
    const x = rng() * c.w;
    const y = yTop + 10 + rng() * (c.h - yTop - 20);
    c.softDisc(x, y, 2 + rng() * 4, [220, 235, 240], 0.35);
  }
}

/** A shaded sailing ship in side view, heeled slightly, sails full of light. */
export function ship(
  c: Canvas,
  cx: number,
  waterY: number,
  s: number,
  opts: {
    hull: RGB;
    sail: RGB;
    flag: RGB;
    heel: number;
    facing: 1 | -1;
    guns?: boolean;
    name?: string;
  },
): void {
  const f = opts.facing;
  const hullTop = waterY - 26 * s;
  const hullBot = waterY + 6 * s;
  const bowX = cx + f * 150 * s;
  const sternX = cx - f * 132 * s;
  // Hull: shaded wooden body with a bright sheer line and plank seams.
  c.polyGrad(
    [
      [sternX, hullTop + 6 * s],
      [sternX + f * 22 * s, hullTop - 6 * s],
      [cx + f * 96 * s, hullTop - 2 * s],
      [bowX, hullTop + 12 * s],
      [bowX - f * 10 * s, hullBot],
      [sternX + f * 14 * s, hullBot],
    ],
    shade(opts.hull, 0.28),
    shade(opts.hull, -0.42),
  );
  for (let p = 0; p < 4; p++) {
    const y = hullTop + (8 + p * 7) * s;
    c.line(sternX + f * 10 * s, y, bowX - f * 16 * s, y + 3 * s, 1.4, shade(opts.hull, -0.55), 0.7);
  }
  c.line(sternX + f * 8 * s, hullTop - 2 * s, bowX - f * 4 * s, hullTop + 4 * s, 3, shade(opts.hull, 0.55), 0.9);
  // Gun ports.
  if (opts.guns !== false) {
    for (let i = 0; i < 5; i++) {
      const gx = cx - f * 70 * s + f * i * 34 * s;
      c.disc(gx, hullTop + 15 * s, 4.6 * s, [16, 12, 10], 0.95);
      c.disc(gx - 1.5 * s, hullTop + 13.5 * s, 1.6 * s, [90, 84, 70], 0.9);
    }
  }
  // Stern castle and quarter windows.
  c.polyGrad(
    [
      [sternX, hullTop + 6 * s],
      [sternX + f * 30 * s, hullTop - 4 * s],
      [sternX + f * 34 * s, hullTop - 34 * s],
      [sternX - f * 2 * s, hullTop - 34 * s],
    ],
    shade(opts.hull, 0.35),
    shade(opts.hull, -0.3),
  );
  for (let i = 0; i < 3; i++) {
    c.rect(sternX - f * 2 * s + (f > 0 ? -14 * s + i * 0 : 0), hullTop - 28 * s, 5 * s, 7 * s, [255, 214, 130], 0.9);
  }
  // Bowsprit and figurehead.
  c.line(bowX - f * 4 * s, hullTop + 8 * s, bowX + f * 52 * s, hullTop - 22 * s, 4 * s, shade(opts.hull, -0.2));
  c.litDisc(bowX + f * 54 * s, hullTop - 24 * s, 6 * s, [212, 175, 105], 0.4, -0.6, 0.6);
  // Masts.
  const mastX1 = cx - f * 52 * s;
  const mastX2 = cx + f * 58 * s;
  c.line(mastX1, hullTop - 6 * s, mastX1 - f * 6 * s, hullTop - 158 * s, 5 * s, [74, 52, 34]);
  c.line(mastX2, hullTop - 4 * s, mastX2 + f * 8 * s, hullTop - 132 * s, 4.5 * s, [74, 52, 34]);
  // Sails: curved, light-struck canvas with seams and a patched tear.
  const sail = (x0: number, yTop: number, w: number, h: number, bulge: number): void => {
    const mid = (x0 + w / 2) + bulge;
    // Billowing trapezoid: narrow at the yard, full at the foot, belly to leeward.
    c.polyGrad(
      [
        [x0 + w * 0.2, yTop + 6],
        [mid, yTop],
        [x0 + w * 0.8, yTop + 6],
        [x0 + w, yTop + h],
        [x0 + w / 2 + bulge * 0.5, yTop + h + 6],
        [x0, yTop + h],
      ],
      shade(opts.sail, 0.42),
      shade(opts.sail, -0.28),
    );
    // Leeward shade on the right third, sunlit strip on the left edge.
    c.polyGrad(
      [
        [mid + w * 0.12, yTop + 4],
        [x0 + w * 0.8, yTop + 6],
        [x0 + w, yTop + h],
        [x0 + w / 2 + bulge * 0.5, yTop + h + 6],
      ],
      shade(opts.sail, -0.18),
      shade(opts.sail, -0.45),
      0.55,
    );
    c.line(x0 + w * 0.2, yTop + 6, x0 + 2, yTop + h, 2.5, shade(opts.sail, 0.6), 0.7);
    for (let i = 1; i < 4; i++) {
      const y = yTop + (h / 4) * i;
      c.line(x0 + 3, y, x0 + w - 3, y + 2, 1.2, shade(opts.sail, -0.35), 0.55);
    }
    c.line(x0 + 4, yTop + 8, mid, yTop, 2, shade(opts.sail, 0.6), 0.8);
  };
  sail(mastX1 - 46 * s, hullTop - 150 * s, 92 * s, 96 * s, f * 10 * s);
  sail(mastX1 - 40 * s, hullTop - 52 * s, 80 * s, 52 * s, f * 8 * s);
  sail(mastX2 - 40 * s, hullTop - 124 * s, 80 * s, 82 * s, f * 9 * s);
  sail(mastX2 - 34 * s, hullTop - 42 * s, 68 * s, 42 * s, f * 7 * s);
  // Jib from bowsprit to fore mast.
  c.polyGrad(
    [
      [bowX + f * 46 * s, hullTop - 20 * s],
      [mastX1 - f * 4 * s, hullTop - 140 * s],
      [mastX1 - f * 4 * s, hullTop - 52 * s],
    ],
    shade(opts.sail, 0.35),
    shade(opts.sail, -0.2),
  );
  // Rigging.
  c.line(mastX1 - f * 6 * s, hullTop - 156 * s, bowX + f * 40 * s, hullTop - 18 * s, 1.2, [30, 22, 16], 0.8);
  c.line(mastX2 + f * 8 * s, hullTop - 130 * s, sternX + f * 4 * s, hullTop - 30 * s, 1.2, [30, 22, 16], 0.8);
  c.line(mastX1 - f * 6 * s, hullTop - 156 * s, mastX2 + f * 8 * s, hullTop - 130 * s, 1.2, [30, 22, 16], 0.7);
  // Flag streaming from the main truck.
  const fx = mastX1 - f * 6 * s;
  const fy = hullTop - 158 * s;
  c.polyGrad(
    [
      [fx, fy],
      [fx + f * 34 * s, fy + 5 * s],
      [fx, fy + 12 * s],
    ],
    shade(opts.flag, 0.25),
    shade(opts.flag, -0.25),
  );
  // Wake foam at the waterline.
  const rng = mulberry32(Math.round(cx));
  for (let i = 0; i < 26; i++) {
    const wx = cx - 120 * s + rng() * 260 * s;
    c.softDisc(wx, waterY + 4 * s + rng() * 8 * s, 3 + rng() * 6, [225, 238, 242], 0.4);
  }
}

export type Pose = 'helm' | 'haul' | 'fight' | 'point' | 'gun' | 'carry';

export interface PersonOpts {
  skin: RGB;
  shirt: RGB;
  pants: RGB;
  hat: RGB | null;
  hair: RGB;
  pose: Pose;
  facing: 1 | -1;
  lean: number;
}

/** A volumetric crew figure: shaded head, torso, limbs, hat — mid-action. */
export function person(c: Canvas, x: number, y: number, s: number, o: PersonOpts): void {
  const f = o.facing;
  const hipY = y - 26 * s;
  const shY = y - 48 * s;
  const headY = y - 62 * s;
  // Legs, planted wide for the pose.
  const legSpread = o.pose === 'haul' ? 16 : 10;
  c.line(x - 3 * s, hipY, x - legSpread * s, y, 7 * s, shade(o.pants, -0.15));
  c.line(x + 3 * s, hipY, x + legSpread * s + f * 4 * s, y, 7 * s, o.pants);
  c.disc(x - legSpread * s, y - 1 * s, 4.5 * s, [52, 36, 22]);
  c.disc(x + legSpread * s + f * 4 * s, y - 1 * s, 4.5 * s, [52, 36, 22]);
  // Torso: shaded, leaning into the work.
  const lean = o.lean * s;
  c.polyGrad(
    [
      [x - 11 * s + lean * 0.4, shY + 4 * s],
      [x + 11 * s + lean, shY + 4 * s],
      [x + 8 * s + lean * 0.4, hipY + 2 * s],
      [x - 8 * s, hipY + 2 * s],
    ],
    shade(o.shirt, 0.3),
    shade(o.shirt, -0.35),
  );
  // Belt and sash.
  c.rect(x - 9 * s, hipY - 3 * s, 18 * s, 4 * s, [40, 26, 16], 0.9);
  c.line(x - 8 * s, shY + 6 * s, x + 8 * s, hipY - 2 * s, 3 * s, GOLD, 0.8);
  // Head: lit skin sphere, hair, and hat or bandana.
  c.litDisc(x + lean * 0.8, headY, 9.5 * s, o.skin, -0.5, -0.7, 0.55);
  c.disc(x + lean * 0.8 - 2 * s, headY - 2 * s, 1.3 * s, [20, 14, 10]);
  c.disc(x + lean * 0.8 + 3.5 * s, headY - 2 * s, 1.3 * s, [20, 14, 10]);
  if (o.hat) {
    // Tricorn: wide brim with a shaded crown.
    c.polyGrad(
      [
        [x + lean * 0.8 - 15 * s, headY - 5 * s],
        [x + lean * 0.8 + 15 * s, headY - 5 * s],
        [x + lean * 0.8 + 8 * s, headY - 12 * s],
        [x + lean * 0.8 - 8 * s, headY - 12 * s],
      ],
      shade(o.hat, 0.3),
      shade(o.hat, -0.3),
    );
    c.disc(x + lean * 0.8, headY - 12 * s, 5.5 * s, shade(o.hat, 0.15));
  } else {
    c.softDisc(x + lean * 0.8, headY - 6 * s, 8 * s, o.hair, 0.95);
    c.rect(x + lean * 0.8 - 9 * s, headY - 8 * s, 18 * s, 3.5 * s, [178, 52, 48], 0.95);
  }
  // Arms per pose, thick and shaded with lit upper edges.
  const arm = (x0: number, y0: number, x1: number, y1: number, col: RGB): void => {
    c.line(x0, y0, x1, y1, 6.5 * s, shade(col, -0.2));
    c.line(x0, y0 - 1.5 * s, x1, y1 - 1.5 * s, 2.5 * s, shade(col, 0.35), 0.8);
    c.litDisc(x1, y1, 3.6 * s, o.skin, -0.4, -0.6, 0.4);
  };
  const shX = x + lean;
  if (o.pose === 'helm') {
    arm(shX - 8 * s, shY + 6 * s, shX + f * 16 * s, shY + 22 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 20 * s, shY + 8 * s, o.shirt);
  } else if (o.pose === 'haul') {
    arm(shX - 8 * s, shY + 6 * s, shX + f * 26 * s, shY - 6 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 30 * s, shY + 4 * s, o.shirt);
    c.line(shX + f * 26 * s, shY - 6 * s, shX + f * 44 * s, shY + 14 * s, 2.5 * s, [214, 196, 158], 0.9);
  } else if (o.pose === 'fight') {
    arm(shX - 8 * s, shY + 6 * s, shX - f * 14 * s, shY + 18 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 14 * s, shY - 20 * s, o.shirt);
    c.line(shX + f * 14 * s, shY - 20 * s, shX + f * 30 * s, shY - 40 * s, 3 * s, [225, 228, 232], 0.95);
    c.line(shX + f * 14 * s, shY - 20 * s, shX + f * 30 * s, shY - 40 * s, 1 * s, [255, 255, 255], 0.9);
  } else if (o.pose === 'point') {
    arm(shX - 8 * s, shY + 6 * s, shX - f * 10 * s, shY + 18 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 26 * s, shY - 12 * s, o.shirt);
  } else if (o.pose === 'gun') {
    arm(shX - 8 * s, shY + 6 * s, shX + f * 12 * s, shY + 20 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 24 * s, shY + 2 * s, o.shirt);
    c.line(shX + f * 24 * s, shY + 2 * s, shX + f * 24 * s, shY - 12 * s, 2.5 * s, [120, 84, 40], 0.95);
    c.softDisc(shX + f * 24 * s, shY - 14 * s, 4 * s, [255, 180, 80], 0.8);
  } else {
    // carry: both arms forward around a barrel.
    arm(shX - 8 * s, shY + 6 * s, shX + f * 18 * s, shY + 14 * s, o.shirt);
    arm(shX + 8 * s, shY + 6 * s, shX + f * 20 * s, shY + 16 * s, o.shirt);
    c.polyGrad(
      [
        [shX + f * 16 * s, shY + 8 * s],
        [shX + f * 30 * s, shY + 8 * s],
        [shX + f * 28 * s, shY + 30 * s],
        [shX + f * 18 * s, shY + 30 * s],
      ],
      shade([122, 84, 44], 0.25),
      shade([122, 84, 44], -0.3),
    );
  }
}

/** Cannon smoke: many large rolling grey-white billows, shadowed underneath,
 *  drifting along the gun side — unmistakably smoke, never sea spray. */
export function cannonSmoke(c: Canvas, x: number, y: number, s: number, seed: number): void {
  const rng = mulberry32(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 8; i++) {
    puffs.push([x + (rng() - 0.35) * 190 * s, y - rng() * 46 * s - i * 4 * s, (30 + rng() * 26) * s]);
  }
  // Dark undersides first, so each billow reads as a lit 3D cloud.
  for (const [px, py, pr] of puffs) {
    c.softDisc(px + 6, py + pr * 0.42, pr * 0.95, [74, 80, 92], 0.5);
  }
  for (const [px, py, pr] of puffs) {
    c.softDisc(px, py, pr, [226, 228, 232], 0.92);
    c.softDisc(px - pr * 0.28, py - pr * 0.3, pr * 0.55, [255, 255, 255], 0.85);
    c.softDisc(px + pr * 0.3, py + pr * 0.25, pr * 0.5, [168, 172, 182], 0.55);
  }
  // Thin trailing wisps curling away downwind.
  for (let i = 0; i < 10; i++) {
    const wx = x + 60 * s + rng() * 150 * s;
    const wy = y - 10 * s - rng() * 70 * s;
    c.softDisc(wx, wy, (6 + rng() * 10) * s, [214, 216, 222], 0.4);
  }
  // Hot muzzle flash at the gun mouth, half-buried in the first billow.
  c.softDisc(x - 30 * s, y + 6 * s, 22 * s, [255, 190, 90], 0.75);
  c.softDisc(x - 30 * s, y + 6 * s, 10 * s, [255, 240, 190], 0.9);
}

/** A cannon on its carriage, barrel shaded like oiled iron, mid-recoil. */
export function cannon(c: Canvas, x: number, y: number, s: number, facing: 1 | -1): void {
  c.polyGrad(
    [
      [x - 26 * s, y],
      [x + 26 * s, y - 2 * s],
      [x + 22 * s, y + 12 * s],
      [x - 22 * s, y + 12 * s],
    ],
    shade([96, 64, 34], 0.25),
    shade([96, 64, 34], -0.35),
  );
  c.disc(x - 14 * s, y + 13 * s, 6 * s, [52, 36, 22]);
  c.disc(x + 14 * s, y + 13 * s, 6 * s, [52, 36, 22]);
  const bx = x + facing * 30 * s;
  c.line(x, y - 4 * s, bx, y - 12 * s, 11 * s, shade([44, 48, 56], -0.1));
  c.line(x, y - 7 * s, bx, y - 15 * s, 4 * s, shade([44, 48, 56], 0.45), 0.9);
  c.disc(bx, y - 12 * s, 7.5 * s, [28, 30, 36]);
  c.disc(bx, y - 12 * s, 3.5 * s, [8, 8, 10]);
}

/** Small compass rose for the HUD corner. */
export function compass(c: Canvas, cx: number, cy: number, r: number): void {
  c.litDisc(cx, cy, r, [16, 22, 32], -0.4, -0.6, 0.3);
  c.ring(cx, cy, r - 2, 2, GOLD, 0.9);
  c.poly([[cx, cy - r + 6], [cx + 5, cy], [cx, cy + r - 6], [cx - 5, cy]], [214, 60, 48], 0.95);
  c.poly([[cx - r + 6, cy], [cx, cy - 5], [cx + r - 6, cy], [cx, cy + 5]], [232, 222, 200], 0.9);
  c.disc(cx, cy, 3, GOLD);
  c.textC(cx, cy - r - 12, 'N', 2, PARCH);
  c.text(cx + r + 4, cy - 7, 'E', 2, PARCH);
  c.text(cx - r - 12, cy - 7, 'W', 2, PARCH);
  c.textC(cx, cy + r + 2, 'S', 2, PARCH);
}
