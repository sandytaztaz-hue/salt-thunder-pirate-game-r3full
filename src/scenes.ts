// INKWAKE scenes — fresh rebuild, Dec 1 fix round.
// Four dense parchment/navy screens, 1280x720 each. Layout and content match
// the current shots; shot 1 adds thick cannon smoke, all four render smooth
// via the 2x-supersampled canvas in render.ts.
import {
  Canvas, C, panel, navyPanel, hbar, dots, button, compass, miniMap,
  skySea, isles, whirlpool, ship, smokeBank, smokeHaze, smokePuff, vgrad,
} from "./render.ts";

const NAVY: [number, number, number] = C.navy;
const CREAM: [number, number, number] = C.cream;
const GOLD: [number, number, number] = C.gold;
const INK: [number, number, number] = C.ink;
const PARCH: [number, number, number] = C.parchment;

// Headline with dark outline, centred.
function headline(cv: Canvas, s: string, cx: number, y: number, sc: number, col: [number, number, number] = C.headline): void {
  cv.text(s, cx, y, sc, col, { align: "c", outline: C.navy });
}
// Small navy strip with centred cream text.
function strip(cv: Canvas, x: number, y: number, w: number, h: number, s: string, sc: number, col: [number, number, number] = CREAM): void {
  cv.fillRect(x, y, w, h, NAVY);
  cv.rect(x, y, w, h, C.goldDark, 1);
  cv.text(s, x + w / 2, y + h / 2 - cv.textH(sc) / 2 + 1, sc, col, { align: "c" });
}
// Dashed quadratic cannon arc.
function arc(cv: Canvas, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  const N = 44;
  let px = x0, py = y0;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    if (Math.floor(t * 16) % 2 === 0) cv.line(px, py, qx, qy, C.gold, 2.5);
    px = qx; py = qy;
  }
}

