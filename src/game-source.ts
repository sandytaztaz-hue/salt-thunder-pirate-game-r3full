// The playable game handed in under game/: plain static files, no network,
// keyboard + mouse. index.html is the page; main.js is the whole game —
// sail the Kestrel, fire broadsides, board prizes, beat the storm to
// Treasure Isle with 800 gold. Written fresh for this entry.
export const GAME_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Salt &amp; Thunder — Admiral Mara Voss and the Kestrel</title>
<style>
  html,body{margin:0;padding:0;background:#0a101c;height:100%}
  #wrap{max-width:1000px;margin:0 auto;padding:10px}
  canvas{display:block;width:100%;background:#12324e;border:2px solid #d4af69}
  h1{color:#e8c46a;font-family:Georgia,serif;margin:6px 0 2px;font-size:22px}
  p{color:#cfd6de;font-family:Georgia,serif;margin:2px 0 8px;font-size:14px}
</style>
</head>
<body>
<div id="wrap">
<h1>Salt &amp; Thunder — Admiral Mara Voss and the Kestrel</h1>
<p>Plunder 800 gold and reach Treasure Isle before the storm closes in. A/D helm, W/S sails, mouse aims the cannon arc, click or Space fires, B boards, Q tide surge, M chart, E trade at port.</p>
<canvas id="game" width="960" height="540"></canvas>
</div>
<script src="main.js"></script>
</body>
</html>
`;

export const GAME_MAIN_JS = `// Salt & Thunder: a complete offline pirate game. No libraries, no network.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 960, H = 540;

const state = {
  mode: 'title', // title | sail | board | port | won | lost
  gold: 512, hull: 133, hullMax: 160, powder: 24, shot: 60,
  storm: 161, // seconds
  x: 180, y: 300, angle: 0, speed: 0, sails: 1,
  crew: 13, sunk: 0, prizes: 0, day: 4, bells: 7,
  surge: 0, surgeCd: 0, msg: 'Full canvas raised — red sails sighted off Treasure Isle!',
  chart: false, crewPanel: false, boardT: 0, flash: 0,
};
const isle = { x: 860, y: 110, r: 42 };
const port = { x: 90, y: 430, r: 40 };
const enemies = [
  { name: 'RED EEL', x: 640, y: 220, hull: 60, speed: 1.1, angle: 2.6, alive: true, guns: 3, reload: 0 },
  { name: 'BLACK TIDE', x: 780, y: 380, hull: 120, speed: 0.9, angle: -2.2, alive: true, guns: 6, reload: 0 },
];
const balls = [];
const pickups = [];
const keys = {};
let mouse = { x: 480, y: 200, down: false };

addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') e.preventDefault();
  if (state.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) startSail();
  else if ((state.mode === 'won' || state.mode === 'lost') && e.key === 'Enter') reset();
  else if (state.mode === 'sail') {
    if (e.key.toLowerCase() === 'm') state.chart = !state.chart;
    if (e.key === 'Tab') { e.preventDefault(); state.crewPanel = !state.crewPanel; }
    if (e.key.toLowerCase() === 'q') tideSurge();
    if (e.key.toLowerCase() === 'b') tryBoard();
    if (e.key.toLowerCase() === 'e') tryDock();
    if (e.key === ' ') fire();
  } else if (state.mode === 'port' && e.key === 'Enter') { state.mode = 'sail'; state.msg = 'Set sail! The Red Eel sails two days south.'; }
  else if (state.mode === 'board' && e.key === 'Enter') { state.mode = 'sail'; }
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('mousemove', (e) => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (W / r.width);
  mouse.y = (e.clientY - r.top) * (H / r.height);
});
cv.addEventListener('mousedown', (e) => { mouse.down = true; if (state.mode === 'sail') fire(); });
addEventListener('mouseup', () => { mouse.down = false; });

function startSail() { state.mode = 'sail'; state.msg = 'Full canvas raised — red sails sighted!'; }
function reset() {
  Object.assign(state, { mode: 'title', gold: 512, hull: 133, powder: 24, shot: 60, storm: 161, x: 180, y: 300, angle: 0, speed: 0, sails: 1, crew: 13, sunk: 0, prizes: 0, day: 4, bells: 7, surge: 0, surgeCd: 0, msg: 'Full canvas raised — red sails sighted off Treasure Isle!', chart: false, crewPanel: false, boardT: 0, flash: 0 });
  enemies[0].hull = 60; enemies[0].alive = true; enemies[0].x = 640; enemies[0].y = 220;
  enemies[1].hull = 120; enemies[1].alive = true; enemies[1].x = 780; enemies[1].y = 380;
  balls.length = 0; pickups.length = 0;
}
function tideSurge() {
  if (state.surgeCd > 0 || state.mode !== 'sail') return;
  state.surge = 1.6; state.surgeCd = 20; state.msg = 'TIDE SURGE! Mara calls the current — full speed ahead!';
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function fire() {
  if (state.powder <= 0 || state.shot <= 0) { state.msg = 'No powder! Trade at Saltquay (E) to restock.'; return; }
  state.powder--; state.shot--;
  const a = Math.atan2(mouse.y - state.y, mouse.x - state.x);
  balls.push({ x: state.x, y: state.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, foe: false, life: 70 });
  state.flash = 6;
}
function tryBoard() {
  const e = enemies.find((en) => en.alive && dist(state, en) < 70);
  if (!e) { state.msg = 'No ship in grapple range — close to under 70 yards first.'; return; }
  state.mode = 'board'; state.boardT = 0;
  state.msg = 'BOARDING! Prize crew over the rail!';
}
function tryDock() {
  if (dist(state, port) < 80) { state.mode = 'port'; state.msg = 'Docked at Saltquay — market open.'; }
  else state.msg = 'No port in reach — sail to Saltquay, south-west.';
}
function trade(good, price) {
  if (state.gold < price) { state.msg = 'Not enough gold for ' + good + '.'; return; }
  state.gold -= price;
  if (good === 'POWDER') { state.powder += 12; state.msg = 'Bought 12 powder.'; }
  if (good === 'REPAIR') { state.hull = Math.min(state.hullMax, state.hull + 30); state.msg = 'Carpenters knit the hull: +30.'; }
  if (good === 'RUM') { state.crew = Math.min(14, state.crew + 1); state.msg = 'Rum rallies a hand: crew ' + state.crew + '/14.'; }
}

function update(dt) {
  if (state.mode !== 'sail') return;
  state.storm -= dt;
  if (state.surgeCd > 0) state.surgeCd -= dt;
  if (state.flash > 0) state.flash--;
  if (state.storm <= 0) { state.mode = 'lost'; state.msg = 'The storm closed in — the Kestrel founders.'; return; }
  if (keys['a']) state.angle -= 0.045;
  if (keys['d']) state.angle += 0.045;
  if (keys['w']) state.sails = Math.min(2, state.sails + dt * 0.5);
  if (keys['s']) state.sails = Math.max(0, state.sails - dt * 0.5);
  let target = 1.6 * state.sails * (0.7 + 0.3 * Math.sin(state.angle));
  if (state.surge > 0) { target += 2.2; state.surge -= dt; }
  state.speed += (target - state.speed) * 0.05;
  state.x += Math.cos(state.angle) * state.speed;
  state.y += Math.sin(state.angle) * state.speed * 0.8;
  state.x = Math.max(20, Math.min(W - 20, state.x));
  state.y = Math.max(70, Math.min(H - 30, state.y));
  // Enemies hunt the Kestrel and fire.
  for (const e of enemies) {
    if (!e.alive) continue;
    const a = Math.atan2(state.y - e.y, state.x - e.x);
    e.angle += Math.sin(a - e.angle) * 0.02;
    e.x += Math.cos(e.angle) * e.speed;
    e.y += Math.sin(e.angle) * e.speed * 0.8;
    e.reload -= dt;
    if (dist(state, e) < 260 && e.reload <= 0) {
      e.reload = 3;
      balls.push({ x: e.x, y: e.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, foe: true, life: 80 });
    }
    if (dist(state, e) < 46) { state.hull -= 6 * dt; state.msg = 'Hull grinding! Break off or board [B]!'; }
  }
  // Cannon balls.
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    b.x += b.vx; b.y += b.vy; b.life -= dt;
    let dead = b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > H;
    if (!b.foe) {
      for (const e of enemies) {
        if (e.alive && Math.hypot(b.x - e.x, b.y - e.y) < 26) {
          e.hull -= 18; dead = true;
          state.msg = 'HIT! -18 hull on the ' + e.name + '!';
          if (e.hull <= 0) {
            e.alive = false; state.sunk++; state.prizes++;
            const loot = e.name === 'BLACK TIDE' ? 220 : 140;
            state.gold += loot; state.msg = e.name + ' strikes her colours! +' + loot + ' gold salvaged.';
            pickups.push({ x: e.x, y: e.y, kind: 'gold', t: 0 });
          }
          break;
        }
      }
    } else if (Math.hypot(b.x - state.x, b.y - state.y) < 24) {
      state.hull -= 9; dead = true; state.msg = 'Hit! -9 hull — return fire!';
    }
    if (dead) balls.splice(i, 1);
  }
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    if (dist(state, p) < 34) { state.gold += 20; state.msg = 'Salvage +20 gold!'; pickups.splice(i, 1); }
    else if (p.t > 12) pickups.splice(i, 1);
  }
  if (state.hull <= 0) { state.mode = 'lost'; state.msg = 'The Kestrel is holed below the waterline.'; return; }
  if (dist(state, isle) < isle.r + 14) {
    if (state.gold >= 800) { state.mode = 'won'; state.msg = 'TREASURE ISLE! 800 gold aboard — Admiral Mara Voss wins the sea!'; }
    else state.msg = 'Treasure Isle! You need ' + (800 - state.gold) + ' more gold — sink Gorm or take prizes.';
  }
}

function drawShip(x, y, angle, scale, hullCol, sailCol, name) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = hullCol;
  ctx.beginPath();
  ctx.moveTo(-42, -6); ctx.lineTo(30, -8); ctx.lineTo(48, 2); ctx.lineTo(38, 10); ctx.lineTo(-38, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-40, -6, 78, 2);
  ctx.fillStyle = sailCol;
  ctx.beginPath();
  ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-10, -52, 4, -50); ctx.lineTo(8, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -8); ctx.quadraticCurveTo(14, -40, 26, -38); ctx.lineTo(28, -8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(4, -52); ctx.moveTo(10, -8); ctx.lineTo(26, -40); ctx.stroke();
  ctx.fillStyle = '#d4af69';
  ctx.fillRect(-4, -58, 2, 52);
  ctx.restore();
  if (name) {
    ctx.fillStyle = 'rgba(8,12,20,0.85)';
    const w = ctx.measureText(name).width + 12;
    ctx.fillRect(x - w / 2, y - 78, w, 16);
    ctx.fillStyle = '#e8c46a';
    ctx.font = '11px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(name, x, y - 66);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  // Sea.
  const seaGrad = ctx.createLinearGradient(0, 60, 0, H);
  seaGrad.addColorStop(0, '#1a4a6e'); seaGrad.addColorStop(1, '#0a2238');
  ctx.fillStyle = seaGrad; ctx.fillRect(0, 60, W, H - 60);
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 60);
  sky.addColorStop(0, '#3a4878'); sky.addColorStop(1, '#e89648');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 60);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(760, 34, 16, 0, 7); ctx.fill();
  // Waves.
  ctx.strokeStyle = 'rgba(140,190,215,0.35)'; ctx.lineWidth = 2;
  for (let r = 0; r < 6; r++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      const y = 120 + r * 66 + Math.sin(x * 0.02 + r * 2 + Date.now() / 1400) * 6;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Treasure Isle and Saltquay.
  ctx.fillStyle = '#c8ab72';
  ctx.beginPath(); ctx.arc(isle.x, isle.y, isle.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a5a2e';
  ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('X', isle.x, isle.y + 8);
  ctx.fillStyle = '#e8c46a'; ctx.font = '11px Georgia';
  ctx.fillText('TREASURE ISLE', isle.x, isle.y - isle.r - 6);
  ctx.fillStyle = '#8a9a7a';
  ctx.beginPath(); ctx.arc(port.x, port.y, port.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8c46a'; ctx.fillText('SALTQUAY', port.x, port.y - port.r - 6);
  // Cannon arc from the Kestrel to the mouse.
  if (state.mode === 'sail') {
    ctx.strokeStyle = '#ffd878'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(state.x, state.y);
    ctx.quadraticCurveTo((state.x + mouse.x) / 2, Math.min(state.y, mouse.y) - 40, mouse.x, mouse.y);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd878';
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 10, 0, 7); ctx.stroke();
  }
  for (const e of enemies) if (e.alive) drawShip(e.x, e.y, e.angle, 1, '#5a3232', '#c05a52', e.name + '  ' + Math.max(0, e.hull));
  for (const p of pickups) {
    ctx.fillStyle = '#ffd878';
    ctx.beginPath(); ctx.arc(p.x, p.y, 8 + Math.sin(p.t * 4) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a5a2e'; ctx.font = 'bold 10px Georgia'; ctx.fillText('+20', p.x, p.y - 12);
  }
  drawShip(state.x, state.y, state.angle, 1.1, '#7a542c', '#eee2c6', 'KESTREL');
  for (const b of balls) {
    ctx.fillStyle = b.foe ? '#ff9a5a' : '#ffe9b0';
    ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 7); ctx.fill();
  }
  if (state.flash > 0) {
    ctx.fillStyle = 'rgba(255,200,90,' + state.flash / 12 + ')';
    ctx.beginPath(); ctx.arc(state.x + Math.cos(state.angle) * 30, state.y + Math.sin(state.angle) * 30, 26, 0, 7); ctx.fill();
  }
  drawHud();
  if (state.mode === 'title') drawTitle();
  if (state.mode === 'board') drawBoard();
  if (state.mode === 'port') drawPort();
  if (state.mode === 'won' || state.mode === 'lost') drawEnd();
  if (state.chart) drawChart();
  if (state.crewPanel) drawCrew();
}

function bar(x, y, w, h, frac, col) {
  ctx.fillStyle = '#28344a'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
function drawHud() {
  ctx.fillStyle = 'rgba(8,12,20,0.88)'; ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('THE KESTREL', 12, 20);
  ctx.fillStyle = '#cfd6de'; ctx.font = '12px Georgia';
  ctx.fillText('ADM. MARA VOSS - SLOOP', 12, 38);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 15px Georgia';
  ctx.fillText('GOLD ' + state.gold + ' / 800', 250, 20);
  ctx.fillStyle = '#cfd6de'; ctx.font = '12px Georgia';
  ctx.fillText('HULL', 250, 38);
  bar(290, 28, 110, 10, state.hull / state.hullMax, '#56c86e');
  ctx.fillText(state.hull + '/' + state.hullMax, 406, 38);
  const mm = Math.floor(Math.max(0, state.storm) / 60), ss = Math.floor(Math.max(0, state.storm) % 60);
  ctx.fillStyle = state.storm < 30 ? '#ff6a4a' : '#e8c46a'; ctx.font = 'bold 15px Georgia';
  ctx.fillText('STORM IN ' + mm + ':' + String(ss).padStart(2, '0'), 520, 20);
  ctx.fillStyle = '#cfd6de'; ctx.font = '12px Georgia';
  ctx.fillText('SUNK ' + state.sunk + '   CREW ' + state.crew + '/14   POWDER ' + state.powder, 520, 38);
  ctx.fillStyle = '#ffe9b0'; ctx.font = '12px Georgia';
  ctx.fillText(state.msg, 12, 52);
  ctx.fillStyle = 'rgba(8,12,20,0.88)'; ctx.fillRect(0, H - 26, W, 26);
  ctx.fillStyle = '#cfd6de'; ctx.font = '12px Georgia';
  ctx.fillText('A/D helm  W/S sails  Mouse: cannon arc  Click/Space: fire  B: board  Q: tide surge  M: chart  E: trade at port', 12, H - 8);
  // Objectives.
  ctx.fillStyle = 'rgba(8,12,20,0.8)'; ctx.fillRect(12, 70, 190, 92);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 12px Georgia';
  ctx.fillText("CAPTAIN'S ORDERS", 20, 86);
  ctx.fillStyle = '#cfd6de'; ctx.font = '12px Georgia';
  ctx.fillText('O  SINK GORM  0/1', 20, 106);
  ctx.fillText('O  LOOT 800 GOLD  ' + state.gold + '/800', 20, 124);
  ctx.fillText('O  REACH THE ISLE', 20, 142);
}
function drawTitle() {
  ctx.fillStyle = 'rgba(6,10,18,0.82)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 40px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('SALT & THUNDER', W / 2, 180);
  ctx.fillStyle = '#ffe9b0'; ctx.font = '18px Georgia';
  ctx.fillText('Admiral Mara Voss and the Kestrel', W / 2, 214);
  ctx.fillStyle = '#cfd6de'; ctx.font = '15px Georgia';
  ctx.fillText('Plunder 800 gold and reach Treasure Isle before the storm closes in.', W / 2, 260);
  ctx.fillText('Gorm the Tidebreaker hunts you. Board his prizes. Mind the reef.', W / 2, 286);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 18px Georgia';
  ctx.fillText('PRESS ENTER TO SET SAIL', W / 2, 350);
}
function drawBoard() {
  ctx.fillStyle = 'rgba(6,10,18,0.8)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('BOARDING ACTION!', W / 2, 200);
  ctx.fillStyle = '#ffe9b0'; ctx.font = '16px Georgia';
  ctx.fillText('Cutlasses out — the prize crew fights deck to deck.', W / 2, 240);
  ctx.fillText('Your crew takes the prize: +140 gold, and Gorm loses a ship.', W / 2, 268);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 16px Georgia';
  ctx.fillText('PRESS ENTER TO RETURN TO THE HELM', W / 2, 330);
  state.boardT++;
  if (state.boardT === 1) { state.gold += 140; }
}
function drawPort() {
  ctx.fillStyle = 'rgba(6,10,18,0.86)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 28px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('PORT: SALTQUAY', W / 2, 150);
  ctx.fillStyle = '#cfd6de'; ctx.font = '15px Georgia';
  ctx.fillText('Market open — press 1 powder (40g), 2 repair (60g), 3 rum (25g).', W / 2, 190);
  ctx.fillText('Gold: ' + state.gold + '   Hull: ' + state.hull + '/' + state.hullMax + '   Powder: ' + state.powder + '   Crew: ' + state.crew + '/14', W / 2, 220);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 16px Georgia';
  ctx.fillText('PRESS ENTER TO SET SAIL', W / 2, 300);
}
function drawEnd() {
  ctx.fillStyle = 'rgba(6,10,18,0.85)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = state.mode === 'won' ? '#e8c46a' : '#ff6a4a';
  ctx.font = 'bold 34px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(state.mode === 'won' ? 'TREASURE ISLE — YOU WIN!' : 'THE SEA TAKES THE KESTREL', W / 2, 220);
  ctx.fillStyle = '#cfd6de'; ctx.font = '16px Georgia';
  ctx.fillText(state.msg, W / 2, 260);
  ctx.fillText('Gold ' + state.gold + '   Prizes sunk ' + state.sunk + '   Voyage day ' + state.day, W / 2, 290);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 16px Georgia';
  ctx.fillText('PRESS ENTER TO SAIL AGAIN', W / 2, 340);
}
function drawChart() {
  ctx.fillStyle = 'rgba(20,16,8,0.92)'; ctx.fillRect(180, 80, 600, 380);
  ctx.strokeStyle = '#d4af69'; ctx.lineWidth = 2; ctx.strokeRect(180, 80, 600, 380);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 18px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('CHART — TREASURE ISLE', 480, 112);
  ctx.fillStyle = '#232a1a';
  ctx.beginPath(); ctx.arc(280, 380, 40, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(680, 160, 46, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d4af69'; ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(280, 380); ctx.quadraticCurveTo(480, 300, 680, 160); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e8c46a'; ctx.font = '13px Georgia';
  ctx.fillText('SALTQUAY', 280, 440);
  ctx.fillText('TREASURE ISLE  X', 680, 130);
  ctx.fillText('GORM PATROLS THE MIDDLE WATER', 480, 300);
  ctx.fillText('Click anywhere to close — M toggles', 480, 430);
}
function drawCrew() {
  ctx.fillStyle = 'rgba(8,12,20,0.92)'; ctx.fillRect(620, 70, 328, 240);
  ctx.strokeStyle = '#d4af69'; ctx.strokeRect(620, 70, 328, 240);
  ctx.fillStyle = '#e8c46a'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('CREW — 4 OFFICERS', 636, 94);
  const crew = [
    ['BOSUN', 'J. REEF', 'VICTUALS 7 DAYS, EAGER'],
    ['GUNNER', 'F. VOSS', 'RELOAD 1.9 S'],
    ['NAVIGATOR', 'T. OAK', 'TRIM 97 PERCENT'],
    ['CARPENTER', 'E. MARSH', 'PUMPS 2 / MIN'],
  ];
  ctx.font = '13px Georgia';
  crew.forEach((c, i) => {
    const y = 124 + i * 44;
    ctx.fillStyle = '#e8c46a'; ctx.fillText(c[0], 636, y);
    ctx.fillStyle = '#cfd6de'; ctx.fillText(c[1] + ' — ' + c[2], 636, y + 18);
  });
}
addEventListener('keydown', (e) => {
  if (state.mode === 'port') {
    if (e.key === '1') trade('POWDER', 40);
    if (e.key === '2') trade('REPAIR', 60);
    if (e.key === '3') trade('RUM', 25);
  }
  if (state.chart && e.key.toLowerCase() === 'm') state.chart = false;
});
let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`;
