// SALT & THUNDER — four screenshots, rebuilt from scratch in the INKWAKE
// style: parchment panels on deep navy, sunset skies, huge outlined
// headlines, dense tables everywhere, tall ships with bellied sails.
// Our content only: Mara Voss, the Kestrel, Gorm the Tidebreaker,
// Treasure Isle, 800 gold. Deterministic: every scatter comes from a
// fixed seed, no clocks, no Math.random.
import {
  Canvas, INK, NAVY, NAVY2, GOLD, GOLDLT, PARCH, PARCH2, PARCHDK,
  CREAM, RED, REDDK, REDLT, TEAL, TEALDK, SEALT, SKY1, SKY2, SUN,
  HULL, HULLLT, HULLDK, SAIL, SAILSH, SAILDK, MAST, RIG, SKIN, COATRED,
  LEAF, LEAFDK, clamp, mix, shade, dark, mulberry32,
  headline, chip, dotBar, skyGolden, sea, compass, person, cannon,
  cannonSmoke, ship,
} from "./render.ts";

type RGB = [number, number, number];

const W = 1280;
const H = 720;

// Kestrel colours, Red Eel colours, Black Tide colours.
const KESTREL = { hull: HULL, hullLt: HULLLT, hullDk: HULLDK, sail: SAIL, sailSh: SAILSH, sailDk: SAILDK, trim: GOLD, flag: RED, masts: 2, helm: true, emblem: true };
const RED_EEL = { hull: [122, 48, 36] as RGB, hullLt: [176, 82, 58] as RGB, hullDk: [74, 26, 20] as RGB, sail: [232, 224, 196] as RGB, sailSh: [200, 188, 152] as RGB, sailDk: [164, 148, 112] as RGB, trim: GOLD, flag: [40, 60, 40] as RGB, masts: 2, helm: false };
const BLACK_TIDE = { hull: [34, 34, 40] as RGB, hullLt: [74, 74, 88] as RGB, hullDk: [18, 18, 22] as RGB, sail: [178, 52, 44] as RGB, sailSh: [140, 36, 30] as RGB, sailDk: [104, 24, 20] as RGB, trim: GOLD, flag: [10, 10, 12] as RGB, masts: 3, helm: false };

// ---- small shared pieces ----------------------------------------------------

// Mini chart grid with inked squares + a route dot, inside a parchment panel.
function miniMap(c: Canvas, x: number, y: number, w: number, h: number, seed: number): void {
  c.panel(x, y, w, h, PARCH2);
  const cols = 8;
  const rows = 8;
  const gx = x + 8;
  const gy = y + 8;
  const cw = (w - 16) / cols;
  const ch = (h - 16) / rows;
  const inked: [number, number][] = [
    [0, 0], [1, 0], [2, 1], [1, 2], [2, 2], [3, 2], [3, 3], [4, 3],
    [2, 4], [3, 4], [4, 5], [5, 5], [5, 6], [6, 6],
  ];
  for (const [cx, cy] of inked) {
    c.rect(gx + cx * cw + 1, gy + cy * ch + 1, cw - 2, ch - 2, mix(NAVY2, TEAL, 0.4));
  }
  c.rect(gx + 5 * cw + 1, gy + 3 * ch + 1, cw - 2, ch - 2, RED);
  for (let i = 0; i <= cols; i++) c.line(gx + i * cw, gy, gx + i * cw, gy + rows * ch, PARCHDK, 1);
  for (let j = 0; j <= rows; j++) c.line(gx, gy + j * ch, gx + cols * cw, gy + j * ch, PARCHDK, 1);
  // route line through the inked squares
  c.curve(
    [
      [gx + 1 * cw, gy + 1 * ch],
      [gx + 3 * cw, gy + 2.5 * ch],
      [gx + 5 * cw, gy + 4.5 * ch],
      [gx + 6 * cw, gy + 6 * ch],
    ],
    RED, 1
  );
  // tiny ship marker
  const sx = gx + 5 * cw + cw / 2;
  const sy = gy + 3 * ch + ch / 2;
  c.poly([[sx - 5, sy + 3], [sx + 5, sy + 3], [sx + 3, sy + 6], [sx - 3, sy + 6]], CREAM, INK);
  c.line(sx, sy + 3, sx, sy - 5, CREAM, 1);
  void seed;
}

// Whirlpool: hard concentric rings on the water.
function whirlpool(c: Canvas, x: number, y: number, r: number): void {
  c.ring(x, y, r, shade(TEAL, 0.55), 3);
  c.ring(x, y, r * 0.66, CREAM, 2);
  c.ring(x, y, r * 0.38, shade(TEAL, 0.55), 2);
  c.disc(x, y, r * 0.16, dark(TEALDK, 0.3));
}