// ---------------- SHOT 1 — BROADSIDE! ----------------
function paintCover(): Canvas {
  const cv = new Canvas();
  cv.fillRect(0, 0, 1280, 720, NAVY);
  skySea(cv, 55, 300, 566, 1055, 128, 7);
  isles(cv, 300, [[890, 1], [1070, 0.8]]);

  // Top strip + commission line.
  panel(cv, 300, 8, 685, 30, C.parchment, C.ink, 2);
  cv.text("DAY 4 7 BELLS - ADMIRAL, RANK 3 OF 7 - 512 GOLD", 642, 14, 2, C.navyText, { align: "c" });
  strip(cv, 280, 42, 725, 24, "COMMISSION 7 OF 24: SINK GORM'S BLACK TIDE, 4 DAYS LEFT", 2, C.gold);
  headline(cv, "BROADSIDE!", 640, 72, 7);
  cv.text("ON THE UP-ROLL", 640, 126, 2.5, CREAM, { align: "c", shadow: NAVY });

  // Mini-map + compass + wind.
  miniMap(cv, 16, 8, 180, 132);
  navyPanel(cv, 16, 144, 180, 32, C.navy2, C.goldDark, 1);
  cv.text("TREASURE ISLE WATERS", 106, 148, 1.25, CREAM, { align: "c" });
  cv.text("SEA 3 OF 6, SQUARE F5", 106, 161, 1.25, CREAM, { align: "c" });
  compass(cv, 1155, 78, 48);
  navyPanel(cv, 1040, 132, 225, 42, C.navy2, C.goldDark, 1);
  cv.text("WIND ENE 14 KN", 1152, 136, 1.5, CREAM, { align: "c" });
  cv.text("BEAM REACH 5.5 KN", 1152, 148, 1.5, CREAM, { align: "c" });
  cv.text("GLASS 24 - STEADY", 1152, 160, 1.5, CREAM, { align: "c" });
  strip(cv, 705, 146, 305, 22, "SAIL HO! BLACK TIDE GALLEON, 1.4 MILES", 1.25);

  // Ships.
  ship(cv, { x: 165, y: 448, s: 0.55, hull: [138, 47, 32], sail: C.sailCream, sailShade: C.sailShade, flag: C.red, masts: 2, detail: true });
  ship(cv, { x: 490, y: 428, s: 1.0, hull: C.hullBrown, sail: C.sailCream, sailShade: C.sailShade, heel: 6, emblem: true, guns: true, person: true, flag: C.red, masts: 2 });
  ship(cv, { x: 1005, y: 422, s: 0.95, hull: [90, 26, 22], sail: C.sailRed, sailShade: [140, 40, 30], heel: -4, guns: true, flag: [30, 30, 34], masts: 2 });

  // ---- CANNON SMOKE (fix round): thick billows from the Kestrel's muzzles,
  // rolling along her side, drifting puffs between the ships, faint haze
  // by the Black Tide where her guns fired back. Kept clear of the sails,
  // the HIT text and the RANGE label.
  smokeBank(cv, 585, 436, 34, 1);          // main billow at the muzzles
  smokeBank(cv, 655, 438, 22, 1);          // rolling forward along the hull
  smokePuff(cv, 545, 420, 14, 1);          // muzzle puffs
  smokePuff(cv, 612, 422, 16, 1);
  smokeHaze(cv, 780, 402, 30, 0.55);       // drifting puffs between ships
  smokePuff(cv, 822, 386, 12, 0.8);
  smokePuff(cv, 758, 432, 10, 0.7);
  smokeHaze(cv, 855, 408, 30, 0.5);        // faint return-fire haze, Black Tide
  smokeHaze(cv, 898, 430, 22, 0.4);

  // Cannon arc, impact text, range + roll gauge.
  arc(cv, 655, 392, 760, 330, 865, 378);
  cv.text("HIT! -18 HULL", 805, 322, 4, C.headline, { align: "c", outline: NAVY });
  cv.fillRect(690, 448, 92, 22, C.red);
  cv.rect(690, 448, 92, 22, C.ink, 2);
  cv.text("RANGE 319 YD", 736, 452, 2, CREAM, { align: "c" });
  cv.circle(800, 459, 15, C.cream);
  cv.ring(800, 459, 15, C.ink, 2);
  cv.line(800, 459, 800 + 9, 459 - 7, C.red, 2);
  cv.line(800, 459, 800 - 4, 459 + 8, C.navyText, 2);
  cv.text("DOWN-ROLL, 5.5 S", 800, 478, 1.5, CREAM, { align: "c", shadow: NAVY });

  // Whirlpool + shattered reef.
  whirlpool(cv, 225, 522, 34);
  cv.text("WHIRLPOOL", 225, 546, 1.5, CREAM, { align: "c", shadow: NAVY });
  cv.poly([[400, 528], [418, 500], [436, 528]], [110, 112, 108], C.ink, 2);
  cv.poly([[428, 530], [448, 506], [468, 530]], [88, 90, 86], C.ink, 2);
  cv.poly([[458, 530], [472, 512], [488, 530]], [120, 122, 118], C.ink, 2);
  cv.text("SHATTERED REEF", 444, 546, 1.5, CREAM, { align: "c", shadow: NAVY });

  // Bottom strip.
  cv.fillRect(0, 566, 1280, 22, NAVY);
  cv.fillRect(0, 566, 1280, 2, C.goldDark);
  cv.fillRect(0, 586, 1280, 2, C.goldDark);
  cv.text("SLOOP, CLASS 2 OF 8 - 6 OF 16 REFITS - 3 OF 4 OFFICERS", 640, 570, 2, C.gold, { align: "c" });
  cv.text("1/4", 16, 570, 2, C.gold);

  // Bottom-left: CREW + CARGO.
  panel(cv, 12, 592, 288, 120);
  cv.text("CREW", 20, 598, 2.5, C.navyText);
  cv.text("30 OF 45 HANDS", 292, 602, 1.5, C.navyText, { align: "r" });
  cv.text("1 SAILS 10", 20, 620, 2, C.navyText);
  dots(cv, 150, 624, 10, 10);
  cv.text("TRIM 97 PERCENT", 20, 636, 1.5, C.navyText);
  cv.text("2 GUNS 14", 20, 652, 2, C.navyText);
  dots(cv, 150, 656, 10, 8);
  cv.text("RELOAD 8 S", 20, 668, 1.5, C.navyText);
  cv.text("3 REPAIR 6", 20, 682, 2, C.navyText);
  dots(cv, 150, 686, 10, 6);
  cv.text("PUMPS 3 TONS A MIN", 20, 698, 1.5, C.navyText);
  panel(cv, 308, 592, 292, 120);
  cv.text("CARGO", 316, 598, 2.5, C.navyText);
  cv.text("4 OF 12 GOODS", 592, 602, 1.5, C.navyText, { align: "r" });
  hbar(cv, 316, 622, 180, 12, 22 / 35, C.green);
  cv.text("22 OF 35 T", 504, 622, 1.5, C.navyText);
  cv.text("22 OF 35 TONS, 4 OF 12 GOODS", 316, 642, 1.5, C.navyText);
  cv.text("COSTS 2.6 KN", 316, 660, 1.5, C.navyText);
  cv.text("VICTUALS 7 DAYS, EAGER", 316, 678, 1.5, C.navyText);
  cv.text("SEA SALT - DARK RUM - POWDER", 316, 696, 1.5, C.navyText);

  // Bottom-right: shot + guns + status bars.
  navyPanel(cv, 608, 592, 660, 120, C.navy2, C.goldDark, 2);
  cv.text("CHAIN SHOT (6), 2 OF 4 SHOTS", 618, 598, 2, CREAM);
  cv.text("WARM", 1258, 598, 2, C.gold, { align: "r" });
  cv.text("PORT GUNS", 618, 620, 1.5, CREAM);
  hbar(cv, 752, 618, 360, 12, 1.0, C.red, C.navy);
  cv.text("7 READY", 1258, 620, 1.5, CREAM, { align: "r" });
  cv.text("STARBOARD GUNS", 618, 638, 1.5, CREAM);
  hbar(cv, 752, 636, 360, 12, 0.3, C.redDark, C.navy);
  cv.text("LOADING", 1258, 638, 1.5, CREAM, { align: "r" });
  cv.text("HULL", 618, 658, 1.5, CREAM);
  hbar(cv, 680, 656, 460, 10, 133 / 160, C.green, C.navy);
  cv.text("133/160", 1150, 658, 1.5, CREAM);
  cv.text("SAILS", 618, 674, 1.5, CREAM);
  hbar(cv, 680, 672, 460, 10, 1.0, C.green, C.navy);
  cv.text("100", 1150, 674, 1.5, CREAM);
  cv.text("CREW", 618, 690, 1.5, CREAM);
  hbar(cv, 680, 688, 460, 10, 13 / 14, C.gold, C.navy);
  cv.text("13/14", 1150, 690, 1.5, CREAM);
  cv.text("BATTLE SAIL, POWDER FOR 6 - STORM IN 2:41", 938, 700, 1.5, C.gold, { align: "c" });
  return cv;
}

