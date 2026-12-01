// The four screenshots, painted from scratch by the rasterizer: golden-hour
// broadside, boarding action, storm, and the port chart table. A shared HUD
// keeps every frame a readable game: plunder toward 800 gold, storm clock,
// hull and crew, objectives, cargo, and controls.
import {
  Canvas, GOLD, PARCH, INK, clamp, mix, shade, mulberry32,
  skyGolden, skyStorm, sea, ship, person, cannon, cannonSmoke, compass,
} from './render.ts';

const W = 1280;
const H = 720;

export interface HudState {
  gold: number;
  storm: string;
  stormHot: boolean;
  ticker: string;
  hull: number;
  hullMax: number;
  speed: string;
  caption: string;
  sunk: number;
  crew: string;
}

function topHud(c: Canvas, s: HudState): void {
  // Top strip.
  c.rect(0, 0, W, 84, [8, 12, 20], 0.72);
  compass(c, 52, 44, 30);
  c.text(96, 92, 'WIND 15 KTS', 1, PARCH);
  c.text(96, 104, 'BEAM REACH', 1, PARCH);
  // Ship panel.
  c.panel(108, 8, 322, 70, GOLD);
  c.text(120, 14, 'THE KESTREL', 2, GOLD);
  c.text(120, 32, 'ADM. MARA VOSS - SLOOP', 1, PARCH);
  c.text(120, 44, s.speed + '  FULL CANVAS', 1, [150, 220, 160]);
  c.text(300, 14, 'GOLD ' + s.gold, 2, GOLD);
  c.text(120, 58, 'HULL', 1, PARCH);
  c.bar(158, 57, 120, 10, s.hull / s.hullMax, [86, 200, 110]);
  c.text(284, 58, s.hull + '/' + s.hullMax, 1, PARCH);
  c.text(300, 32, 'CREW ' + s.crew, 1, PARCH);
  c.text(300, 44, 'SUNK ' + s.sunk, 1, PARCH);
  // Centre buttons + ticker.
  c.panel(446, 10, 120, 26, GOLD);
  c.textC(506, 16, '[M] CHART', 1, PARCH);
  c.panel(574, 10, 120, 26, GOLD);
  c.textC(634, 16, '[TAB] CREW', 1, PARCH);
  c.panel(702, 10, 120, 26, GOLD);
  c.textC(762, 16, 'SOUND: ON', 1, PARCH);
  const stormCol: [number, number, number] = s.stormHot ? [232, 84, 64] : GOLD;
  c.panel(830, 10, 176, 26, stormCol);
  c.textC(918, 16, s.storm, 1, stormCol);
  c.panel(446, 42, 560, 28, GOLD);
  c.textC(726, 49, s.ticker, 1, [255, 236, 180]);
}

function objectives(c: Canvas, gold: number): void {
  c.panel(12, 148, 200, 168, GOLD);
  c.text(24, 156, "CAPTAIN'S ORDERS", 1, GOLD);
  c.text(24, 176, 'O  SINK GORM', 1, PARCH);
  c.text(150, 176, '0/1', 1, PARCH);
  c.text(24, 192, 'O  LOOT 800 GOLD', 1, PARCH);
  c.text(150, 192, gold + '/800', 1, GOLD);
  c.text(24, 208, 'O  REACH THE ISLE', 1, PARCH);
  c.text(150, 208, '2 LEAGUES', 1, PARCH);
  c.text(24, 228, 'VOYAGE DAY 4 - 7 BELLS', 1, PARCH);
  c.text(24, 248, 'PRIZES SUNK: ' + (gold >= 652 ? '1' : '0'), 1, PARCH);
  c.text(24, 264, 'SHOT: ROUND - CHAIN', 1, PARCH);
  c.text(24, 280, 'GRAPE - GLASS [1-4]', 1, PARCH);
  c.text(24, 298, 'POWDER 24 - SHOT 60', 1, PARCH);
}