// Shattered reef: dark rocks + white foam dashes.
function reef(c: Canvas, x: number, y: number, s: number): void {
  c.poly([[x - 26 * s, y], [x - 12 * s, y - 16 * s], [x - 2 * s, y - 4 * s], [x - 8 * s, y]], HULLDK, INK);
  c.poly([[x - 2 * s, y], [x + 10 * s, y - 22 * s], [x + 22 * s, y - 6 * s], [x + 14 * s, y]], HULLDK, INK);
  c.poly([[x + 18 * s, y], [x + 30 * s, y - 12 * s], [x + 38 * s, y]], [52, 52, 48] as RGB, INK);
  c.line(x - 30 * s, y + 2, x - 12 * s, y + 2, CREAM, 2);
  c.line(x + 4 * s, y + 2, x + 24 * s, y + 2, CREAM, 2);
}

// Small green isle on the horizon.
function isle(c: Canvas, x: number, y: number, w: number, h: number): void {
  c.ellipse(x, y, w / 2, h / 2, LEAF);
  c.poly([[x - w * 0.2, y], [x - w * 0.08, y - h * 1.1], [x + w * 0.05, y]], LEAFDK, INK);
  c.ellipse(x, y + 1, w / 2, h / 3, LEAFDK);
}

// Officer portrait: face + tricorn + shoulders, inside a small box.
function portrait(c: Canvas, cx: number, cy: number, r: number, coat: RGB): void {
  c.disc(cx, cy, r, PARCH2);
  c.ring(cx, cy, r, INK, 2);
  // shoulders
  c.poly(
    [[cx - r * 0.8, cy + r * 0.9], [cx + r * 0.8, cy + r * 0.9], [cx + r * 0.55, cy + r * 0.1], [cx - r * 0.55, cy + r * 0.1]],
    coat, INK
  );
  // face
  c.disc(cx, cy - r * 0.15, r * 0.42, SKIN);
  c.ring(cx, cy - r * 0.15, r * 0.42, INK, 1);
  // tricorn
  c.poly(
    [[cx - r * 0.55, cy - r * 0.3], [cx + r * 0.55, cy - r * 0.3], [cx + r * 0.28, cy - r * 0.62], [cx - r * 0.28, cy - r * 0.62]],
    INK
  );
  c.line(cx - r * 0.55, cy - r * 0.3, cx + r * 0.55, cy - r * 0.3, GOLD, 1);
  // gold button
  c.disc(cx, cy + r * 0.45, 2, GOLD);
}

// Dashed gold line through points (cannon arc / route).
function dashed(c: Canvas, pts: [number, number][], col: RGB, dash: number, gap: number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.floor(len / (dash + gap)));
    for (let k = 0; k < steps; k++) {
      const t0 = (k * (dash + gap)) / len;
      const t1 = Math.min(1, (k * (dash + gap) + dash) / len);
      c.line(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1, col, 2);
    }
  }
}

// Quadratic bezier sample points.
function bez(p0: [number, number], p1: [number, number], p2: [number, number], n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  return out;
}