// ---------------- SHOT 2 — PRIZE TAKEN! ----------------
function paintPrize(): Canvas {
  const cv = new Canvas();
  cv.fillRect(0, 0, 1280, 720, NAVY);
  skySea(cv, 0, 260, 585, 1055, 108, 11);
  isles(cv, 260, [[620, 0.9], [760, 0.7], [900, 0.8]]);

  headline(cv, "PRIZE TAKEN!", 640, 16, 6);
  cv.text("THE RED EEL STRUCK HER COLOURS", 640, 78, 2.5, CREAM, { align: "c", shadow: NAVY });

  // Ships side by side.
  ship(cv, { x: 480, y: 392, s: 0.95, hull: C.hullBrown, sail: C.sailCream, sailShade: C.sailShade, heel: 4, emblem: true, person: true, flag: C.red, masts: 2 });
  ship(cv, { x: 800, y: 402, s: 0.8, hull: [138, 47, 32], sail: C.sailCream, sailShade: C.sailShade, heel: -3, flag: [250, 250, 246], masts: 2 });

  // Left: plunder table.
  panel(cv, 16, 118, 284, 302);
  cv.text("THE PLUNDER", 28, 128, 2.5, C.navyText);
  const plunder: [string, string, string][] = [
    ["SEA SALT", "2T", "122"], ["DARK RUM", "3T", "159"], ["POWDER KEGS", "5T", "228"],
    ["SUNKEN RELICS", "1T", "419"], ["BLACK PEPPER", "2T", "169"], ["AMBER", "1T", "165"],
  ];
  let py = 162;
  for (const [name, tons, val] of plunder) {
    cv.fillRect(28, py + 2, 8, 8, C.goldDark);
    cv.text(name, 44, py, 2, C.navyText);
    cv.text(tons, 218, py, 2, C.navyText, { align: "c" });
    cv.text(val, 288, py, 2, C.navyText, { align: "r" });
    cv.line(28, py + 24, 288, py + 24, C.parchment3, 1);
    py += 30;
  }
  cv.text("WORTH 1,267", 28, 348, 4, C.red, { outline: C.navy });
  // Left below: commission done + factions.
  panel(cv, 16, 428, 284, 147);
  cv.text("COMMISSION DONE", 28, 438, 2, C.navyText);
  cv.text("+1200", 288, 438, 2.5, C.red, { align: "r" });
  cv.text("THE RED EEL", 28, 464, 2, C.navyText);
  const factions: [string, string, [number, number, number]][] = [
    ["THE ADMIRALTY", "NEUTRAL", C.navyText],
    ["THE SALT GUILD", "WARY", C.red],
    ["THE TIDE CLANS", "NEUTRAL", C.navyText],
    ["THE FREE PORTS", "FRIENDLY", C.greenDark],
  ];
  let fy = 488;
  for (const [name, st, col] of factions) {
    cv.text(name, 28, fy, 1.5, C.navyText);
    cv.text(st, 288, fy, 1.5, col, { align: "r" });
    fy += 20;
  }

  // Centre-bottom: three stat boxes.
  const stats: [string, string, string][] = [
    ["7", "BROADSIDES", ""], ["28", "HITS", ""], ["388", "LONGEST HIT YARDS", ""],
  ];
  const bx = [350, 545, 740];
  for (let i = 0; i < 3; i++) {
    panel(cv, bx[i], 445, 175, 78);
    cv.text(stats[i][0], bx[i] + 87, 452, 4, C.red, { align: "c", outline: C.navy });
    cv.text(stats[i][1], bx[i] + 87, 492, 1.5, C.navyText, { align: "c" });
  }
  strip(cv, 560, 540, 260, 24, "RED EEL, ADMIRAL'S PRIZE", 1.5);

  // Right: notoriety table.
  panel(cv, 930, 118, 335, 457);
  cv.text("NOTORIETY", 944, 128, 2.5, C.navyText);
  cv.text("RANK 3 OF 7", 1252, 130, 1.5, C.red, { align: "r" });
  const ranks: [string, string][] = [
    ["TERROR OF THE SALT SEAS", "2800"], ["DREAD OF THE ROADS", "1900"],
    ["INK CAPTAIN", "1200"], ["SEA WOLF", "640"], ["CORSAIR", "320"],
    ["RAIDER", "120"], ["DECKHAND", "0"],
  ];
  let ry = 162;
  for (const [name, val] of ranks) {
    if (name === "CORSAIR") {
      cv.fillRect(938, ry - 6, 319, 52, C.gold, 0.85);
      cv.text(name, 944, ry, 2, C.red);
      cv.text(val, 1252, ry, 3.5, C.red, { align: "r" });
    } else {
      cv.text(name, 944, ry + 8, 1.5, C.navyText);
      cv.text(val, 1252, ry, 3, C.navyText, { align: "r" });
    }
    cv.line(944, ry + 48, 1252, ry + 48, C.parchment3, 1);
    ry += 56;
  }
  cv.text("CORSAIR IS OUR RANK - 320 NOTORIETY", 1097, 548, 1.5, C.red, { align: "c" });

  // Voyage strip + buttons.
  cv.fillRect(0, 585, 1280, 28, NAVY);
  cv.fillRect(0, 585, 1280, 2, C.goldDark);
  cv.fillRect(0, 611, 1280, 2, C.goldDark);
  cv.text("VOYAGE: DAY 4, 1 PRIZE, 19 SQUARES INKED", 640, 591, 2, C.gold, { align: "c" });
  button(cv, 285, 630, 230, 64, "PLUNDER [ENTER]", 2);
  button(cv, 525, 630, 230, 64, "TAKE HER [T]", 2);
  button(cv, 765, 630, 230, 64, "SINK HER [K]", 2);
  return cv;
}