function cargoPanel(c: Canvas, gold: number): void {
  const x = 1014;
  const w = 254;
  c.panel(x, 8, w, 660, GOLD);
  c.text(x + 12, 16, 'CREW & CARGO', 2, GOLD);
  c.text(x + 150, 16, '12 / 12 HANDS', 1, PARCH);
  c.text(x + 12, 38, 'SLOOP - 6 GUNS', 1, PARCH);
  c.text(x + 12, 52, 'SALTQUAY - HOME PORT', 1, [150, 220, 160]);
  c.text(x + 12, 66, 'CHEAP SALT & RUM HERE', 1, PARCH);
  c.text(x + 12, 86, 'COMMODITY   PRICE  HOLD', 1, GOLD);
  const rows: [string, string, string][] = [
    ['SEA SALT', '12G', '6'],
    ['DARK RUM', '18G', '5'],
    ['POWDER KEGS', '24G', '7'],
    ['SUNKEN RELICS', '40G', '2'],
  ];
  rows.forEach(([name, price, hold], i) => {
    const y = 102 + i * 16;
    c.text(x + 12, y, name, 1, PARCH);
    c.text(x + 150, y, price, 1, GOLD);
    c.text(x + 205, y, hold, 1, PARCH);
  });
  c.text(x + 12, 172, 'CREW STATIONS', 1, GOLD);
  const stations: [string, string][] = [
    ['GUNNERS', '6 GUNS - FASTER RELOAD'],
    ['SAILORS', 'SAIL AND TACK SPEED'],
    ['CARPENTERS', 'HULL KNIT OVER TIME'],
  ];
  stations.forEach(([name, note], i) => {
    const y = 188 + i * 28;
    c.text(x + 12, y, name, 1, PARCH);
    c.text(x + 12, y + 12, note, 1, [170, 180, 190]);
    c.text(x + 205, y, '- 5 +', 1, GOLD);
  });
  c.text(x + 12, 280, 'CARGO HOLD  20/32T', 1, GOLD);
  c.text(x + 12, 296, 'SEA 6 DARK 5 POWDER 7', 1, PARCH);
  c.text(x + 12, 312, 'SUNKEN 2', 1, PARCH);
  c.text(x + 12, 334, 'SPEED VS GUNS BALANCE', 1, GOLD);
  c.text(x + 12, 350, 'SAILING SPEED', 1, PARCH);
  c.bar(x + 12, 364, 150, 9, 0.82, [110, 210, 200]);
  c.text(x + 170, 364, '13.5 KTS', 1, PARCH);
  c.text(x + 12, 382, 'BROADSIDE GUNS', 1, PARCH);
  c.bar(x + 12, 396, 150, 9, 0.62, [232, 150, 60]);
  c.text(x + 170, 396, '6X', 1, PARCH);
  c.text(x + 12, 414, 'RELOAD READY - POWDER 24', 1, [150, 220, 160]);
  c.text(x + 12, 436, 'TREASURY: ' + gold + ' GOLD', 1, GOLD);
  c.text(x + 12, 452, 'PRIZES SUNK: ' + (gold >= 652 ? '1' : '0'), 1, PARCH);
  // Minimap: charted sea with the route to Treasure Isle.
  c.text(x + 12, 478, 'CHART - TREASURE ISLE', 1, GOLD);
  c.rect(x + 12, 494, 230, 110, [14, 26, 40], 0.95);
  c.rect(x + 12, 494, 230, 2, GOLD, 0.8);
  const rng = mulberry32(7);
  for (let i = 0; i < 8; i++) {
    c.softDisc(x + 30 + rng() * 190, 510 + rng() * 78, 12 + rng() * 18, [46, 84, 70], 0.7);
  }
  c.softDisc(x + 200, 520, 16, [196, 168, 110], 0.9);
  c.text(x + 188, 540, 'X', 2, [200, 40, 30]);
  c.text(x + 176, 552, 'ISLE', 1, GOLD);
  let px = x + 40;
  let py = 580;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const qx = x + 40 + t * 156;
    const qy = 580 - 58 * Math.sin(t * Math.PI * 0.9) - t * 8;
    c.line(px, py, qx, qy, 2, GOLD, 0.85);
    px = qx;
    py = qy;
  }
  c.disc(x + 40, 580, 4, GOLD);
  c.text(x + 28, 588, 'KESTREL', 1, PARCH);
  c.text(x + 12, 614, 'STORM WALL CLOSING', 1, [232, 120, 90]);
  c.text(x + 12, 630, 'FROM THE EAST - 2:41', 1, PARCH);
  c.text(x + 12, 650, 'GORM: BLACK TIDE - 1 LEAGUE', 1, PARCH);
}