// ---- shot 1: BROADSIDE! ------------------------------------------------------
export function shotCover(): Canvas {
  const c = new Canvas(W, H);
  c.fill(NAVY);
  skyGolden(c, 62, 300);
  sea(c, 0, 300, W, 420, TEAL, 11);

  // top strip: day / rank / gold
  c.panel(330, 8, 620, 26, PARCH2);
  c.textC(640, 13, "DAY 4 7 BELLS - ADMIRAL, RANK 3 OF 7 - 512 GOLD", 2, INK);
  // commission line
  c.navyPanel(280, 40, 720, 24, NAVY2);
  c.textC(640, 45, "COMMISSION 7 OF 24: SINK GORM'S BLACK TIDE, 4 DAYS LEFT", 2, CREAM);

  // headline + subtitle
  headline(c, 640, 72, "BROADSIDE!", 6);
  c.textC(640, 120, "ON THE UP-ROLL", 2, GOLDLT, INK);

  // mini-map top-left + labels
  miniMap(c, 16, 8, 180, 132, 5);
  c.rect(12, 144, 196, 30, NAVY);
  c.text(16, 147, "TREASURE ISLE WATERS", 1, GOLDLT);
  c.text(16, 159, "SEA 3 OF 6, SQUARE F5", 1, CREAM);

  // compass dial top-right + wind text
  compass(c, 1170, 78, 52);
  c.rect(1040, 136, 224, 44, NAVY);
  c.textC(1152, 140, "WIND ENE 14 KN", 1, CREAM);
  c.textC(1152, 152, "BEAM REACH 5.5 KN", 1, CREAM);
  c.textC(1152, 164, "GLASS 24 - STEADY", 1, GOLDLT);

  // sail-ho label over the enemy
  chip(c, 740, 146, 290, 22, "SAIL HO! BLACK TIDE GALLEON, 1.4 MILES", 1);

  // horizon isles
  isle(c, 850, 296, 90, 14);
  isle(c, 1080, 296, 70, 11);

  // ships: Red Eel small left, Kestrel big centre-left, Black Tide right
  ship(c, 150, 480, 170, RED_EEL);
  ship(c, 470, 440, 380, KESTREL);
  ship(c, 990, 415, 300, BLACK_TIDE);

  // cannon smoke off the Kestrel's broadside (crisp puffs)
  cannonSmoke(c, 640, 432, 1, 7);
  cannonSmoke(c, 848, 402, 0.8, 21);
  // thick broadside smoke: big billowing bank along the Kestrel's guns + drift toward the galleon
  cannonSmoke(c, 560, 520, 2.2, 33);
  cannonSmoke(c, 660, 505, 2, 41);
  cannonSmoke(c, 900, 420, 1.5, 55);

  // dashed cannon arc from the Kestrel to the galleon + range chip
  dashed(c, bez([664, 424], [760, 372], [846, 404], 24), GOLD, 9, 7);
  c.rect(700, 452, 104, 22, RED);
  c.rect(700, 452, 104, 2, GOLD);
  c.rect(700, 472, 104, 2, GOLD);
  c.textC(752, 458, "RANGE 319 YD", 1, CREAM);
  // down-roll gauge
  c.disc(830, 462, 20, PARCH2);
  c.ring(830, 462, 20, INK, 2);
  c.line(830, 462, 830 + 12, 462 - 10, RED, 2);
  c.line(830, 462, 830 - 8, 462 - 12, INK, 2);
  c.disc(830, 462, 3, INK);
  c.text(798, 486, "DOWN-ROLL, 5.5 S", 1, CREAM);

  // impact feedback, clear of every sail
  c.text(650, 340, "HIT! -18 HULL", 3, GOLDLT, INK);

  // whirlpool + shattered reef on the water
  whirlpool(c, 230, 520, 26);
  c.textC(230, 552, "WHIRLPOOL", 1, CREAM, INK);
  reef(c, 360, 540, 1);
  c.textC(360, 552, "SHATTERED REEF", 1, CREAM, INK);

  // bottom strip: class / refits / officers
  c.rect(0, 560, W, 26, NAVY2);
  c.rect(0, 560, W, 2, GOLD);
  c.rect(0, 584, W, 2, GOLD);
  c.text(16, 567, "1/4", 2, GOLDLT);
  c.textC(640, 567, "SLOOP, CLASS 2 OF 8 - 6 OF 16 REFITS - 3 OF 4 OFFICERS", 2, CREAM);

  // bottom-left: CREW table
  c.panel(16, 594, 284, 118, PARCH);
  c.text(28, 602, "CREW", 2, INK);
  c.text(288 - c.textW("30 OF 48 HANDS", 1), 604, "30 OF 48 HANDS", 1, INK);
  c.rect(28, 620, 260, 1, PARCHDK);
  c.text(28, 628, "1 SAILS 10", 1, INK);
  dotBar(c, 150, 629, 10, 14, 5, NAVY2);
  c.text(28, 643, "TRIM 97 PERCENT", 1, REDDK);
  c.text(28, 658, "2 GUNS 14", 1, INK);
  dotBar(c, 150, 659, 14, 14, 5, RED);
  c.text(28, 673, "RELOAD 8 S", 1, REDDK);
  c.text(28, 688, "3 REPAIR 6", 1, INK);
  dotBar(c, 150, 689, 6, 14, 5, [96, 140, 78] as RGB);
  c.text(28, 703, "PUMPS 3 TONS A MIN", 1, INK);

  // bottom-left: CARGO table
  c.panel(308, 594, 284, 118, PARCH);
  c.text(320, 602, "CARGO", 2, INK);
  c.text(580 - c.textW("4 OF 12 GOODS", 1), 604, "4 OF 12 GOODS", 1, INK);
  c.rect(320, 620, 260, 1, PARCHDK);
  c.bar(320, 628, 180, 12, 22 / 35, [52, 140, 120]);
  c.text(508, 630, "22 OF 35 T", 1, INK);
  c.text(320, 648, "22 OF 35 TONS, 4 OF 12 GOODS", 1, INK);
  c.text(320, 666, "COSTS 2.6 KN", 1, RED);
  c.text(320, 684, "VICTUALS 7 DAYS, EAGER", 1, INK);
  c.text(320, 702, "SEA SALT - DARK RUM - POWDER", 1, [90, 80, 60] as RGB);

  // bottom-right: shot + guns + status bars
  c.navyPanel(600, 594, 664, 118, NAVY2);
  c.text(612, 602, "CHAIN SHOT (6), 2 OF 4 SHOTS", 1, CREAM);
  c.text(1252 - c.textW("WARM", 1), 602, "WARM", 1, GOLDLT);
  c.rect(612, 620, 640, 16, RED);
  c.text(620, 624, "PORT GUNS", 1, CREAM);
  c.text(1252 - c.textW("7 READY", 1), 624, "7 READY", 1, CREAM);
  c.rect(612, 640, 640, 16, REDDK);
  c.text(620, 644, "STARBOARD GUNS", 1, CREAM);
  c.text(1252 - c.textW("LOADING", 1), 644, "LOADING", 1, CREAM);
  c.text(612, 660, "HULL", 1, CREAM);
  c.bar(664, 659, 440, 10, 133 / 160, [52, 140, 120]);
  c.text(1112, 660, "133/160", 1, CREAM);
  c.text(612, 674, "SAILS", 1, CREAM);
  c.bar(664, 673, 440, 10, 1, [52, 140, 120]);
  c.text(1112, 674, "100", 1, CREAM);
  c.text(612, 688, "CREW", 1, CREAM);
  c.bar(664, 687, 440, 10, 13 / 14, GOLD);
  c.text(1112, 688, "13/14", 1, CREAM);
  c.textC(932, 702, "BATTLE SAIL, POWDER FOR 6 - STORM IN 2:41", 1, GOLDLT);
  return c;
}