// ---------------- SHOT 3 — PORT: SALTQUAY ----------------
function paintPort(): Canvas {
  const cv = new Canvas();
  cv.fillRect(0, 0, 1280, 720, NAVY);
  cv.text("PORT: SALTQUAY", 16, 12, 5, C.headline, { outline: [6, 12, 24] });
  cv.text("GORM'S BLACK TIDE IS TWO DAYS SOUTH. FIT FOR THE CHASE.", 16, 66, 2, CREAM, { shadow: NAVY });
  cv.text("512 GOLD", 1264, 12, 5, C.gold, { align: "r", outline: [6, 12, 24] });

  // Left: refits list.
  panel(cv, 12, 88, 308, 542);
  cv.text("REFITS", 20, 96, 2.5, C.navyText);
  cv.text("2 OF 12 FITTED", 312, 100, 1.5, C.navyText, { align: "r" });
  const tabs = ["HULL", "RIG", "GUNS", "QUARTERS"];
  for (let i = 0; i < 4; i++) {
    const tx = 16 + i * 74;
    if (tabs[i] === "GUNS") {
      cv.fillRect(tx, 122, 74, 24, C.gold);
      cv.rect(tx, 122, 74, 24, C.ink, 2);
      cv.text(tabs[i], tx + 35, 127, 1.5, C.navyText, { align: "c" });
    } else {
      cv.fillRect(tx, 122, 74, 24, C.parchment2);
      cv.rect(tx, 122, 74, 24, C.ink, 1);
      cv.text(tabs[i], tx + 35, 127, 1.5, C.navyText, { align: "c" });
    }
  }
  const refits: [string, string, number, boolean][] = [
    ["COPPER BOTTOM", "+10 PERCENT SPEED", 249, true],
    ["LONG NINES", "+15 PERCENT REACH", 300, true],
    ["FLINTLOCKS", "+20 PERCENT HIT CHANCE", 230, false],
    ["GUN TACKLES", "RELOAD 15 PERCENT SOONER", 180, false],
    ["STORM CANVAS", "+25 PERCENT STORM SPEED", 260, false],
    ["OAK HULL", "+40 MAX HULL", 410, false],
    ["POWDER MAGAZINE", "+10 POWDER", 350, false],
    ["CROW'S NEST", "SPOT SHIPS 50 PERCENT FARTHER", 150, false],
    ["BRASS COMPASS", "WIND SIGHT TRUE", 120, false],
    ["TIDE CHARMS", "TIDE SURGE COOLDOWN -20 PERCENT", 230, false],
    ["CHAIN PLATES", "+15 PERCENT CHAIN DAMAGE", 200, false],
    ["SAILCLOTH", "+8 PERCENT SAIL SPEED", 170, false],
    ["SPARE SPARS", "REPAIR SAILS TWICE AS FAST", 140, false],
    ["WATER CASKS", "+5 DAYS VICTUALS", 90, false],
    ["SURGE SAILS", "+12 PERCENT TIDE SURGE", 250, false],
    ["STORM LANTERNS", "STORM DAMAGE HALVED", 310, false],
  ];
  let ry = 154;
  for (const [name, fx, price, fitted] of refits) {
    cv.text(name, 20, ry, 2, C.navyText);
    cv.text(fx, 20, ry + 15, 1, C.grey);
    cv.text(price + " GOLD", 312, ry, 1.5, C.red, { align: "r" });
    const bx = 262, by = ry + 12;
    if (fitted) {
      cv.fillRect(bx, by, 50, 14, C.red);
      cv.rect(bx, by, 50, 14, C.ink, 1);
      cv.text("REMOVE", bx + 25, by + 2, 1, CREAM, { align: "c" });
    } else {
      cv.fillRect(bx, by, 50, 14, C.parchment2);
      cv.rect(bx, by, 50, 14, C.ink, 1);
      cv.text("FIT", bx + 25, by + 2, 1, C.navyText, { align: "c" });
    }
    cv.line(20, ry + 28, 312, ry + 28, C.parchment3, 1);
    ry += 29;
  }
  cv.text("2 FITTED - COPPER BOTTOM, LONG NINES.", 20, 612, 1.25, C.navyText);

  // Centre: your sloop.
  panel(cv, 330, 88, 585, 542);
  cv.text("YOUR SLOOP - KESTREL", 340, 96, 2.5, C.navyText);
  cv.text("2 OF 12 REFITS", 905, 100, 1.5, C.navyText, { align: "r" });
  vgrad(cv, 340, 130, 565, 200, C.seaTop, C.seaBot, 24);
  cv.fillRect(340, 130, 565, 3, [214, 232, 238], 0.9);
  for (let xx = 360; xx < 900; xx += 68) cv.line(xx, 322, xx + 26, 322, C.wave, 2, 0.5);
  ship(cv, { x: 622, y: 325, s: 0.75, hull: C.hullBrown, sail: C.sailCream, sailShade: C.sailShade, heel: 3, emblem: true, person: true, flag: C.red, masts: 2 });
  cv.text("SLOOP, CLASS 2 OF 8", 340, 340, 2, C.navyText);
  cv.text("SWAP IN SHIPYARD", 905, 342, 1.5, C.red, { align: "r" });
  cv.text("SAILS 10", 340, 362, 2, C.navyText);
  dots(cv, 445, 366, 10, 10);
  cv.text("COSTS 3.1 KN", 640, 362, 1.5, C.navyText);
  cv.text("GUNS 6", 340, 384, 2, C.navyText);
  dots(cv, 445, 388, 10, 6);
  cv.text("TRIM 97 PERCENT", 640, 384, 1.5, C.navyText);
  cv.text("REPAIR 6", 340, 406, 2, C.navyText);
  dots(cv, 445, 410, 10, 6);
  cv.text("RELOAD 8 S", 640, 406, 1.5, C.navyText);
  cv.text("CARGO 28 OF 35 T", 340, 428, 2, C.navyText);
  hbar(cv, 545, 428, 85, 10, 28 / 35, C.green);
  cv.text("PUMPS 3 T A MIN", 640, 428, 1.5, C.navyText);
  cv.text("POWDER 24 - SHOT 60", 340, 450, 1.5, C.navyText);
  cv.text("VICTUALS 7 DAYS, EAGER", 640, 450, 1.5, C.navyText);
  // Officers.
  const officers: [string, string, string, [number, number, number], [number, number, number]][] = [
    ["BOSUN", "J. REEF", "VICTUALS 7 DAYS, EAGER", [46, 122, 66], C.navyText],
    ["GUNNER", "F. VOSS", "RELOAD 8 S", C.red, C.navyText],
    ["CARPENTER", "E. MARSH", "PUMPS 3 T A MIN", [110, 69, 38], C.navyText],
    ["NAVIGATOR", "T. OAK", "TRIM 97 PERCENT", [16, 35, 66], C.navyText],
  ];
  for (let i = 0; i < 4; i++) {
    const ox = 340 + i * 146;
    cv.fillRect(ox, 480, 138, 140, C.parchment2);
    cv.rect(ox, 480, 138, 140, C.ink, 2);
    cv.circle(ox + 69, 522, 26, C.cream);
    cv.ring(ox + 69, 522, 26, C.ink, 2);
    const [role, name, stat, coat] = officers[i];
    // Portrait: head + shoulders in a round frame.
    cv.poly([[ox + 55, 542], [ox + 83, 542], [ox + 78, 522], [ox + 60, 522]], coat as [number, number, number], C.ink, 1);
    cv.circle(ox + 69, 514, 9, [232, 190, 150]);
    cv.poly([[ox + 59, 508], [ox + 79, 508], [ox + 76, 500], [ox + 62, 500]], C.navyText, C.ink, 1);
    cv.text(role, ox + 69, 552, 1.5, C.navyText, { align: "c" });
    cv.text(name, ox + 69, 570, 2, C.navyText, { align: "c" });
    cv.text(stat, ox + 69, 592, 1, C.navyText, { align: "c" });
  }

  // Right: shipyard grid + refits grid.
  panel(cv, 925, 88, 343, 322);
  cv.text("SHIPYARD", 935, 96, 2.5, C.navyText);
  cv.text("8 CLASSES", 1258, 100, 1.5, C.navyText, { align: "r" });
  const classes: [string, string, boolean][] = [
    ["CUTTER", "BUY 220", false], ["SLOOP", "YOURS", true], ["LUGGER", "BUY 460", false], ["BRIG", "BUY 900", false],
    ["KETCH", "BUY 610", false], ["XEBEC", "BUY 720", false], ["FLUYT", "BUY 1100", false], ["GALLEON", "BUY 1400", false],
  ];
  for (let i = 0; i < 8; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const cx0 = 935 + col * 83, cy0 = 122 + row * 130;
    cv.fillRect(cx0, cy0, 78, 124, C.parchment2);
    cv.rect(cx0, cy0, 78, 124, C.ink, 1);
    const isGalleon = classes[i][0] === "GALLEON";
    ship(cv, {
      x: cx0 + 39, y: cy0 + 78, s: 0.16,
      hull: isGalleon ? [90, 26, 22] : C.hullBrown,
      sail: isGalleon ? C.sailRed : C.sailCream,
      sailShade: isGalleon ? [140, 40, 30] : C.sailShade,
      masts: isGalleon ? 3 : 2, detail: false, flag: C.red,
    });
    cv.text(classes[i][0], cx0 + 39, cy0 + 88, 1.5, C.navyText, { align: "c" });
    cv.text(classes[i][1], cx0 + 39, cy0 + 104, 1.5, classes[i][2] ? C.greenDark : C.red, { align: "c" });
  }
  panel(cv, 925, 420, 343, 210);
  cv.text("REFITS 6 OF 16", 935, 428, 2.5, C.navyText);
  const grid: [string, string[]][] = [
    ["HULL", ["CB", "OH", "PM", "SL"]],
    ["RIG", ["SC", "CH", "SS", "SP"]],
    ["GUNS", ["LN", "FL", "GT", "TC"]],
    ["QUARTERS", ["BC", "HD", "WC", "ST"]],
  ];
  for (let r = 0; r < 4; r++) {
    const gy = 460 + r * 40;
    cv.text(grid[r][0], 935, gy + 6, 1.5, C.navyText);
    for (let k = 0; k < 4; k++) {
      const gx = 1010 + k * 60;
      const fitted = (r === 0 && k === 0) || (r === 2 && k === 0);
      cv.fillRect(gx, gy, 52, 28, fitted ? C.gold : C.parchment2);
      cv.rect(gx, gy, 52, 28, C.ink, 1);
      cv.text(grid[r][1][k], gx + 26, gy + 7, 2, C.navyText, { align: "c" });
    }
  }

  // Bottom action bar.
  const tabs2: [string, number, boolean][] = [
    ["MARKET", 150, false], ["CREW", 150, false], ["SHIPYARD", 170, false],
    ["REFITS", 170, true], ["CHARTS", 150, false], ["TAVERN", 150, false],
  ];
  let tx = 12;
  for (const [label, w, hot] of tabs2) {
    button(cv, tx, 640, w, 66, label, 2.5, hot ? C.gold : C.parchment);
    tx += w + 10;
  }
  button(cv, 1012, 640, 256, 66, "SET SAIL [ENTER]", 2.5, C.gold);
  return cv;
}