function bottomBar(c: Canvas, s: HudState): void {
  c.rect(0, 676, W, 44, [8, 12, 20], 0.85);
  c.text(14, 690, 'A/D HELM  W/S SAILS  HOLD/CLICK MOUSE: CANNON ARC  TAB CREW  M CHART  E TRADE  Q TIDE SURGE', 1, PARCH);
  c.panel(880, 682, 180, 30, [120, 200, 120]);
  c.textC(970, 690, 'GUNS READY - FIRE!', 1, [190, 255, 190]);
  c.panel(1072, 682, 190, 30, [110, 170, 220]);
  c.textC(1167, 690, 'TIDE SURGE [Q] READY', 1, [210, 235, 255]);
  c.text(14, 660, s.caption, 1, [220, 225, 235]);
}

function nameTag(c: Canvas, cx: number, y: number, label: string): void {
  const w = c.textW(label, 1) + 18;
  c.rect(cx - w / 2, y, w, 16, [8, 12, 20], 0.85);
  c.rect(cx - w / 2, y, w, 1, GOLD, 0.9);
  c.textC(cx, y + 4, label, 1, PARCH);
}

function dottedArc(c: Canvas, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  let px = x0;
  let py = y0;
  for (let i = 1; i <= 26; i++) {
    const t = i / 26;
    const qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    if (i % 2 === 0) c.disc(qx, qy, 3, [255, 220, 120], 0.9);
    px = qx;
    py = qy;
  }
  c.ring(x1, y1, 14, 2, [255, 220, 120], 0.95);
  c.ring(x1, y1, 6, 2, [255, 220, 120], 0.95);
}

function stormWall(c: Canvas, x: number): void {
  // A distant storm front banked low along the horizon, visible between
  // the ships and clear of the HUD panels.
  const rng = mulberry32(55);
  for (let i = 0; i < 22; i++) {
    const cx = 230 + rng() * 780;
    const cy = 210 + rng() * 105;
    const r = 46 + rng() * 64;
    c.softDisc(cx, cy, r, [38, 34, 62], 0.6);
    c.softDisc(cx + 14, cy + 20, r * 0.6, [22, 20, 40], 0.55);
  }
  c.textC(615, 300, 'STORM WALL', 1, [200, 190, 230]);
  void x;
}

function baseHud(s: HudState): HudState {
  return s;
}