// ---- shot 2: PRIZE TAKEN! ----------------------------------------------------
export function shotBoarding(): Canvas {
  const c = new Canvas(W, H);
  c.fill(NAVY);
  skyGolden(c, 0, 260);
  sea(c, 0, 260, W, 340, TEAL, 23);

  // headline + subtitle
  headline(c, 640, 24, "PRIZE TAKEN!", 6);
  c.textC(640, 72, "THE RED EEL STRUCK HER COLOURS", 2, GOLDLT, INK);

  // horizon isles
  isle(c, 470, 256, 80, 12);
  isle(c, 700, 256, 60, 10);
  isle(c, 900, 256, 70, 11);

  // the two ships side by side in the centre
  ship(c, 500, 400, 300, KESTREL);
  ship(c, 820, 410, 250, RED_EEL);

  // left: THE PLUNDER table
  c.panel(16, 120, 314, 280, PARCH);
  c.text(28, 130, "THE PLUNDER", 2, INK);
  c.rect(28, 150, 290, 1, PARCHDK);
  const goods: [string, string, number, RGB][] = [
    ["SEA SALT", "2T", 122, [214, 196, 158] as RGB],
    ["DARK RUM", "3T", 165, [120, 70, 40] as RGB],
    ["POWDER KEGS", "5T", 225, [60, 60, 60] as RGB],
    ["SUNKEN RELICS", "1T", 410, GOLD],
    ["BLACK PEPPER", "2T", 180, [90, 80, 60] as RGB],
    ["AMBER", "1T", 165, [214, 150, 60] as RGB],
  ];
  goods.forEach((g, i) => {
    const y = 160 + i * 32;
    c.rect(28, y + 1, 10, 10, g[3], INK);
    c.text(46, y, g[0], 1, INK);
    c.text(200, y, g[1], 1, INK);
    const vs = String(g[2]);
    c.text(318 - c.textW(vs, 1), y, vs, 1, INK);
    if (i < goods.length - 1) c.rect(28, y + 20, 290, 1, PARCHDK);
  });
  c.text(28, 358, "WORTH 1,267", 3, RED, INK);

  // left below: commission done + faction standings
  c.panel(16, 412, 314, 148, PARCH);
  c.text(28, 422, "COMMISSION DONE", 2, INK);
  c.text(318 - c.textW("+1200", 2), 422, "+1200", 2, RED);
  c.text(28, 448, "THE RED EEL", 1, REDDK);
  c.rect(28, 462, 290, 1, PARCHDK);
  const factions: [string, string, RGB][] = [
    ["THE ADMIRALTY", "NEUTRAL", INK],
    ["THE SALT GUILD", "WARY", RED],
    ["THE TIDE CLANS", "NEUTRAL", INK],
    ["THE FREE PORTS", "FRIENDLY", [64, 110, 60] as RGB],
  ];
  factions.forEach((f, i) => {
    const y = 472 + i * 20;
    c.text(28, y, f[0], 1, INK);
    c.text(318 - c.textW(f[1], 1), y, f[1], 1, f[2]);
  });

  // centre-bottom: three stat boxes
  const stats: [string, string][] = [
    ["7", "BROADSIDES"],
    ["28", "HITS"],
    ["388", "LONGEST HIT YARDS"],
  ];
  stats.forEach((s, i) => {
    const x = 350 + i * 205;
    c.panel(x, 470, 190, 90, PARCH2);
    c.textC(x + 95, 484, s[0], 4, RED, INK);
    c.textC(x + 95, 532, s[1], 1, INK);
  });
  c.rect(500, 566, 280, 16, NAVY);
  c.textC(640, 569, "RED EEL, ADMIRAL'S PRIZE", 1, GOLDLT);

  // right: NOTORIETY table
  c.panel(950, 120, 314, 440, PARCH);
  c.text(962, 130, "NOTORIETY", 2, INK);
  c.text(1252 - c.textW("RANK 3 OF 7", 1), 132, "RANK 3 OF 7", 1, RED);
  c.rect(962, 150, 290, 1, PARCHDK);
  const ranks: [string, number][] = [
    ["TERROR OF THE SALT SEAS", 2800],
    ["DREAD OF THE ROADS", 1900],
    ["INK CAPTAIN", 1200],
    ["SEA WOLF", 640],
    ["CORSAIR", 320],
    ["RAIDER", 120],
    ["DECKHAND", 0],
  ];
  ranks.forEach((r, i) => {
    const y = 160 + i * 52;
    if (r[0] === "CORSAIR") c.rect(958, y - 4, 298, 44, GOLD);
    c.text(962, y + 8, r[0], 1, INK);
    const vs = String(r[1]);
    c.text(1252 - c.textW(vs, 2), y + 4, vs, 2, r[0] === "CORSAIR" ? RED : INK);
    if (i < ranks.length - 1) c.rect(962, y + 44, 290, 1, PARCHDK);
  });
  c.text(962, 530, "CORSAIR IS OUR RANK - 320 NOTORIETY", 1, REDDK);

  // voyage strip + three action buttons
  c.rect(0, 600, W, 28, NAVY2);
  c.rect(0, 600, W, 2, GOLD);
  c.rect(0, 626, W, 2, GOLD);
  c.textC(640, 607, "VOYAGE: DAY 4, 1 PRIZE, 19 SQUARES INKED", 2, CREAM);
  const buttons: [number, number, string][] = [
    [290, 560, "PLUNDER [ENTER]"],
    [580, 780, "TAKE HER [T]"],
    [800, 1010, "SINK HER [K]"],
  ];
  for (const [x0, x1, label] of buttons) {
    c.panel(x0, 640, x1 - x0, 60, PARCH2);
    c.textC((x0 + x1) / 2, 663, label, 2, INK);
  }
  return c;
}