// ---------------- SHOT 4 — THE CHART OF THE SALT SEAS ----------------
function paintChart(): Canvas {
  const cv = new Canvas();
  cv.fillRect(0, 0, 1280, 720, C.parchment);
  for (let x = 160; x < 1280; x += 160) cv.line(x, 0, x, 720, C.parchment3, 1, 0.35);
  cv.text("THE CHART OF THE SALT SEAS", 16, 12, 5, C.navyText, { outline: C.cream });

  // Chart panel.
  panel(cv, 16, 60, 834, 605, C.parchment, C.ink, 3);
  const cols = 8, rows = 7;
  const cw = 834 / cols, ch = 605 / rows;
  for (let i = 1; i < cols; i++) cv.line(16 + i * cw, 63, 16 + i * cw, 662, C.parchment3, 1, 0.8);
  for (let j = 1; j < rows; j++) cv.line(19, 60 + j * ch, 847, 60 + j * ch, C.parchment3, 1, 0.8);
  const inked: [number, number][] = [
    [2, 0], [3, 0], [2, 1], [5, 1], [1, 2], [4, 2], [5, 2],
    [2, 3], [3, 3], [4, 4], [1, 4], [5, 5], [3, 5], [2, 5], [4, 6],
  ];
  for (const [ci, rj] of inked) cv.fillRect(17 + ci * cw + 1, 61 + rj * ch + 1, cw - 2, ch - 2, [185, 179, 158], 0.9);
  // Landmasses.
  cv.poly([[30, 78], [180, 70], [232, 112], [200, 162], [120, 172], [40, 142]], [214, 196, 150], C.ink, 2);
  cv.poly([[640, 560], [790, 545], [830, 600], [780, 655], [660, 650], [625, 605]], [214, 196, 150], C.ink, 2);
  // The Stormwall tinted region.
  cv.fillRect(540, 272, 230, 92, [232, 170, 150], 0.75);
  // Dashed route: Tidegate -> Kelford -> Treasure Isle.
  cv.dashLine(240, 132, 450, 292, C.goldDark, 2.5, 8, 6);
  cv.dashLine(450, 292, 720, 598, C.goldDark, 2.5, 8, 6);
  // Ports.
  const ports: [string, number, number, number][] = [
    ["SALTQUAY", 120, 178, 1], ["TIDEGATE", 235, 150, 1], ["CASKTOWN", 430, 142, 1],
    ["BARRELHAVEN", 330, 202, 1], ["SALTSPIRE", 150, 257, 1], ["GULL'S REST", 560, 227, -1],
    ["LANTERN QUAY", 700, 152, -1], ["WRECKPORT", 760, 227, -1], ["KELFORD", 450, 292, 1],
    ["HOLLOW ANCHORAGE", 280, 347, 1], ["BRINEHAVEN", 560, 362, 1], ["CINDER QUAY", 740, 312, -1],
    ["TALLOW PORT", 130, 437, -1], ["DRIFTWOOD", 230, 442, 1], ["GULLROCK", 390, 442, 1],
    ["STORMHAVEN", 550, 472, 1], ["PARCHMENT BAY", 760, 452, -1], ["INKWELL PORT", 700, 547, -1],
  ];
  for (const [name, px, py, side] of ports) {
    cv.circle(px, py, 4, C.navyText);
    cv.ring(px, py, 4, C.ink, 1);
    if (side > 0) cv.text(name, px + 9, py - 6, 1.5, C.navyText);
    else cv.text(name, px - 9, py - 6, 1.5, C.navyText, { align: "r" });
  }
  // Treasure Isle + red X.
  cv.line(706, 584, 734, 612, C.red, 3);
  cv.line(734, 584, 706, 612, C.red, 3);
  cv.text("TREASURE ISLE", 720, 622, 1.5, C.red, { align: "c" });
  // Sea names.
  cv.text("THE SALT ROADS", 250, 105, 2, C.navyText);
  cv.line(250, 121, 250 + cv.textW("THE SALT ROADS", 2), 121, C.navyText, 1);
  cv.text("THE PALE REACH", 560, 108, 2, C.navyText);
  cv.line(560, 124, 560 + cv.textW("THE PALE REACH", 2), 124, C.navyText, 1);
  cv.text("WRECKWATER", 140, 300, 2, C.navyText);
  cv.line(140, 316, 140 + cv.textW("WRECKWATER", 2), 316, C.navyText, 1);
  cv.text("THE STORMWALL", 620, 300, 2, C.navyText);
  cv.line(620, 316, 620 + cv.textW("THE STORMWALL", 2), 316, C.navyText, 1);
  cv.text("GULLWATER", 240, 500, 2, C.navyText);
  cv.line(240, 516, 240 + cv.textW("GULLWATER", 2), 516, C.navyText, 1);
  cv.text("THE SHIVERING SEA", 580, 520, 2, C.navyText);
  cv.line(580, 536, 580 + cv.textW("THE SHIVERING SEA", 2), 536, C.navyText, 1);
  compass(cv, 655, 200, 34);
  ship(cv, { x: 480, y: 358, s: 0.28, hull: C.hullBrown, sail: C.sailCream, sailShade: C.sailShade, flag: C.red, masts: 2, detail: false });
  // Gorm label + note.
  cv.fillRect(450, 415, 280, 22, C.parchment);
  cv.rect(450, 415, 280, 22, C.red, 2);
  cv.text("GORM'S BLACK TIDE, BEARING 186", 590, 419, 1.5, C.red, { align: "c" });
  cv.text("HERE BE NO LONGER", 40, 636, 1.5, C.navyText);
  cv.line(40, 650, 40 + cv.textW("HERE BE NO LONGER", 1.5), 650, C.red, 1);

  // Right: seas table.
  panel(cv, 865, 60, 400, 385);
  cv.text("THE SALT SEAS", 877, 68, 2.5, C.navyText);
  const seas: [string, string, string, string][] = [
    ["THE SALT ROADS", "4 OF 6", "SELLS SALT, BUYS RUM", "GUN LAW"],
    ["WRECKWATER", "3 OF 6", "SELLS RUM, BUYS TIMBER", "FOG BANKS"],
    ["THE PALE REACH", "2 OF 6", "SELLS AMBER, BUYS CLOTH", "REEFS AND CHANNELS"],
    ["THE STORMWALL", "4 OF 6", "SELLS POWDER, BUYS IRON", "SQUALL LINES AND ASH"],
    ["GULLWATER", "3 OF 6", "SELLS FISH, BUYS SPICE", "TRADE WINDS"],
    ["THE SHIVERING SEA", "3 OF 6", "SELLS FURS, BUYS RUM", "DEAD CALMS"],
  ];
  let sy = 102;
  for (const [name, cnt, trade, cond] of seas) {
    cv.text(name, 877, sy, 2, C.navyText);
    cv.text(cnt, 1253, sy, 1.5, C.navyText, { align: "r" });
    cv.text(trade, 877, sy + 18, 1.5, C.navyText);
    cv.text(cond, 1253, sy + 34, 1.5, C.red, { align: "r" });
    cv.line(877, sy + 50, 1253, sy + 50, C.parchment3, 1);
    sy += 56;
  }
  // Counts grid.
  const counts: [string, string][] = [
    ["18", "PORTS"], ["12", "GOODS"], ["8", "SHIPS"],
    ["6", "SEAS"], ["24", "COMMISSIONS"], ["19", "OF 64 SQUARES INKED"],
  ];
  for (let i = 0; i < 6; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const gx = 865 + col * 133, gy = 455 + row * 105;
    panel(cv, gx, gy, 128, 100);
    cv.text(counts[i][0], gx + 64, gy + 8, 5, C.red, { align: "c", outline: C.navy });
    cv.text(counts[i][1], gx + 64, gy + 62, i === 5 ? 1 : 1.5, C.navyText, { align: "c" });
  }
  // Bottom strip.
  cv.fillRect(0, 672, 1280, 40, NAVY);
  cv.fillRect(0, 672, 1280, 2, C.goldDark);
  cv.text("18 PORTS, 12 GOODS, 8 SHIPS, 6 SEAS, 24 COMMISSIONS, 16 REFITS, 4 SHOT TYPES, 19 OF 64 INKED", 640, 684, 2, C.gold, { align: "c" });
  return cv;
}