// ---- Shot 1: cover, golden-hour broadside ----
export function shotCover(): Canvas {
  const c = new Canvas(W, H);
  skyGolden(c, 980, 180);
  sea(c, 330, [16, 52, 78], [120, 180, 200], 980, 260, 11);
  stormWall(c, 1180);
  // Distant sails and a whirlpool on the charted sea.
  ship(c, 300, 470, 0.42, { hull: [122, 84, 44], sail: [226, 214, 190], flag: [178, 52, 48], heel: 0, facing: 1, guns: false });
  nameTag(c, 300, 300, 'RED EEL - SLOOP');
  c.ring(300, 600, 34, 3, [140, 190, 210], 0.5);
  c.ring(300, 600, 22, 2, [140, 190, 210], 0.6);
  nameTag(c, 300, 560, 'WHIRLPOOL');
  // Gorm's Black Tide galleon, red sails, closing from the east.
  ship(c, 860, 420, 0.95, { hull: [58, 34, 40], sail: [168, 52, 52], flag: [20, 16, 16], heel: 0.05, facing: -1, guns: true });
  nameTag(c, 860, 200, 'BLACK TIDE - GALLEON');
  nameTag(c, 860, 462, "GORM'S WAKE");
  // The Kestrel, centre, full canvas, Mara at the helm on the quarterdeck.
  ship(c, 540, 520, 1.05, { hull: [122, 84, 44], sail: [238, 226, 198], flag: [212, 175, 105], heel: 0.04, facing: 1, guns: true });
  nameTag(c, 540, 240, 'KESTREL - SLOOP');
  person(c, 420, 490, 1.15, { skin: [214, 164, 122], shirt: [178, 52, 48], pants: [38, 44, 58], hat: [30, 26, 24], hair: [58, 38, 22], pose: 'helm', facing: 1, lean: 6 });
  c.text(380, 390, 'ADM. MARA VOSS', 1, GOLD);
  person(c, 620, 492, 1.0, { skin: [196, 148, 108], shirt: [52, 88, 120], pants: [44, 40, 34], hat: null, hair: [30, 20, 12], pose: 'point', facing: 1, lean: 8 });
  person(c, 500, 492, 0.95, { skin: [222, 176, 132], shirt: [120, 96, 52], pants: [40, 38, 30], hat: [70, 60, 44], hair: [40, 28, 16], pose: 'gun', facing: 1, lean: 4 });
  // Cannon arc across the water and a hit burst on the Black Tide.
  dottedArc(c, 680, 470, 790, 400, 860, 415);
  c.softDisc(860, 410, 26, [255, 200, 90], 0.7);
  c.text(745, 438, 'HIT! -18 HULL', 2, [255, 214, 110]);
  // Reef and wreck hazards on the chart.
  c.softDisc(330, 600, 40, [90, 100, 96], 0.55);
  c.softDisc(330, 592, 26, [140, 150, 148], 0.5);
  nameTag(c, 330, 630, 'SHATTER REEF');
  c.line(880, 560, 920, 600, 4, [96, 70, 40], 0.9);
  nameTag(c, 900, 612, 'WRECK OF THE MERIDIAN');
  const hud = baseHud({
    gold: 512, storm: 'STORM IN 2:41', stormHot: false,
    ticker: 'FULL CANVAS RAISED - RED SAILS SIGHTED OFF TREASURE ISLE!',
    hull: 133, hullMax: 160, speed: '13.5 KTS', caption: 'FULL CANVAS SET - THE RED EEL IS CLOSING ON OUR BEAM.',
    sunk: 0, crew: '13/14',
  });
  topHud(c, hud);
  objectives(c, 512);
  cargoPanel(c, 512);
  bottomBar(c, hud);
  return c;
}

// ---- Shot 2: boarding, cannon smoke that reads as smoke ----
export function shotBoarding(): Canvas {
  const c = new Canvas(W, H);
  skyGolden(c, 700, 170);
  sea(c, 330, [18, 56, 84], [130, 185, 205], 700, 240, 23);
  // The two ships locked together, grappled rail to rail.
  ship(c, 480, 520, 1.0, { hull: [122, 84, 44], sail: [238, 226, 198], flag: [212, 175, 105], heel: 0.03, facing: 1, guns: true });
  nameTag(c, 480, 250, 'KESTREL - SLOOP');
  ship(c, 800, 505, 0.92, { hull: [96, 52, 44], sail: [196, 74, 66], flag: [20, 16, 16], heel: -0.04, facing: -1, guns: true });
  nameTag(c, 800, 240, 'RED EEL - SLOOP');
  c.textC(640, 282, 'CRIPPLED - BOARD [B]', 1, [255, 220, 120]);
  // Grappling hooks and boarding planks between the hulls.
  for (let i = 0; i < 3; i++) {
    const y = 420 + i * 22;
    c.curve(600, y, 640, y - 26, 680, y - 4, 2.5, [214, 196, 158], 0.95);
    c.disc(682, y - 4, 4, [200, 200, 205]);
  }
  c.line(590, 470, 700, 440, 7, [120, 88, 46], 0.95);
  c.line(610, 486, 720, 458, 7, [120, 88, 46], 0.95);
  // Deck-to-deck fighting: cutlasses up, a gunner at the rail, a hauler on the line.
  person(c, 560, 492, 1.05, { skin: [214, 164, 122], shirt: [178, 52, 48], pants: [38, 44, 58], hat: [30, 26, 24], hair: [58, 38, 22], pose: 'fight', facing: 1, lean: 10 });
  person(c, 660, 488, 1.0, { skin: [188, 140, 100], shirt: [52, 88, 120], pants: [44, 40, 34], hat: null, hair: [20, 14, 10], pose: 'fight', facing: -1, lean: -8 });
  person(c, 740, 484, 1.0, { skin: [222, 176, 132], shirt: [96, 52, 56], pants: [40, 38, 30], hat: [70, 60, 44], hair: [40, 28, 16], pose: 'fight', facing: -1, lean: -10 });
  person(c, 500, 494, 0.95, { skin: [196, 148, 108], shirt: [120, 96, 52], pants: [40, 38, 30], hat: null, hair: [30, 20, 12], pose: 'haul', facing: 1, lean: 12 });
  person(c, 830, 480, 0.95, { skin: [210, 160, 118], shirt: [60, 60, 70], pants: [36, 34, 30], hat: [24, 22, 20], hair: [20, 14, 10], pose: 'gun', facing: -1, lean: -6 });
  // Broadside cannon on its gun deck in the foreground, firing into the smoke bank.
  c.polyGrad(
    [[270, 566], [400, 566], [396, 580], [274, 580]],
    shade([96, 64, 34], 0.25),
    shade([96, 64, 34], -0.35),
  );
  cannon(c, 330, 560, 1.1, 1);
  // EIGHT big rolling smoke billows along the gun side — thick grey-white,
  // shadowed underneath, drifting east. Sea spray stays at the waterline only.
  cannonSmoke(c, 420, 520, 1.0, 31);
  cannonSmoke(c, 620, 500, 0.85, 47);
  c.textC(640, 300, 'PRIZE CREW OVER THE RAIL!', 1, PARCH);
  c.text(580, 318, '+140 GOLD', 2, [255, 214, 110]);
  // Spray is small, white, and hugs the waterline — never up in the smoke.
  const rng = mulberry32(83);
  for (let i = 0; i < 40; i++) {
    c.softDisc(240 + rng() * 560, 540 + rng() * 12, 2 + rng() * 3, [230, 240, 244], 0.5);
  }
  nameTag(c, 300, 300, 'STORM GALE - SLOOP');
  const hud = baseHud({
    gold: 652, storm: 'STORM IN 2:12', stormHot: false,
    ticker: 'BOARDING! PRIZE CREW OVER THE RAIL - +140 GOLD FROM THE RED EEL.',
    hull: 128, hullMax: 160, speed: '9.0 KTS', caption: 'GRAPPLES AWAY - PRIZE CREW OVER THE RAIL!',
    sunk: 1, crew: '13/14',
  });
  topHud(c, hud);
  objectives(c, 652);
  cargoPanel(c, 652);
  bottomBar(c, hud);
  return c;
}