// ---- shot 3: PORT: SALTQUAY ---------------------------------------------------
export function shotPort(): Canvas {
  const c = new Canvas(W, H);
  c.fill(NAVY);

  // headline top-left, gold top-right
  c.text(16, 14, "PORT: SALTQUAY", 5, GOLDLT, INK);
  c.text(16, 56, "GORM'S BLACK TIDE IS TWO DAYS SOUTH. FIT FOR THE CHASE.", 1, GOLDLT);
  c.text(1264 - c.textW("512 GOLD", 4), 16, "512 GOLD", 4, GOLDLT, INK);

  // ---- left column: REFITS ---------------------------------------------------
  c.panel(16, 88, 314, 548, PARCH);
  c.text(28, 96, "REFITS", 2, INK);
  c.text(318 - c.textW("2 OF 12 FITTED", 1), 98, "2 OF 12 FITTED", 1, REDDK);
  const tabs = ["HULL", "RIG", "GUNS", "QUARTERS"];
  tabs.forEach((t, i) => {
    const x = 24 + i * 72;
    const hot = t === "GUNS";
    c.rect(x, 118, 68, 22, hot ? GOLD : PARCH2, INK);
    c.textC(x + 34, 124, t, 1, INK);
  });
  const refits: [string, string, number, boolean][] = [
    ["COPPER BOTTOM", "+10 PERCENT SPEED", 240, true],
    ["LONG NINES", "+18 PERCENT REACH", 300, true],
    ["FLINTLOCKS", "+20 PERCENT HIT CHANCE", 280, false],
    ["GUN TACKLES", "RELOAD 15 PERCENT SOONER", 180, false],
    ["STORM CANVAS", "+25 PERCENT STORM SPEED", 260, false],
    ["OAK HULL", "+40 MAX HULL", 410, false],
    ["POWDER MAGAZINE", "+10 POWDER", 380, false],
    ["CROW'S NEST", "SPOT SHIPS 30 PERCENT FARTHER", 150, false],
    ["BRASS COMPASS", "WIND SHOWN TRUE", 120, false],
    ["TIDE CHARMS", "TIDE SURGE COOLDOWN -20 PERCENT", 230, false],
    ["CHAIN PLATES", "+15 PERCENT CHAIN DAMAGE", 200, false],
    ["SAILCLOTH", "+8 PERCENT SAIL SPEED", 170, false],
    ["SPARE SPARS", "REPAIR SAILS TWICE AS FAST", 140, false],
    ["WATER CASKS", "+3 DAYS VICTUALS", 90, false],
    ["SURGE SAILS", "+12 PERCENT TIDE SURGE", 260, false],
    ["STORM LANTERNS", "STORM DAMAGE HALVED", 310, false],
  ];
  refits.forEach((r, i) => {
    const y = 146 + i * 29;
    c.text(28, y + 2, r[0], 1, INK);
    const price = String(r[2]) + " GOLD";
    c.text(318 - c.textW(price, 1), y + 2, price, 1, REDDK);
    c.text(28, y + 13, r[1], 1, [110, 90, 60] as RGB);
    const btn = r[3] ? "REMOVE" : "FIT";
    c.rect(268, y + 12, 50, 13, r[3] ? RED : GOLD, INK);
    c.textC(293, y + 14, btn, 1, r[3] ? CREAM : INK);
    if (i < refits.length - 1) c.rect(28, y + 26, 290, 1, PARCHDK);
  });
  c.text(28, 616, "2 FITTED - COPPER BOTTOM, LONG NINES", 1, REDDK);

  // ---- centre column: YOUR SLOOP ---------------------------------------------
  c.panel(346, 88, 588, 548, PARCH);
  c.text(358, 96, "YOUR SLOOP - KESTREL", 2, INK);
  c.text(922 - c.textW("2 OF 12 REFITS", 1), 98, "2 OF 12 REFITS", 1, REDDK);
  // sea band inside the panel, ship on it
  c.vgrad(354, 200, 572, 150, TEAL, dark(TEAL, 0.4));
  for (let k = 0; k < 4; k++) {
    const yy = 220 + k * 32;
    c.line(370, yy, 500, yy + 3, SEALT, 1);
    c.line(600, yy + 4, 760, yy, SEALT, 1);
    c.line(820, yy, 910, yy + 3, SEALT, 1);
  }
  ship(c, 640, 330, 380, KESTREL);
  c.text(358, 360, "SLOOP, CLASS 2 OF 8", 1, INK);
  c.text(922 - c.textW("SWAP IN SHIPYARD", 1), 360, "SWAP IN SHIPYARD", 1, REDDK);
  // stats: two columns of rows
  const leftStats: [string, number][] = [
    ["SAILS 10", 10],
    ["GUNS 6", 6],
    ["REPAIR 6", 6],
  ];
  leftStats.forEach((s, i) => {
    const y = 384 + i * 24;
    c.text(358, y, s[0], 1, INK);
    dotBar(c, 470, y + 1, s[1], 14, 5, NAVY2);
  });
  c.text(358, 456, "CARGO 28 OF 35 T", 1, INK);
  c.bar(500, 455, 120, 10, 28 / 35, [52, 140, 120]);
  c.text(660, 384, "COSTS 3.1 KN", 1, RED);
  c.text(660, 408, "TRIM 97 PERCENT", 1, INK);
  c.text(660, 432, "RELOAD 8 S", 1, INK);
  c.text(660, 456, "PUMPS 3 T A MIN", 1, INK);
  c.text(660, 480, "VICTUALS 7 DAYS, EAGER", 1, REDDK);
  c.text(358, 480, "POWDER 24 - SHOT 60", 1, INK);

  // four officer portraits along the bottom
  const officers: [string, string, string, RGB][] = [
    ["BOSUN", "J. REEF", "VICTUALS 7 DAYS, EAGER", [96, 140, 78] as RGB],
    ["GUNNER", "F. VOSS", "RELOAD 1.9 S", COATRED],
    ["CARPENTER", "E. MARSH", "PUMPS 2 T / MIN", [120, 90, 50] as RGB],
    ["NAVIGATOR", "T. OAK", "TRIM 97 PERCENT", NAVY2],
  ];
  officers.forEach((o, i) => {
    const x = 354 + i * 146;
    c.panel(x, 506, 140, 122, PARCH2);
    portrait(c, x + 70, 540, 20, o[3]);
    c.textC(x + 70, 566, o[0], 1, REDDK);
    c.textC(x + 70, 580, o[1], 2, INK);
    c.textC(x + 70, 600, o[2], 1, [90, 80, 60] as RGB);
  });

  // ---- right column: SHIPYARD grid -------------------------------------------
  c.panel(950, 88, 314, 312, PARCH);
  c.text(962, 96, "SHIPYARD", 2, INK);
  c.text(1252 - c.textW("8 CLASSES", 1), 98, "8 CLASSES", 1, REDDK);
  const classes: [string, string, ShipOpts2][] = [
    ["CUTTER", "BUY 220", { masts: 2 }],
    ["SLOOP", "YOURS", { masts: 2 }],
    ["LUGGER", "BUY 480", { masts: 2 }],
    ["BRIG", "BUY 900", { masts: 2 }],
    ["KETCH", "BUY 640", { masts: 2 }],
    ["XEBEC", "BUY 720", { masts: 2 }],
    ["FLUYT", "BUY 1100", { masts: 3 }],
    ["GALLEON", "BUY 1400", { masts: 3 }],
  ];
  classes.forEach((cl, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 956 + col * 78;
    const y = 122 + row * 134;
    const yours = cl[1] === "YOURS";
    c.rect(x, y, 76, 132, PARCH2, INK);
    if (yours) {
      c.rect(x, y, 76, 3, GOLD);
      c.rect(x, y + 129, 76, 3, GOLD);
      c.rect(x, y, 3, 132, GOLD);
      c.rect(x + 73, y, 3, 132, GOLD);
    }
    const hullC = cl[0] === "GALLEON" ? BLACK_TIDE : cl[0] === "SLOOP" ? KESTREL : RED_EEL;
    ship(c, x + 38, y + 96, 64, { ...hullC, masts: cl[2].masts, helm: false });
    c.textC(x + 38, y + 106, cl[0], 1, INK);
    c.textC(x + 38, y + 120, cl[1], 1, yours ? RED : REDDK);
  });

  // ---- right column below: REFITS 6 OF 16 grid --------------------------------
  c.panel(950, 412, 314, 224, PARCH);
  c.text(962, 420, "REFITS 6 OF 16", 2, INK);
  const gridRows: [string, string[]][] = [
    ["HULL", ["CB", "OH", "PM", "SL"]],
    ["RIG", ["SC", "CN", "SS", "SP"]],
    ["GUNS", ["LN", "FL", "GT", "TC"]],
    ["QUARTERS", ["BC", "HD", "WC", "ST"]],
  ];
  const fitted = new Set(["CB", "LN", "SC", "GT", "OH", "BC"]);
  gridRows.forEach((gr, ri) => {
    const y = 448 + ri * 44;
    c.text(962, y + 12, gr[0], 1, INK);
    gr[1].forEach((code, ci) => {
      const x = 1024 + ci * 56;
      const isFit = fitted.has(code);
      c.rect(x, y, 52, 38, isFit ? GOLD : PARCH2, INK);
      c.textC(x + 26, y + 13, code, 2, isFit ? RED : INK);
    });
  });

  // ---- bottom bar ---------------------------------------------------------------
  const tabs2: [number, number, string, boolean][] = [
    [16, 180, "MARKET", false],
    [190, 354, "CREW", false],
    [364, 528, "SHIPYARD", false],
    [538, 702, "REFITS", true],
    [712, 876, "CHARTS", false],
    [886, 1050, "TAVERN", false],
    [1060, 1264, "SET SAIL [ENTER]", true],
  ];
  for (const [x0, x1, label, hot] of tabs2) {
    c.panel(x0, 650, x1 - x0, 56, hot ? GOLD : PARCH2);
    c.textC((x0 + x1) / 2, 671, label, 2, INK);
  }
  return c;
}