// ---------------- SHOTS ----------------
export const SHOTS = [
  {
    name: "01-cover.jpg", title: "BROADSIDE!", caption: "ON THE UP-ROLL",
    state: { gold: 512, hull: 133, crew: 13, wind: "ENE 14 KN", storm: "2:41", ticker: "SAIL HO! BLACK TIDE GALLEON, 1.4 MILES", caption: "ON THE UP-ROLL", ships: ["KESTREL", "BLACK TIDE", "RED EEL"] },
    paint: paintCover,
  },
  {
    name: "02-boarding.jpg", title: "PRIZE TAKEN!", caption: "THE RED EEL STRUCK HER COLOURS",
    state: { gold: 512, hull: 133, crew: 13, wind: "ENE 14 KN", storm: "2:41", ticker: "RED EEL, ADMIRAL'S PRIZE", caption: "THE RED EEL STRUCK HER COLOURS", ships: ["KESTREL", "RED EEL"] },
    paint: paintPrize,
  },
  {
    name: "03-storm.jpg", title: "PORT: SALTQUAY", caption: "GORM'S BLACK TIDE IS TWO DAYS SOUTH. FIT FOR THE CHASE.",
    state: { gold: 512, hull: 133, crew: 13, wind: "ENE 14 KN", storm: "2:41", ticker: "PORT: SALTQUAY", caption: "GORM'S BLACK TIDE IS TWO DAYS SOUTH. FIT FOR THE CHASE.", ships: ["KESTREL"] },
    paint: paintPort,
  },
  {
    name: "04-port.jpg", title: "THE CHART OF THE SALT SEAS", caption: "19 OF 64 SQUARES INKED",
    state: { gold: 512, hull: 133, crew: 13, wind: "ENE 14 KN", storm: "2:41", ticker: "GORM'S BLACK TIDE, BEARING 186", caption: "19 OF 64 SQUARES INKED", ships: ["KESTREL"] },
    paint: paintChart,
  },
];