// ---- Shot 3: the storm ----
export function shotStorm(): Canvas {
  const c = new Canvas(W, H);
  skyStorm(c, 900);
  // Giant shaded swells rolling in from the west, drawn as curved ridges
  // with lit crests and dark troughs.
  sea(c, 330, [10, 26, 48], [90, 140, 170], 300, 180, 37);
  for (let i = 0; i < 5; i++) {
    const yBase = 380 + i * 62;
    c.curve(150, yBase + 30, 430, yBase - 52, 720, yBase + 18, 30, shade([30, 60, 92], 0.12), 0.9);
    c.curve(150, yBase + 16, 430, yBase - 64, 720, yBase + 4, 7, [190, 210, 225], 0.4);
    c.curve(150, yBase + 44, 430, yBase - 30, 720, yBase + 32, 8, [10, 20, 38], 0.5);
  }
  // The Kestrel heeled hard, riding the crest, crew hauling lines.
  ship(c, 560, 480, 1.0, { hull: [122, 84, 44], sail: [214, 200, 170], flag: [212, 175, 105], heel: 0.12, facing: 1, guns: true });
  nameTag(c, 560, 220, 'KESTREL - SLOOP');
  person(c, 470, 452, 1.1, { skin: [214, 164, 122], shirt: [178, 52, 48], pants: [38, 44, 58], hat: [30, 26, 24], hair: [58, 38, 22], pose: 'haul', facing: 1, lean: 16 });
  person(c, 560, 456, 1.05, { skin: [196, 148, 108], shirt: [52, 88, 120], pants: [44, 40, 34], hat: null, hair: [20, 14, 10], pose: 'haul', facing: 1, lean: 14 });
  person(c, 650, 452, 1.0, { skin: [222, 176, 132], shirt: [120, 96, 52], pants: [40, 38, 30], hat: [70, 60, 44], hair: [40, 28, 16], pose: 'helm', facing: 1, lean: 10 });
  // Gorm's galleon half-lost in the murk to the east.
  ship(c, 880, 470, 0.8, { hull: [52, 34, 42], sail: [140, 48, 52], flag: [20, 16, 16], heel: -0.06, facing: -1, guns: true });
  nameTag(c, 880, 250, 'BLACK TIDE - GALLEON');
  // Rain: fine diagonal streaks across the whole frame.
  const rng = mulberry32(61);
  for (let i = 0; i < 260; i++) {
    const x = rng() * W;
    const y = rng() * H;
    c.line(x, y, x - 6, y + 16, 1, [190, 200, 220], 0.28);
  }
  const hud = baseHud({
    gold: 512, storm: 'STORM HERE!', stormHot: true,
    ticker: 'GORM THE TIDEBREAKER RISES - BRACE FOR THE SLAM!',
    hull: 104, hullMax: 160, speed: '12.0 KTS', caption: 'THE STORM BREAKS - GORM RISES OFF THE STARBOARD BOW!',
    sunk: 0, crew: '13/14',
  });
  topHud(c, hud);
  objectives(c, 512);
  cargoPanel(c, 512);
  bottomBar(c, hud);
  // Storm timer banner over the scene, unmissable, clear of the lightning.
  c.panel(400, 96, 360, 40, [232, 84, 64]);
  c.textC(580, 104, 'STORM SURGE IN 0:41', 2, [255, 220, 200]);
  c.textC(580, 122, 'REEF THE SAILS - ALL HANDS ON LINES', 1, PARCH);
  return c;
}