type ShipOpts2 = { masts: number };

// ---- shot 4: THE CHART OF THE SALT SEAS -----------------------------------------
export function shotStorm(): Canvas {
  const c = new Canvas(W, H);
  c.fill(PARCH);
  // faint full-frame grid
  for (let x = 0; x <= W; x += 64) c.line(x, 0, x, H, PARCHDK, 1);
  for (let y = 0; y <= H; y += 64) c.line(0, y, W, y, PARCHDK, 1);

  // headline
  c.text(16, 14, "THE CHART OF THE SALT SEAS", 5, INK);

  // ---- chart area ---------------------------------------------------------------
  const cx0 = 16;
  const cy0 = 60;
  const cx1 = 830;
  const cy1 = 640;
  c.panel(cx0, cy0, cx1 - cx0, cy1 - cy0, PARCH2);
  const gx = cx0 + 8;
  const gy = cy0 + 8;
  const gw = cx1 - cx0 - 16;
  const gh = cy1 - cy0 - 16;
  const cols = 8;
  const rows = 8;
  const cw = gw / cols;
  const ch = gh / rows;
  // 19 inked squares
  const inked: [number, number][] = [
    [0, 0], [1, 0], [2, 1], [1, 2], [2, 2], [3, 2], [3, 3], [4, 3],
    [2, 4], [3, 4], [4, 5], [5, 5], [5, 6], [6, 6], [6, 2], [5, 1],
    [4, 6], [6, 5], [1, 5],
  ];
  for (const [ix, iy] of inked) {
    c.rect(gx + ix * cw + 1, gy + iy * ch + 1, cw - 2, ch - 2, mix(PARCH, NAVY2, 0.25));
  }
  c.rect(gx + 5 * cw + 1, gy + 3 * ch + 1, cw - 2, ch - 2, mix(PARCH, RED, 0.3));
  for (let i = 0; i <= cols; i++) c.line(gx + i * cw, gy, gx + i * cw, gy + rows * ch, PARCHDK, 1);
  for (let j = 0; j <= rows; j++) c.line(gx, gy + j * ch, gx + cols * cw, gy + j * ch, PARCHDK, 1);

  // landmasses: Saltquay coast top-left, Treasure Isle bottom-right
  c.poly(
    [[gx + 10, gy + 10], [gx + 180, gy + 6], [gx + 210, gy + 60], [gx + 150, gy + 110], [gx + 60, gy + 100], [gx + 8, gy + 60]],
    [216, 196, 150] as RGB, INK
  );
  c.poly(
    [[gx + 640, gy + 460], [gx + 760, gy + 450], [gx + 790, gy + 520], [gx + 720, gy + 560], [gx + 640, gy + 540]],
    [216, 196, 150] as RGB, INK
  );
  // red X on Treasure Isle
  c.line(gx + 700, gy + 490, gx + 716, gy + 506, RED, 3);
  c.line(gx + 716, gy + 490, gx + 700, gy + 506, RED, 3);
  c.text(gx + 690, gy + 512, "TREASURE ISLE", 1, RED);

  // route from Saltquay to the isle (dashed gold)
  dashed(
    c,
    bez([gx + 100, gy + 60], [gx + 300, gy + 220], [gx + 708, gy + 498], 24),
    [160, 120, 40] as RGB, 8, 6
  );

  // sea names
  const seaNames: [string, number, number][] = [
    ["THE SALT ROADS", 300, 120],
    ["WRECKWATER", 140, 300],
    ["THE PALE REACH", 560, 110],
    ["THE STORMWALL", 640, 300],
    ["GULLWATER", 300, 480],
    ["THE SHIVERING SEA", 620, 500],
  ];
  for (const [name, sx, sy] of seaNames) {
    c.textC(sx, sy, name, 2, INK);
    c.line(sx - c.textW(name, 2) / 2, sy + 16, sx + c.textW(name, 2) / 2, sy + 16, RED, 1);
  }

  // compass rose
  compass(c, 650, 190, 34);

  // small Kestrel on the chart
  ship(c, 480, 380, 90, KESTREL);

  // Gorm label chip
  c.rect(440, 415, 264, 18, PARCH2, RED);
  c.textC(572, 419, "GORM'S BLACK TIDE, BEARING 186", 1, RED);

  // ports: dot + label (labels flip left near the right edge)
  const ports: [string, number, number][] = [
    ["SALTQUAY", 120, 180],
    ["TIDEGATE", 230, 140],
    ["BARRELHAVEN", 340, 210],
    ["CASKTOWN", 450, 150],
    ["GULL'S REST", 540, 230],
    ["LANTERN QUAY", 680, 150],
    ["WRECKPORT", 760, 230],
    ["SALTSPIRE", 140, 255],
    ["HOLLOW ANCHORAGE", 280, 340],
    ["KELPFORD", 420, 300],
    ["BRINEHAVEN", 540, 360],
    ["CINDER QUAY", 700, 330],
    ["TALLOW PORT", 120, 430],
    ["DRIFTWOOD", 240, 440],
    ["GULLROCK", 400, 440],
    ["STORMHAVEN", 560, 480],
    ["PARCHMENT BAY", 700, 470],
    ["INKWELL PORT", 770, 540],
  ];
  for (const [name, px, py] of ports) {
    c.disc(px, py, 4, INK);
    c.ring(px, py, 4, GOLD, 1);
    const w = c.textW(name, 1);
    if (px + 10 + w > cx1 - 12) c.text(px - 10 - w, py - 3, name, 1, INK);
    else c.text(px + 10, py - 3, name, 1, INK);
  }
  c.text(40, 600, "HERE BE NO LONGER", 1, INK);
  c.line(40, 612, 170, 612, RED, 1);

  // ---- right column: THE SALT SEAS table ----------------------------------------
  c.panel(846, 60, 418, 384, PARCH);
  c.text(858, 68, "THE SALT SEAS", 2, INK);
  c.rect(858, 90, 394, 1, PARCHDK);
  const seas: [string, string, string, string][] = [
    ["THE SALT ROADS", "4 OF 6", "SELLS SALT, BUYS RUM", "GUN LAW"],
    ["WRECKWATER", "3 OF 6", "SELLS RUM, BUYS TIMBER", "FOG BANKS"],
    ["THE PALE REACH", "2 OF 6", "SELLS AMBER, BUYS CLOTH", "REEFS AND CHANNELS"],
    ["THE STORMWALL", "4 OF 6", "SELLS POWDER, BUYS IRON", "SQUALL LINES AND ASH"],
    ["GULLWATER", "3 OF 6", "SELLS FISH, BUYS SPICE", "TRADE WINDS"],
    ["THE SHIVERING SEA", "3 OF 6", "SELLS FURS, BUYS RUM", "DEAD CALMS"],
  ];
  seas.forEach((s, i) => {
    const y = 100 + i * 56;
    c.text(858, y, s[0], 1, INK);
    c.text(1252 - c.textW(s[1], 1), y, s[1], 1, RED);
    c.text(858, y + 14, s[2], 1, [90, 80, 60] as RGB);
    c.text(1252 - c.textW(s[3], 1), y + 28, s[3], 1, RED);
    if (i < seas.length - 1) c.rect(858, y + 44, 394, 1, PARCHDK);
  });

  // ---- counts grid ----------------------------------------------------------------
  const counts: [string, string][] = [
    ["18", "PORTS"],
    ["12", "GOODS"],
    ["8", "SHIPS"],
    ["6", "SEAS"],
    ["24", "COMMISSIONS"],
    ["19", "OF 64 SQUARES INKED"],
  ];
  counts.forEach((ct, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 846 + col * 140;
    const y = 456 + row * 94;
    c.panel(x, y, 132, 88, PARCH2);
    c.textC(x + 66, y + 10, ct[0], 4, RED, INK);
    c.textC(x + 66, y + 58, ct[1], 1, INK);
  });

  // ---- bottom strip ------------------------------------------------------------------
  c.rect(0, 652, W, 54, NAVY2);
  c.rect(0, 652, W, 2, GOLD);
  c.rect(0, 704, W, 2, GOLD);
  c.textC(640, 672, "18 PORTS, 12 GOODS, 8 SHIPS, 6 SEAS, 24 COMMISSIONS, 16 REFITS, 4 SHOT TYPES, 19 OF 64 INKED", 2, CREAM);
  return c;
}

// ---- the four shots, in order ---------------------------------------------------------
export const SHOTS = [
  { name: "01-cover.jpg", paint: shotCover },
  { name: "02-boarding.jpg", paint: shotBoarding },
  { name: "03-storm.jpg", paint: shotPort },
  { name: "04-port.jpg", paint: shotStorm },
];
