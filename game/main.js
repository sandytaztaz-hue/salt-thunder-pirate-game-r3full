// SALT & THUNDER — a complete offline pirate game. No libraries, no network.
// Steer the sloop Kestrel, fight the Black Tide galleon, plunder 800 gold
// and reach Treasure Isle before the storm closes in.
// Deterministic: all randomness comes from a fixed seed (mulberry32).
(function () {
  "use strict";

  // ---- seeded rng ---------------------------------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(20261201);

  const cv = document.getElementById("game");
  const ctx = cv.getContext("2d");
  const W = 960, H = 600;

  // ---- constants ------------------------------------------------------------
  const WIND = -Math.PI * 0.25; // wind FROM the north-east, blowing to the south-west
  const WIND_KN = 14;
  const ISLE = { x: 820, y: 110, r: 46 };
  const STORM_TOTAL = 161; // 2:41 on the clock
  const WIN_GOLD = 800;

  // ---- state ------------------------------------------------------------------
  const player = {
    x: 180, y: 420, angle: -0.4, sails: 2, speed: 0,
    hull: 160, hullMax: 160, crew: 14, crewMax: 14,
    gold: 512, powder: 24, reload: 0, surge: 0, surgeCd: 0,
  };
  const enemy = {
    x: 700, y: 300, angle: Math.PI * 0.85, speed: 0,
    hull: 120, hullMax: 120, reload: 3, alive: true, crippled: false,
  };
  let balls = [];        // {x,y,vx,vy,from,life}
  let smokes = [];       // {x,y,r,life}
  let storm = STORM_TOTAL;
  let isleTaken = false;
  let paused = false;
  let showChart = false;
  let over = null;       // "WIN" | "LOSE" | null
  let overMsg = "";
  let msg = "";
  let msgT = 0;
  let shake = 0;
  let time = 0;

  // fixed wave crests, drawn from the seed
  const waves = [];
  for (let i = 0; i < 26; i++) {
    waves.push({ x: rng() * W, y: 60 + rng() * (H - 80), len: 20 + rng() * 40, ph: rng() * 6.28 });
  }

  // ---- input ------------------------------------------------------------------
  const keys = {};
  const mouse = { x: W / 2, y: 200, down: false };
  window.addEventListener("keydown", function (e) {
    keys[e.key.toLowerCase()] = true;
    if (e.key === " ") { e.preventDefault(); tryFire(); }
    if (e.key.toLowerCase() === "q") trySurge();
    if (e.key.toLowerCase() === "b") tryBoard();
    if (e.key.toLowerCase() === "m") showChart = !showChart;
    if (e.key.toLowerCase() === "p") paused = !paused;
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });
  cv.addEventListener("mousemove", function (e) {
    const r = cv.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (W / r.width);
    mouse.y = (e.clientY - r.top) * (H / r.height);
  });
  cv.addEventListener("mousedown", function () { tryFire(); });

  function say(t) { msg = t; msgT = 4; }

  // ---- actions ------------------------------------------------------------------
  function tryFire() {
    if (over || paused) return;
    if (player.reload > 0) { say("GUNS LOADING - " + player.reload.toFixed(1) + " S"); return; }
    if (player.powder <= 0) { say("NO POWDER LEFT!"); return; }
    player.reload = 8;
    player.powder -= 1;
    const a = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    for (let i = -1; i <= 1; i++) {
      balls.push({
        x: player.x + Math.cos(a) * 26, y: player.y + Math.sin(a) * 26,
        vx: Math.cos(a + i * 0.05) * 260, vy: Math.sin(a + i * 0.05) * 260,
        from: "player", life: 2.2,
      });
    }
    puff(player.x + Math.cos(a) * 30, player.y + Math.sin(a) * 30);
    shake = 4;
  }

  function trySurge() {
    if (over || paused) return;
    if (player.surgeCd > 0) { say("TIDE SURGE COOLING - " + Math.ceil(player.surgeCd) + " S"); return; }
    player.surge = 2.5;
    player.surgeCd = 20;
    say("TIDE SURGE! FULL SPEED!");
  }

  function tryBoard() {
    if (over || paused) return;
    if (!enemy.alive || !enemy.crippled) { say("NO CRIPPLED FOE ALONGSIDE"); return; }
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (d > 90) { say("TOO FAR TO BOARD - CLOSE ALONGSIDE"); return; }
    player.gold += 140;
    enemy.alive = false;
    say("PRIZE TAKEN! +140 GOLD FROM THE RED EEL'S CONSORT");
  }

  function puff(x, y) {
    for (let i = 0; i < 6; i++) {
      smokes.push({ x: x + (rng() - 0.5) * 30, y: y + (rng() - 0.5) * 18, r: 6 + rng() * 8, life: 0.9 });
    }
  }

  // ---- update -------------------------------------------------------------------
  function windFactor(heading) {
    // beam reach (wind abeam) is fastest; dead downwind and in-irons are slow
    const rel = Math.abs(Math.cos(heading - WIND));
    return 0.45 + 0.55 * rel;
  }

  function update(dt) {
    if (paused || over) return;
    time += dt;
    storm -= dt;
    if (msgT > 0) msgT -= dt;
    if (shake > 0) shake -= dt * 8;

    // helm + sails
    const turn = 1.1 * (0.5 + player.speed / 120);
    if (keys["a"]) player.angle -= turn * dt;
    if (keys["d"]) player.angle += turn * dt;
    if (keys["w"]) player.sails = Math.min(3, player.sails + dt * 0.5);
    if (keys["s"]) player.sails = Math.max(0, player.sails - dt * 0.5);
    if (player.surge > 0) player.surge -= dt;
    if (player.surgeCd > 0) player.surgeCd -= dt;
    if (player.reload > 0) player.reload -= dt;

    const target = player.sails * 26 * windFactor(player.angle) * (player.surge > 0 ? 1.9 : 1);
    player.speed += (target - player.speed) * Math.min(1, dt * 0.8);
    player.x += Math.cos(player.angle) * player.speed * dt;
    player.y += Math.sin(player.angle) * player.speed * dt;
    // stay on the chart
    player.x = Math.max(24, Math.min(W - 24, player.x));
    player.y = Math.max(60, Math.min(H - 24, player.y));

    // storm: when the clock runs out the sea turns on you
    if (storm <= 0) {
      storm = 0;
      player.hull -= 3 * dt;
      if (Math.floor(time * 2) !== Math.floor((time - dt) * 2)) say("STORM SURGE! HULL TAKING WATER!");
    }

    // enemy AI: close the range, hold a firing bearing, shoot back
    if (enemy.alive) {
      const dx = player.x - enemy.x, dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      const want = Math.atan2(dy, dx);
      let diff = want - enemy.angle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      enemy.angle += Math.max(-0.9 * dt, Math.min(0.9 * dt, diff));
      const esp = (enemy.crippled ? 14 : 30) * windFactor(enemy.angle);
      enemy.speed += (esp - enemy.speed) * Math.min(1, dt);
      enemy.x += Math.cos(enemy.angle) * enemy.speed * dt;
      enemy.y += Math.sin(enemy.angle) * enemy.speed * dt;
      enemy.x = Math.max(24, Math.min(W - 24, enemy.x));
      enemy.y = Math.max(24, Math.min(H - 24, enemy.y));
      enemy.reload -= dt;
      if (enemy.reload <= 0 && dist < 340 && Math.abs(diff) < 0.6) {
        enemy.reload = 6 + rng() * 2;
        const a = Math.atan2(dy, dx) + (rng() - 0.5) * 0.16;
        balls.push({
          x: enemy.x + Math.cos(a) * 30, y: enemy.y + Math.sin(a) * 30,
          vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, from: "enemy", life: 2.2,
        });
        puff(enemy.x + Math.cos(a) * 34, enemy.y + Math.sin(a) * 34);
      }
      if (!enemy.crippled && enemy.hull <= 40) {
        enemy.crippled = true;
        say("BLACK TIDE CRIPPLED! CLOSE ALONGSIDE AND PRESS [B] TO BOARD!");
      }
    }

    // cannonballs
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let dead = b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > H;
      if (!dead && b.from === "player" && enemy.alive) {
        if (Math.hypot(b.x - enemy.x, b.y - enemy.y) < 26) {
          enemy.hull -= 18;
          player.crew = Math.max(0, player.crew);
          say("HIT! -18 HULL ON THE BLACK TIDE");
          shake = 5;
          dead = true;
          if (enemy.hull <= 0) {
            enemy.alive = false;
            player.gold += 140;
            say("BLACK TIDE SUNK! +140 GOLD — GORM WILL REMEMBER THIS");
          }
        }
      }
      if (!dead && b.from === "enemy") {
        if (Math.hypot(b.x - player.x, b.y - player.y) < 24) {
          player.hull -= 12;
          if (rng() < 0.3) player.crew = Math.max(0, player.crew - 1);
          say("HIT! -12 HULL — DAMAGE BELOW DECKS");
          shake = 5;
          dead = true;
        }
      }
      if (dead) balls.splice(i, 1);
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      smokes[i].life -= dt;
      smokes[i].r += dt * 6;
      if (smokes[i].life <= 0) smokes.splice(i, 1);
    }

    // Treasure Isle cache + win / lose
    const dIsle = Math.hypot(player.x - ISLE.x, player.y - ISLE.y);
    if (dIsle < ISLE.r + 10 && !isleTaken) {
      isleTaken = true;
      player.gold += 200;
      say("TREASURE ISLE CACHE FOUND! +200 GOLD");
    }
    if (dIsle < ISLE.r + 10 && player.gold >= WIN_GOLD) {
      over = "WIN";
      overMsg = "TREASURE ISLE REACHED WITH " + player.gold + " GOLD — THE KESTREL SAILS HOME RICH!";
    }
    if (player.hull <= 0) { over = "LOSE"; overMsg = "THE KESTREL WENT DOWN WITH ALL HANDS."; }
    if (player.crew <= 0) { over = "LOSE"; overMsg = "NO CREW LEFT TO WORK THE SHIP."; }
  }

  // ---- drawing ------------------------------------------------------------------
  function drawShip(x, y, angle, len, hullC, sailC, isPlayer) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const L = len, s = L / 400;
    // water shadow
    ctx.fillStyle = "rgba(10,30,50,0.55)";
    ctx.beginPath(); ctx.ellipse(0, 4, L * 0.52, 6 * s + 2, 0, 0, 6.29); ctx.fill();
    // bowsprit + jib
    ctx.strokeStyle = "#462e1c"; ctx.lineWidth = Math.max(2, 3 * s);
    ctx.beginPath(); ctx.moveTo(L / 2 - 4, -24 * s); ctx.lineTo(L / 2 + L * 0.16, -L * 0.115); ctx.stroke();
    ctx.fillStyle = sailC;
    ctx.strokeStyle = "#161c26"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L / 2 + L * 0.16, -L * 0.115);
    ctx.quadraticCurveTo(L * 0.3, -L * 0.32, L * 0.16, -L * 0.47);
    ctx.lineTo(L / 2 - 2, -24 * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // masts + sails
    const masts = isPlayer ? [[0.16, 0.47], [-0.14, 0.53]] : [[0.16, 0.47], [-0.14, 0.53], [-0.34, 0.4]];
    for (const [fx, fh] of masts) {
      const mx = L * fx, top = -L * fh;
      ctx.strokeStyle = "#462e1c"; ctx.lineWidth = Math.max(2, 3 * s);
      ctx.beginPath(); ctx.moveTo(mx, -18 * s); ctx.lineTo(mx - L * 0.02, top); ctx.stroke();
      // bellied sail: two stacked cloths
      for (const [y0, y1, w0, w1] of [[top + (0 - top) * 0.42, top + (0 - top) * 0.78, 0.24, 0.3], [top + (0 - top) * 0.78, -26 * s, 0.3, 0.34]]) {
        ctx.fillStyle = sailC; ctx.strokeStyle = "#161c26"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx - L * w0 / 2, y0);
        ctx.lineTo(mx + L * w0 / 2, y0);
        ctx.quadraticCurveTo(mx + L * w1 / 2, (y0 + y1) / 2, mx + L * w1 / 2, y1 - L * 0.01);
        ctx.quadraticCurveTo(mx, y1 + L * 0.03, mx - L * w1 / 2, y1 - L * 0.01);
        ctx.quadraticCurveTo(mx - L * w1 / 2, (y0 + y1) / 2, mx - L * w0 / 2, y0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(22,28,38,0.5)";
        ctx.beginPath(); ctx.moveTo(mx - L * w0 / 2 + 3, (y0 + y1) / 2); ctx.lineTo(mx + L * w0 / 2 - 3, (y0 + y1) / 2); ctx.stroke();
      }
      // rigging
      ctx.strokeStyle = "#221a14"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mx - L * 0.02, top); ctx.lineTo(L / 2 - 6, -24 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - L * 0.02, top); ctx.lineTo(-L / 2 + 6, -30 * s); ctx.stroke();
    }
    // hull: curved sheer, light side / shadow side, gold rail
    ctx.fillStyle = hullC; ctx.strokeStyle = "#161c26"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-L / 2, -26 * s);
    ctx.quadraticCurveTo(-L * 0.2, -14 * s, 0, -15 * s);
    ctx.quadraticCurveTo(L * 0.3, -16 * s, L / 2, -25 * s);
    ctx.lineTo(L * 0.46, -6 * s);
    ctx.quadraticCurveTo(L * 0.2, 3 * s, 0, 3 * s);
    ctx.quadraticCurveTo(-L * 0.25, 1 * s, -L * 0.45, -5 * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,235,190,0.25)";
    ctx.beginPath();
    ctx.moveTo(-L / 2, -26 * s);
    ctx.quadraticCurveTo(-L * 0.2, -14 * s, 0, -15 * s);
    ctx.quadraticCurveTo(L * 0.3, -16 * s, L / 2, -25 * s);
    ctx.lineTo(L / 2, -17 * s);
    ctx.quadraticCurveTo(L * 0.3, -9 * s, 0, -8 * s);
    ctx.quadraticCurveTo(-L * 0.2, -7 * s, -L / 2, -18 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8c46a"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-L / 2, -26 * s);
    ctx.quadraticCurveTo(-L * 0.2, -14 * s, 0, -15 * s);
    ctx.quadraticCurveTo(L * 0.3, -16 * s, L / 2, -25 * s);
    ctx.stroke();
    // gunports
    ctx.fillStyle = "#161c26";
    for (let i = 0; i < 6; i++) ctx.fillRect(-L / 2 + L * 0.16 + i * L * 0.115, -12 * s, Math.max(3, 5 * s), Math.max(3, 5 * s));
    // sterncastle + flag
    ctx.fillStyle = "#3a2214"; ctx.strokeStyle = "#161c26"; ctx.lineWidth = 1;
    ctx.fillRect(-L / 2 + 2, -52 * s, L * 0.15, 26 * s);
    ctx.strokeRect(-L / 2 + 2, -52 * s, L * 0.15, 26 * s);
    ctx.fillStyle = "#e8c46a";
    ctx.fillRect(-L / 2 + L * 0.045, -46 * s, 5 * s, 6 * s);
    ctx.fillRect(-L / 2 + L * 0.095, -46 * s, 5 * s, 6 * s);
    ctx.fillStyle = isPlayer ? "#ba3428" : "#101014";
    ctx.beginPath();
    ctx.moveTo(-L * 0.14, -L * 0.53);
    ctx.lineTo(-L * 0.14 + L * 0.06, -L * 0.53 + 5);
    ctx.lineTo(-L * 0.14, -L * 0.53 + 9);
    ctx.closePath(); ctx.fill();
    // Mara at the helm on the player's ship
    if (isPlayer) {
      ctx.fillStyle = "#ba3428"; ctx.strokeStyle = "#161c26";
      ctx.beginPath();
      ctx.moveTo(-L * 0.36 - 6 * s, -52 * s); ctx.lineTo(-L * 0.36 + 6 * s, -52 * s);
      ctx.lineTo(-L * 0.36 + 4 * s, -68 * s); ctx.lineTo(-L * 0.36 - 4 * s, -68 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e0b68e";
      ctx.beginPath(); ctx.arc(-L * 0.36, -71 * s, 3.4 * s, 0, 6.29); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#161c26";
      ctx.beginPath();
      ctx.moveTo(-L * 0.36 - 6 * s, -72 * s); ctx.lineTo(-L * 0.36 + 6 * s, -72 * s);
      ctx.lineTo(-L * 0.36 + 3 * s, -76 * s); ctx.lineTo(-L * 0.36 - 3 * s, -76 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((rng() - 0.5) * shake, (rng() - 0.5) * shake);
    // sea
    const g = ctx.createLinearGradient(0, 50, 0, H);
    g.addColorStop(0, "#20546c"); g.addColorStop(1, "#102e4a");
    ctx.fillStyle = g; ctx.fillRect(0, 50, W, H - 50);
    // sky strip
    const sg = ctx.createLinearGradient(0, 0, 0, 50);
    sg.addColorStop(0, "#eca468"); sg.addColorStop(1, "#f8cd94");
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, 50);
    // waves
    ctx.strokeStyle = "rgba(116,180,200,0.5)"; ctx.lineWidth = 2;
    for (const wv of waves) {
      ctx.beginPath();
      ctx.moveTo(wv.x, wv.y + Math.sin(time + wv.ph) * 2);
      ctx.lineTo(wv.x + wv.len, wv.y + Math.sin(time + wv.ph) * 2);
      ctx.stroke();
    }
    // Treasure Isle
    ctx.fillStyle = "#608c4e"; ctx.strokeStyle = "#161c26"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(ISLE.x, ISLE.y, ISLE.r, ISLE.r * 0.55, 0, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#406038";
    ctx.beginPath(); ctx.moveTo(ISLE.x - 14, ISLE.y); ctx.lineTo(ISLE.x - 6, ISLE.y - 22); ctx.lineTo(ISLE.x + 2, ISLE.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f6eed6"; ctx.font = "bold 13px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("TREASURE ISLE", ISLE.x, ISLE.y - ISLE.r * 0.55 - 8);
    ctx.strokeStyle = "#ba3428"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ISLE.x - 5, ISLE.y - 5); ctx.lineTo(ISLE.x + 5, ISLE.y + 5);
    ctx.moveTo(ISLE.x + 5, ISLE.y - 5); ctx.lineTo(ISLE.x - 5, ISLE.y + 5);
    ctx.stroke();

    // cannon arc preview (dashed) from player toward the mouse
    if (!over && !paused) {
      const a = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      ctx.strokeStyle = "#f8d882"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(player.x, player.y);
      ctx.quadraticCurveTo(
        player.x + Math.cos(a) * 120, player.y + Math.sin(a) * 120 - 30,
        player.x + Math.cos(a) * 230, player.y + Math.sin(a) * 230
      );
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#f8d882";
      ctx.fillText("RANGE " + Math.round(Math.hypot(mouse.x - player.x, mouse.y - player.y) * 1.4) + " YD",
        player.x + Math.cos(a) * 120, player.y + Math.sin(a) * 120 - 36);
    }

    // ships
    if (enemy.alive) drawShip(enemy.x, enemy.y, enemy.angle, 150, "#222228", "#b2342c", false);
    drawShip(player.x, player.y, player.angle, 130, "#603c22", "#f3ead0", true);

    // smoke puffs (crisp circles with dark outline)
    for (const s of smokes) {
      ctx.fillStyle = "rgba(232,232,224,0.9)";
      ctx.strokeStyle = "#787a70"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(244,244,238,0.9)";
      ctx.beginPath(); ctx.arc(s.x - s.r * 0.25, s.y - s.r * 0.25, s.r * 0.5, 0, 6.29); ctx.fill();
    }
    // cannonballs
    ctx.fillStyle = "#161c26";
    for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 6.29); ctx.fill(); }

    ctx.restore();

    // ---- HUD ------------------------------------------------------------------
    ctx.fillStyle = "#101828"; ctx.fillRect(0, 0, W, 0); // sky strip already drawn; HUD is an overlay bar
    // top bar
    ctx.fillStyle = "#101828"; ctx.fillRect(0, H - 44, W, 44);
    ctx.fillStyle = "#e8c46a"; ctx.fillRect(0, H - 46, W, 2);
    ctx.fillStyle = "#f6eed6"; ctx.font = "bold 15px Georgia"; ctx.textAlign = "left";
    ctx.fillText("GOLD " + player.gold + " / 800", 12, H - 26);
    ctx.fillText("CREW " + player.crew + "/" + player.crewMax, 200, H - 26);
    ctx.fillText("POWDER " + player.powder, 330, H - 26);
    const mm = Math.floor(Math.max(0, storm) / 60), ss = Math.floor(Math.max(0, storm) % 60);
    ctx.fillStyle = storm < 30 ? "#d6543c" : "#f6eed6";
    ctx.fillText("STORM IN " + mm + ":" + String(ss).padStart(2, "0"), 470, H - 26);
    ctx.fillStyle = "#f6eed6";
    ctx.fillText("WIND ENE 14 KN", 620, H - 26);
    ctx.fillText(player.reload > 0 ? "RELOADING " + player.reload.toFixed(1) + " S" : "GUNS READY - FIRE!", 790, H - 26);
    // hull bars
    bar(12, H - 16, 180, 8, player.hull / player.hullMax, "#34a878");
    bar(200, H - 16, 120, 8, player.crew / player.crewMax, "#e8c46a");
    if (enemy.alive) {
      ctx.fillStyle = "#f6eed6"; ctx.font = "bold 13px Georgia";
      ctx.fillText("BLACK TIDE", 620, H - 16);
      bar(710, H - 16, 140, 8, Math.max(0, enemy.hull) / enemy.hullMax, "#ba3428");
    }
    // message line
    if (msgT > 0) {
      ctx.fillStyle = "#f8d882"; ctx.font = "bold 17px Georgia"; ctx.textAlign = "center";
      ctx.fillText(msg, W / 2, 78);
    }
    // wind arrow
    ctx.save();
    ctx.translate(920, 30); ctx.rotate(WIND + Math.PI);
    ctx.fillStyle = "#f6eed6";
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, 8); ctx.lineTo(0, 3); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#f6eed6"; ctx.font = "13px Georgia"; ctx.textAlign = "left";
    ctx.fillText("WIND ENE", 936, 35);

    if (showChart) drawChartOverlay();
    if (paused && !over) {
      ctx.fillStyle = "rgba(16,24,40,0.7)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#f8d882"; ctx.font = "bold 34px Georgia"; ctx.textAlign = "center";
      ctx.fillText("BECALMED — PAUSED", W / 2, H / 2);
    }
    if (over) {
      ctx.fillStyle = "rgba(16,24,40,0.78)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = over === "WIN" ? "#f8d882" : "#d6543c";
      ctx.font = "bold 36px Georgia"; ctx.textAlign = "center";
      ctx.fillText(over === "WIN" ? "PRIZE TAKEN — THE ISLE IS OURS!" : "THE KESTREL IS LOST", W / 2, H / 2 - 10);
      ctx.fillStyle = "#f6eed6"; ctx.font = "17px Georgia";
      ctx.fillText(overMsg, W / 2, H / 2 + 26);
      ctx.fillText("Refresh the page to sail again.", W / 2, H / 2 + 56);
    }
  }

  function bar(x, y, w, h, frac, col) {
    ctx.fillStyle = "#0a1220"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2);
    ctx.strokeStyle = "#e8c46a"; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  }

  function drawChartOverlay() {
    ctx.fillStyle = "rgba(238,222,178,0.96)";
    ctx.fillRect(120, 80, 720, 440);
    ctx.strokeStyle = "#161c26"; ctx.lineWidth = 3; ctx.strokeRect(120, 80, 720, 440);
    ctx.fillStyle = "#161c26"; ctx.font = "bold 22px Georgia"; ctx.textAlign = "left";
    ctx.fillText("THE CHART OF THE SALT SEAS", 140, 112);
    ctx.font = "14px Georgia";
    const seas = ["THE SALT ROADS", "WRECKWATER", "THE PALE REACH", "THE STORMWALL", "GULLWATER", "THE SHIVERING SEA"];
    seas.forEach(function (s, i) {
      ctx.fillText((i + 1) + ". " + s, 140, 150 + i * 26);
    });
    ctx.fillText("SALTQUAY — home port, bottom left of the chart.", 140, 330);
    ctx.fillText("TREASURE ISLE — north-east. Reach it with 800 gold.", 140, 358);
    ctx.fillText("BLACK TIDE — hunts you from the east.", 140, 386);
    ctx.fillText("18 PORTS, 12 GOODS, 8 SHIPS, 6 SEAS, 24 COMMISSIONS", 140, 430);
    ctx.fillText("Press [M] to close the chart.", 140, 470);
    // you-are-here marker
    ctx.fillStyle = "#ba3428";
    ctx.beginPath(); ctx.arc(140 + player.x * 0.6, 150 + player.y * 0.45, 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#161c26";
    ctx.fillText("YOU", 152 + player.x * 0.6, 154 + player.y * 0.45);
  }

  // ---- loop ---------------------------------------------------------------------
  let last = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  say("FULL CANVAS RAISED — RED SAILS SIGHTED OFF TREASURE ISLE!");
  requestAnimationFrame(frame);
})();