// ---- Shot 4: port / chart table with the four crew cards ----
export function shotPort(): Canvas {
  const c = new Canvas(W, H);
  c.vgrad(0, H, [24, 30, 44], [52, 44, 36]);
  // Warm lamplight over the chart table.
  c.softDisc(640, 240, 420, [255, 200, 120], 0.16);
  c.softDisc(200, 120, 160, [255, 210, 140], 0.14);
  // Header.
  c.text(24, 18, 'PORT: SALTQUAY', 3, GOLD);
  c.text(24, 52, 'THE RED EEL SAILS TWO DAYS SOUTH. FIT THE KESTREL FOR THE CHASE.', 1, PARCH);
  c.text(1050, 22, '512 GOLD', 3, GOLD);
  c.text(980, 56, 'DOCKED - MARKET OPEN - 6 PORTS IN THE SEA', 1, PARCH);
  // Left: refits list.
  c.panel(12, 84, 300, 500, GOLD);
  c.text(24, 92, 'REFITS', 2, GOLD);
  c.text(220, 92, '2 OF 12 FITTED', 1, PARCH);
  const refits: [string, string, string][] = [
    ['COPPER BOTTOM', '+10 PERCENT SPEED', 'FITTED'],
    ['LONG NINES', '+18 PERCENT REACH', 'FITTED'],
    ['FLINTLOCKS', '+20 PERCENT HIT CHANCE', '280 GOLD'],
    ['GUN TACKLES', 'RELOAD 15 PERCENT SOONER', '190 GOLD'],
    ['STORM CANVAS', '+25 PERCENT STORM SPEED', '260 GOLD'],
    ['OAK HULL', '+40 MAX HULL', '410 GOLD'],
    ['POWDER MAGAZINE', '+10 POWDER', '300 GOLD'],
    ["CROW'S NEST", 'SPOT SHIPS 30 PERCENT FARTHER', '150 GOLD'],
    ['BRASS COMPASS', 'WIND SHOWN TRUE', '120 GOLD'],
    ['TIDE CHARMS', 'TIDE SURGE COOLDOWN -20 PERCENT', '230 GOLD'],
  ];
  refits.forEach(([name, note, price], i) => {
    const y = 116 + i * 44;
    c.text(24, y, name, 1, PARCH);
    c.text(24, y + 13, note, 1, [170, 180, 190]);
    c.text(220, y, price, 1, price === 'FITTED' ? [150, 220, 160] : GOLD);
    c.line(24, y + 28, 300, y + 28, 1, [90, 80, 60], 0.5);
  });
  // Centre: the chart table with the plotted route to Treasure Isle.
  c.panel(324, 84, 620, 380, GOLD);
  c.text(340, 92, 'CHART TABLE - TREASURE ISLE', 2, GOLD);
  c.text(760, 92, 'ROUTE PLOTTED - 2 LEAGUES', 1, GOLD);
  c.rect(340, 120, 588, 320, [232, 214, 164], 0.98);
  // Parchment shading and coastlines.
  c.softDisc(420, 200, 120, [210, 188, 138], 0.5);
  c.softDisc(820, 380, 140, [210, 188, 138], 0.5);
  c.polyGrad(
    [[360, 150], [470, 140], [520, 210], [440, 260], [370, 230]],
    shade([196, 168, 110], 0.2),
    shade([196, 168, 110], -0.15),
  );
  c.polyGrad(
    [[780, 330], [900, 320], [920, 400], [830, 420], [770, 380]],
    shade([196, 168, 110], 0.2),
    shade([196, 168, 110], -0.15),
  );
  c.text(392, 190, 'SALTQUAY', 1, [60, 44, 24]);
  c.text(790, 395, 'TREASURE ISLE', 1, [60, 44, 24]);
  // Compass rose on the chart.
  c.ring(634, 300, 44, 2, [90, 70, 40], 0.9);
  c.poly([[634, 262], [640, 300], [634, 338], [628, 300]], [120, 40, 30], 0.95);
  c.poly([[596, 300], [634, 294], [672, 300], [634, 306]], [90, 70, 40], 0.9);
  c.textC(634, 246, 'N', 2, [60, 44, 24]);
  // The plotted route: dotted gold line, ship marker, X at the isle.
  let px = 470;
  let py = 210;
  for (let i = 1; i <= 22; i++) {
    const t = i / 22;
    const qx = 470 + t * 380;
    const qy = 210 + 90 * Math.sin(t * Math.PI) + t * 155;
    if (i % 2 === 0) c.disc(qx, qy, 3.5, [150, 90, 20], 0.95);
    px = qx;
    py = qy;
  }
  c.text(845, 352, 'X', 3, [178, 32, 28]);
  c.text(620, 138, 'WHIRLPOOL', 1, [60, 44, 24]);
  c.ring(640, 172, 16, 2, [70, 90, 110], 0.8);
  c.text(430, 400, 'SHATTER REEF', 1, [60, 44, 24]);
  c.text(690, 428, 'GORM PATROLS HERE', 1, [140, 30, 24]);
  // Centre-bottom: the Kestrel at anchor + her stats.
  c.panel(324, 476, 620, 108, GOLD);
  c.text(340, 484, 'YOUR SLOOP - KESTREL', 2, GOLD);
  c.text(700, 484, '2 OF 12 REFITS', 1, PARCH);
  ship(c, 560, 575, 0.38, { hull: [122, 84, 44], sail: [238, 226, 198], flag: [212, 175, 105], heel: 0, facing: 1, guns: false });
  c.text(700, 510, 'SAILS 10', 1, PARCH);
  c.bar(700, 524, 180, 9, 0.97, [86, 200, 110]);
  c.text(890, 524, '97', 1, PARCH);
  c.text(700, 540, 'GUNS 6', 1, PARCH);
  c.bar(700, 554, 180, 9, 0.6, [232, 150, 60]);
  c.text(890, 554, '6', 1, PARCH);
  c.text(700, 570, 'COSTS 2.6 KN', 1, PARCH);
  // Right: shipyard classes.
  c.panel(956, 84, 312, 380, GOLD);
  c.text(968, 92, 'SHIPYARD', 2, GOLD);
  c.text(1150, 92, '6 CLASSES', 1, PARCH);
  const classes: [string, string, string][] = [
    ['CUTTER', '12 KN - 4 GUNS - 14 T', 'SWAP'],
    ['SLOOP', '13.5 KN - 6 GUNS - 32 T', 'YOURS'],
    ['LUGGER', '14 KN - 4 GUNS - 24 T', 'BUY 480'],
    ['BRIG', '12 KN - 8 GUNS - 40 T', 'BUY 900'],
    ['XEBEC', '15 KN - 6 GUNS - 30 T', 'BUY 760'],
    ['GALLEON', '11 KN - 10 GUNS - 46 T', 'BUY 1400'],
  ];
  classes.forEach(([name, spec, tag], i) => {
    const y = 120 + i * 56;
    ship(c, 1000, y + 34, 0.16, { hull: [122, 84, 44], sail: [238, 226, 198], flag: [212, 175, 105], heel: 0, facing: 1, guns: false });
    c.text(1060, y, name, 1, PARCH);
    c.text(1060, y + 13, spec, 1, [170, 180, 190]);
    c.text(1060, y + 26, tag, 1, tag === 'YOURS' ? [150, 220, 160] : GOLD);
    if (i < 5) c.line(968, y + 44, 1256, y + 44, 1, [90, 80, 60], 0.5);
  });
  // The four crew cards — portraits, roles, names, one detail stat each.
  const cards: { role: string; name: string; stat: string; hat: [number, number, number] | null; hair: [number, number, number]; shirt: [number, number, number]; skin: [number, number, number] }[] = [
    { role: 'BOSUN', name: 'J. REEF', stat: 'VICTUALS 7 DAYS, EAGER', hat: [70, 60, 44], hair: [40, 28, 16], shirt: [52, 88, 120], skin: [196, 148, 108] },
    { role: 'GUNNER', name: 'F. VOSS', stat: 'RELOAD 1.9 S', hat: null, hair: [20, 14, 10], shirt: [96, 52, 56], skin: [222, 176, 132] },
    { role: 'NAVIGATOR', name: 'T. OAK', stat: 'TRIM 97 PERCENT', hat: [30, 26, 24], hair: [58, 38, 22], shirt: [120, 96, 52], skin: [214, 164, 122] },
    { role: 'CARPENTER', name: 'E. MARSH', stat: 'PUMPS 2 / MIN', hat: null, hair: [90, 70, 40], shirt: [70, 96, 70], skin: [188, 140, 100] },
  ];
  // Cards sit in a row under the chart + shipyard, four across.
  const cardY = 596;
  const cardW = 306;
  const cardH = 76;
  cards.forEach((card, i) => {
    const x = 12 + i * (cardW + 8);
    c.panel(x, cardY, cardW, cardH, GOLD);
    // Portrait: lit face, hair or hat, shoulders.
    const px2 = x + 34;
    const py2 = cardY + 34;
    c.litDisc(px2, py2, 20, card.skin, -0.5, -0.7, 0.55);
    if (card.hat) {
      c.polyGrad(
        [[px2 - 24, py2 - 8], [px2 + 24, py2 - 8], [px2 + 13, py2 - 20], [px2 - 13, py2 - 20]],
        shade(card.hat, 0.3),
        shade(card.hat, -0.3),
      );
      c.disc(px2, py2 - 20, 9, shade(card.hat, 0.15));
    } else {
      c.softDisc(px2, py2 - 10, 13, card.hair, 0.95);
      c.rect(px2 - 15, py2 - 13, 30, 6, [178, 52, 48], 0.95);
    }
    c.disc(px2 - 4, py2 - 2, 2, [20, 14, 10]);
    c.disc(px2 + 5, py2 - 2, 2, [20, 14, 10]);
    c.polyGrad(
      [[px2 - 20, py2 + 22], [px2 + 20, py2 + 22], [px2 + 14, py2 + 8], [px2 - 14, py2 + 8]],
      shade(card.shirt, 0.3),
      shade(card.shirt, -0.3),
    );
    c.text(x + 62, cardY + 10, card.role, 1, GOLD);
    c.text(x + 62, cardY + 26, card.name, 2, PARCH);
    c.text(x + 62, cardY + 48, card.stat, 1, [200, 205, 215]);
  });
  // Bottom tabs.
  const tabs = ['MARKET', 'CREW', 'SHIPYARD', 'REFITS', 'CHARTS', 'TAVERN'];
  tabs.forEach((t, i) => {
    const x = 12 + i * 148;
    c.panel(x, 684, 140, 28, GOLD);
    c.textC(x + 70, 692, t, 1, PARCH);
  });
  c.panel(920, 684, 348, 28, [212, 160, 60]);
  c.textC(1094, 692, 'SET SAIL [ENTER]', 2, [30, 22, 12], null);
  return c;
}

export const SHOTS = [
  { name: '01-cover.jpg', paint: shotCover },
  { name: '02-boarding.jpg', paint: shotBoarding },
  { name: '03-storm.jpg', paint: shotStorm },
  { name: '04-port.jpg', paint: shotPort },
];
