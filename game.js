"use strict";

const COLORS = [
  { name: "Mint", hex: "#3ee0c5" },
  { name: "Gold", hex: "#f0b429" },
  { name: "Coral", hex: "#ff5d73" },
  { name: "Violet", hex: "#a78bfa" },
  { name: "Lime", hex: "#b6f25c" },
  { name: "Sky", hex: "#5ec8ff" },
  { name: "Orange", hex: "#ff8a3d" },
  { name: "Pink", hex: "#ff7ad9" },
];

const SHAPES = ["wedge", "diamond", "arrow"];
const LOOK_KEY = "murdergun-look";
const BEST_KEY = "murdergun-best";

const GUNS = [
  { id: "pistol", name: "Pistol", kills: 0, damage: 20, rate: 4, speed: 740, life: 0.9, pellets: 1, spread: 0, radius: 4 },
  { id: "smg", name: "SMG", kills: 6, damage: 8, rate: 12, speed: 700, life: 0.72, pellets: 1, spread: 0.1, radius: 3 },
  { id: "shotgun", name: "Shotgun", kills: 16, damage: 12, rate: 1.2, speed: 640, life: 0.36, pellets: 5, spread: 0.5, radius: 3.4 },
  { id: "rifle", name: "Rifle", kills: 30, damage: 55, rate: 2, speed: 1180, life: 1.05, pellets: 1, spread: 0, radius: 4.5 },
  { id: "minigun", name: "Minigun", kills: 48, damage: 6, rate: 20, speed: 780, life: 0.64, pellets: 1, spread: 0.16, radius: 2.8 },
];

const POWERS = [
  { id: "blink", name: "Blink", key: " ", label: "Space", kills: 10, cooldown: 2.4, color: "#5ee7ff" },
  { id: "nova", name: "Nova", key: "q", label: "Q", kills: 22, cooldown: 6.5, color: "#c9a6ff" },
  { id: "aegis", name: "Aegis", key: "f", label: "F", kills: 36, cooldown: 8, color: "#7dffc3" },
];

const NPC_TYPES = {
  drifter: { hp: 30, speed: 78, radius: 16, points: 10, touch: 12, color: "#e85d4c" },
  dasher: { hp: 20, speed: 72, dash: 330, dashTime: 0.28, dashEvery: 1.45, radius: 13, points: 20, touch: 10, color: "#f0b429" },
  brute: { hp: 80, speed: 50, radius: 26, points: 40, touch: 18, color: "#b388ff" },
  gunner: { hp: 40, speed: 88, radius: 15, points: 50, touch: 8, range: 250, shootEvery: 1.5, bulletSpeed: 340, bulletDamage: 12, color: "#5ec8ff" },
  splitter: { hp: 46, speed: 62, radius: 18, points: 30, touch: 14, color: "#ff8a3d" },
  mite: { hp: 14, speed: 168, radius: 9, points: 10, touch: 8, color: "#ffb07a" },
};

const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d");
const hud = document.getElementById("hud");
const hotkeys = document.getElementById("hotkeys");
const hpFill = document.getElementById("hp-fill");
const waveEl = document.getElementById("wave");
const pointsEl = document.getElementById("points");
const gunNameEl = document.getElementById("gun-name");
const countdownEl = document.getElementById("countdown");
const countNum = document.getElementById("count-num");
const countLabel = document.getElementById("count-label");
const menuEl = document.getElementById("menu");
const shopEl = document.getElementById("shop");
const gameoverEl = document.getElementById("gameover");
const shopTitle = document.getElementById("shop-title");
const shopPoints = document.getElementById("shop-points");
const gunList = document.getElementById("gun-list");
const endWaves = document.getElementById("end-waves");
const endPoints = document.getElementById("end-points");
const bestRunEl = document.getElementById("best-run");

const world = { w: window.innerWidth, h: window.innerHeight };
const keys = new Set();
const mouse = { x: world.w / 2, y: world.h / 2, down: false };
const player = { x: 0, y: 0, r: 15, angle: 0, speed: 270, hp: 100, maxHp: 100, cooldown: 0, hurt: 0, muzzle: 0, blink: 0, bvx: 0, bvy: 0, shield: 0 };

let mode = "menu";
let look = loadLook();
let points = 0;
let kills = 0;
let wave = 1;
let banner = null;
let owned = { pistol: true };
let ownedPowers = {};
let powerCd = { blink: 0, nova: 0, aegis: 0 };
let powerFlash = { blink: 0, nova: 0, aegis: 0 };
let equipped = "pistol";
let npcs = [];
let drops = [];
let rocks = [];
let bullets = [];
let particles = [];
let floaters = [];
let shake = 0;
let clearTimer = 0.4;
let countLeft = 3;
let countAcc = 0;
let last = 0;
let audioCtx = null;

function loadLook() {
  try {
    const data = JSON.parse(localStorage.getItem(LOOK_KEY) || "");
    const color = Number.isInteger(data.color) && COLORS[data.color] ? data.color : 0;
    const shape = SHAPES.includes(data.shape) ? data.shape : "wedge";
    return { color, shape };
  } catch {
    return { color: 0, shape: "wedge" };
  }
}

function saveLook() {
  localStorage.setItem(LOOK_KEY, JSON.stringify(look));
}

function lookHex() {
  return COLORS[look.color].hex;
}

function currentGun() {
  return GUNS.find((gun) => gun.id === equipped) || GUNS[0];
}

function setMode(next) {
  mode = next;
  document.body.dataset.mode = next;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  world.w = window.innerWidth;
  world.h = window.innerHeight;
  canvas.width = Math.floor(world.w * dpr);
  canvas.height = Math.floor(world.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clampEntity(entity) {
  entity.x = Math.max(entity.r, Math.min(world.w - entity.r, entity.x));
  entity.y = Math.max(entity.r, Math.min(world.h - entity.r, entity.y));
}

function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}

function tone(freq, dur, type, gain) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.value = gain;
  amp.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(amp);
  amp.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

function gunTone(gun) {
  const pitch = { pistol: 340, smg: 220, shotgun: 110, rifle: 170, minigun: 150 }[gun.id] || 300;
  tone(pitch, gun.id === "minigun" ? 0.04 : 0.07, gun.id === "shotgun" ? "sawtooth" : "square", 0.025);
}

function updateHud() {
  const pct = player.hp / player.maxHp;
  hpFill.style.width = `${pct * 100}%`;
  hpFill.style.background = pct < 0.3 ? "#ff5d73" : pct < 0.6 ? "#f0b429" : "#3ee0c5";
  waveEl.textContent = String(wave);
  pointsEl.textContent = String(points);
  gunNameEl.textContent = currentGun().name;
}

function renderHotkeys() {
  hotkeys.replaceChildren();
  POWERS.forEach((power) => {
    const el = document.createElement("div");
    el.className = "key power";
    el.dataset.power = power.id;
    el.textContent = `${power.label} ${power.name}`;
    hotkeys.append(el);
  });
  paintPowerKeys();
}

function paintPowerKeys() {
  const now = performance.now();
  hotkeys.querySelectorAll("[data-power]").forEach((el) => {
    const id = el.dataset.power;
    const have = !!ownedPowers[id];
    const ready = have && powerCd[id] <= 0;
    const deny = now - powerFlash[id] < 320;
    const next = "key power" + (have ? " on" : "") + (ready ? " ready" : "") + (deny ? " deny" : "");
    if (el.className !== next) el.className = next;
  });
}

function loadBest() {
  try {
    const data = JSON.parse(localStorage.getItem(BEST_KEY) || "");
    if (!data || !Number.isFinite(data.wave)) return null;
    return { wave: data.wave, points: Number.isFinite(data.points) ? data.points : 0 };
  } catch {
    return null;
  }
}

function rememberRun() {
  const prev = loadBest();
  const better = !prev || wave > prev.wave || (wave === prev.wave && points > prev.points);
  if (better) localStorage.setItem(BEST_KEY, JSON.stringify({ wave, points }));
}

function renderBest() {
  const best = loadBest();
  if (!best) {
    bestRunEl.hidden = true;
    return;
  }
  bestRunEl.hidden = false;
  bestRunEl.textContent = `Best run · wave ${best.wave} · ${best.points} points`;
}

function paintShapeIcon(surface, shape) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 64;
  const h = 46;
  surface.width = Math.floor(w * dpr);
  surface.height = Math.floor(h * dpr);
  surface.style.width = `${w}px`;
  surface.style.height = `${h}px`;
  const icon = surface.getContext("2d");
  icon.setTransform(dpr, 0, 0, dpr, 0, 0);
  icon.translate(w / 2, h / 2);
  icon.rotate(-0.6);
  drawShape(icon, shape, 13, lookHex());
}

function renderLook(parent) {
  parent.replaceChildren();
  const swatches = document.createElement("div");
  swatches.className = "swatches";
  COLORS.forEach((color, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch" + (look.color === index ? " selected" : "");
    button.style.background = color.hex;
    button.title = color.name;
    button.setAttribute("aria-label", color.name);
    button.addEventListener("click", () => {
      look.color = index;
      saveLook();
      renderAllLooks();
    });
    swatches.append(button);
  });

  const shapes = document.createElement("div");
  shapes.className = "shapes";
  SHAPES.forEach((shape) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shape" + (look.shape === shape ? " selected" : "");
    const icon = document.createElement("canvas");
    const label = document.createElement("span");
    label.textContent = shape;
    button.append(icon, label);
    button.addEventListener("click", () => {
      look.shape = shape;
      saveLook();
      renderAllLooks();
    });
    shapes.append(button);
    paintShapeIcon(icon, shape);
  });

  parent.append(swatches, shapes);
}

function renderAllLooks() {
  renderLook(document.getElementById("menu-look"));
  renderLook(document.getElementById("shop-look"));
}

function rateLabel(rate) {
  return Number.isInteger(rate) ? String(rate) : rate.toFixed(1);
}

function renderGuns() {
  gunList.replaceChildren();
  GUNS.forEach((gun, index) => {
    const card = document.createElement("article");
    const has = !!owned[gun.id];
    card.className = "gun" + (equipped === gun.id ? " equipped" : "");
    const title = document.createElement("h3");
    title.textContent = gun.name;
    const hint = document.createElement("p");
    hint.className = "key-hint";
    hint.textContent = `Key ${index + 1}`;
    const stats = document.createElement("p");
    stats.className = "stats";
    const damage = gun.pellets > 1 ? `${gun.damage}×${gun.pellets}` : String(gun.damage);
    stats.textContent = `${damage} dmg · ${rateLabel(gun.rate)}/s`;
    const button = document.createElement("button");
    button.type = "button";
    if (!has && points < gun.cost) button.disabled = true;
    if (equipped === gun.id) button.textContent = "Equipped";
    else if (has) button.textContent = "Equip";
    else {
      button.textContent = `Buy ${gun.cost}`;
      button.className = "buy";
    }
    button.addEventListener("click", () => buyOrEquip(gun));
    card.append(title, hint, stats, button);
    gunList.append(card);
  });
}

function buyOrEquip(gun) {
  if (!owned[gun.id]) {
    if (points < gun.cost) return;
    points -= gun.cost;
    owned[gun.id] = true;
    tone(680, 0.12, "sine", 0.04);
  }
  equipped = gun.id;
  shopPoints.textContent = `${points} points`;
  renderGuns();
  renderHotkeys();
  updateHud();
}

function showOnly(panel) {
  menuEl.hidden = panel !== menuEl;
  shopEl.hidden = panel !== shopEl;
  gameoverEl.hidden = panel !== gameoverEl;
  const inRun = mode === "playing" || mode === "countdown";
  hud.hidden = !inRun;
  hotkeys.hidden = !inRun;
  countdownEl.hidden = mode !== "countdown";
}

function showMenu() {
  setMode("menu");
  npcs = [];
  drops = [];
  rocks = [];
  bullets = [];
  particles = [];
  floaters = [];
  showOnly(menuEl);
  renderBest();
  renderAllLooks();
}

function startRun() {
  unlockAudio();
  points = 0;
  kills = 0;
  wave = 1;
  banner = null;
  owned = { pistol: true };
  ownedPowers = {};
  powerCd = { blink: 0, nova: 0, aegis: 0 };
  powerFlash = { blink: 0, nova: 0, aegis: 0 };
  equipped = "pistol";
  player.hp = player.maxHp;
  player.hurt = 0;
  player.cooldown = 0;
  player.blink = 0;
  player.shield = 0;
  npcs = [];
  drops = [];
  bullets = [];
  particles = [];
  floaters = [];
  player.x = world.w / 2;
  player.y = world.h / 2;
  placeRocks();
  startCountdown();
}

function startCountdown() {
  setMode("countdown");
  countLeft = 3;
  countAcc = 0;
  countNum.textContent = "3";
  countLabel.textContent = `Wave ${wave}`;
  showOnly(null);
  countdownEl.hidden = false;
  hud.hidden = false;
  hotkeys.hidden = false;
  updateHud();
  renderHotkeys();
}

function beginWave() {
  setMode("playing");
  countdownEl.hidden = true;
  clearTimer = 0.45;
  spawnWave(wave);
  updateHud();
  renderHotkeys();
}

function announce(text) {
  banner = { text, life: 1.5 };
}

function farPoint() {
  const minDist = Math.min(360, Math.max(200, Math.hypot(world.w, world.h) * 0.32));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const x = 64 + Math.random() * (world.w - 128);
    const y = 64 + Math.random() * (world.h - 128);
    const clearOfPlayer = Math.hypot(x - player.x, y - player.y) >= minDist;
    const clearOfDrops = drops.every((drop) => Math.hypot(x - drop.x, y - drop.y) > 80);
    const clearOfRocks = rocks.every((rock) => Math.hypot(x - rock.x, y - rock.y) > rock.r + 36);
    if (clearOfPlayer && clearOfDrops && clearOfRocks) return { x, y };
  }
  return {
    x: Math.max(64, Math.min(world.w - 64, world.w - player.x)),
    y: Math.max(64, Math.min(world.h - 64, world.h - player.y)),
  };
}

function dropPickup(item, kind) {
  const have = kind === "power" ? ownedPowers[item.id] : owned[item.id];
  const alreadyDropped = drops.some((drop) => drop.id === item.id);
  if (kills < item.kills || have || alreadyDropped) return;
  const spot = farPoint();
  drops.push({
    id: item.id,
    name: item.name,
    kind,
    color: item.color,
    x: spot.x,
    y: spot.y,
    r: 20,
    bob: Math.random() * Math.PI * 2,
  });
  announce(`${item.name} dropped`);
  tone(kind === "power" ? 620 : 740, 0.16, "sine", 0.045);
}

function unlockFromKills() {
  GUNS.forEach((gun) => dropPickup(gun, "gun"));
  POWERS.forEach((power) => dropPickup(power, "power"));
}

function collectDrops() {
  drops = drops.filter((drop) => {
    if (Math.hypot(drop.x - player.x, drop.y - player.y) > player.r + drop.r) return true;
    if (drop.kind === "repair") {
      if (player.hp >= player.maxHp) return true;
      const healed = Math.min(40, player.maxHp - player.hp);
      player.hp += healed;
      announce(`+${healed} health`);
      burst(player.x, player.y, "#5dffa8");
      tone(640, 0.12, "sine", 0.05);
      updateHud();
      return false;
    }
    if (drop.kind === "power") {
      ownedPowers[drop.id] = true;
      announce(drop.name);
      tone(520, 0.16, "triangle", 0.05);
      renderHotkeys();
      return false;
    }
    owned[drop.id] = true;
    equipped = drop.id;
    announce(drop.name);
    tone(880, 0.14, "sine", 0.05);
    renderHotkeys();
    updateHud();
    return false;
  });
}

function enterGameOver() {
  if (mode === "gameover") return;
  setMode("gameover");
  npcs = [];
  drops = [];
  bullets = [];
  endWaves.textContent = `Waves cleared: ${Math.max(0, wave - 1)}`;
  endPoints.textContent = `Points: ${points}`;
  rememberRun();
  showOnly(gameoverEl);
}

function edgePoint() {
  const pad = 36;
  const edge = Math.floor(Math.random() * 4);
  if (edge === 0) return { x: pad + Math.random() * (world.w - pad * 2), y: pad };
  if (edge === 1) return { x: world.w - pad, y: pad + Math.random() * (world.h - pad * 2) };
  if (edge === 2) return { x: pad + Math.random() * (world.w - pad * 2), y: world.h - pad };
  return { x: pad, y: pad + Math.random() * (world.h - pad * 2) };
}

function spawnPoint() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const point = edgePoint();
    const clear = rocks.every((rock) => Math.hypot(point.x - rock.x, point.y - rock.y) > rock.r + 24);
    if (Math.hypot(point.x - player.x, point.y - player.y) > 180 && clear) return point;
  }
  return edgePoint();
}

function pickType(waveNumber, gunners, splitters) {
  const pool = ["drifter"];
  if (waveNumber >= 2) pool.push("dasher", "dasher");
  if (waveNumber >= 3) pool.push("brute");
  if (waveNumber >= 4) pool.push("gunner", "gunner");
  if (waveNumber >= 5) pool.push("splitter");
  if (waveNumber >= 6) pool.push("brute", "gunner");
  if (waveNumber >= 7) pool.push("splitter");
  if (waveNumber >= 8) pool.push("gunner");
  let type = pool[Math.floor(Math.random() * pool.length)];
  const cap = waveNumber < 6 ? 2 : waveNumber < 9 ? 4 : 8;
  if (type === "gunner" && gunners >= cap) type = waveNumber >= 3 ? "brute" : "drifter";
  const splitterCap = waveNumber < 7 ? 1 : waveNumber < 10 ? 2 : 3;
  if (type === "splitter" && splitters >= splitterCap) type = "drifter";
  return type;
}

function makeNpc(type) {
  const spec = NPC_TYPES[type];
  const point = spawnPoint();
  return {
    type,
    x: point.x,
    y: point.y,
    r: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    color: spec.color,
    points: spec.points,
    touch: spec.touch,
    flash: 0,
    scored: false,
    dashCd: 0.4 + Math.random(),
    dashing: 0,
    dvx: 0,
    dvy: 0,
    shoot: 0.5 + Math.random() * 1.2,
  };
}

function spawnWave(waveNumber) {
  const count = 4 + waveNumber * 2;
  npcs = [];
  let gunners = 0;
  let splitters = 0;
  for (let i = 0; i < count; i += 1) {
    const type = pickType(waveNumber, gunners, splitters);
    if (type === "gunner") gunners += 1;
    if (type === "splitter") splitters += 1;
    npcs.push(makeNpc(type));
  }
}

function placeRocks() {
  rocks = [];
  for (let i = 0; i < 5; i += 1) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const r = 26 + Math.random() * 16;
      const x = 90 + Math.random() * (world.w - 180);
      const y = 90 + Math.random() * (world.h - 180);
      const fromPlayer = Math.hypot(x - player.x, y - player.y);
      const clear = rocks.every((rock) => Math.hypot(x - rock.x, y - rock.y) > rock.r + r + 80);
      if (fromPlayer < 190 || !clear) continue;
      const verts = [];
      const count = 8;
      for (let v = 0; v < count; v += 1) {
        const angle = (v / count) * Math.PI * 2;
        const rad = r * (0.72 + Math.random() * 0.36);
        verts.push([Math.cos(angle) * rad, Math.sin(angle) * rad]);
      }
      rocks.push({ x, y, r, verts });
      break;
    }
  }
}

function dropRepair() {
  if (wave % 3 !== 0 || drops.some((drop) => drop.kind === "repair")) return false;
  const spot = farPoint();
  drops.push({
    id: "repair",
    name: "Repair",
    kind: "repair",
    color: "#5dffa8",
    x: spot.x,
    y: spot.y,
    r: 20,
    bob: Math.random() * Math.PI * 2,
  });
  return true;
}

function pushOutOfRocks(entity) {
  rocks.forEach((rock) => {
    let dx = entity.x - rock.x;
    let dy = entity.y - rock.y;
    let dist = Math.hypot(dx, dy);
    const min = entity.r + rock.r * 0.82;
    if (dist === 0) {
      dx = 1;
      dy = 0;
      dist = 1;
    }
    if (dist < min) {
      entity.x = rock.x + (dx / dist) * min;
      entity.y = rock.y + (dy / dist) * min;
    }
  });
}

function bulletHitsRock(bullet) {
  return rocks.some((rock) => Math.hypot(bullet.x - rock.x, bullet.y - rock.y) < bullet.r + rock.r * 0.78);
}

function shoot() {
  const gun = currentGun();
  const count = gun.pellets;
  for (let i = 0; i < count; i += 1) {
    let offset = 0;
    if (count > 1) offset = (i / (count - 1) - 0.5) * gun.spread;
    else if (gun.spread > 0) offset = (Math.random() - 0.5) * gun.spread;
    const angle = player.angle + offset;
    bullets.push({
      x: player.x + Math.cos(angle) * (player.r + 8),
      y: player.y + Math.sin(angle) * (player.r + 8),
      vx: Math.cos(angle) * gun.speed,
      vy: Math.sin(angle) * gun.speed,
      r: gun.radius,
      damage: gun.damage,
      life: gun.life,
      color: lookHex(),
      friendly: true,
      dead: false,
    });
  }
  player.cooldown = 1 / gun.rate;
  player.muzzle = 0.05;
  gunTone(gun);
}

function enemyShot(npc) {
  const angle = Math.atan2(player.y - npc.y, player.x - npc.x);
  const spec = NPC_TYPES.gunner;
  bullets.push({
    x: npc.x + Math.cos(angle) * (npc.r + 6),
    y: npc.y + Math.sin(angle) * (npc.r + 6),
    vx: Math.cos(angle) * spec.bulletSpeed,
    vy: Math.sin(angle) * spec.bulletSpeed,
    r: 5,
    damage: spec.bulletDamage,
    life: 2.2,
    color: "#ffb15a",
    friendly: false,
    dead: false,
  });
}

function burst(x, y, color) {
  for (let i = 0; i < 9; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.28 + Math.random() * 0.25,
      max: 0.5,
      color,
      r: 2 + Math.random() * 2,
    });
  }
}

function rewardKill(npc) {
  if (npc.scored || npc.hp > 0) return;
  npc.scored = true;
  kills += 1;
  points += npc.points;
  floaters.push({ x: npc.x, y: npc.y - 8, text: `+${npc.points}`, life: 0.8 });
  burst(npc.x, npc.y, npc.color);
  tone(620, 0.08, "sine", 0.03);
  unlockFromKills();
  updateHud();
  if (npc.type === "splitter") splitNpc(npc);
}

function splitNpc(npc) {
  const aim = Math.atan2(player.y - npc.y, player.x - npc.x);
  [-1, 1].forEach((side) => {
    const angle = aim + side * 1.05;
    const mite = makeNpc("mite");
    mite.x = npc.x + Math.cos(angle) * 26;
    mite.y = npc.y + Math.sin(angle) * 26;
    clampEntity(mite);
    pushOutOfRocks(mite);
    npcs.push(mite);
  });
}

function moveAxes() {
  let mx = 0;
  let my = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  return { mx, my };
}

function castBlink() {
  let { mx, my } = moveAxes();
  if (!mx && !my) {
    mx = Math.cos(player.angle);
    my = Math.sin(player.angle);
  }
  const len = Math.hypot(mx, my) || 1;
  player.blink = 0.16;
  player.bvx = (mx / len) * 1100;
  player.bvy = (my / len) * 1100;
  tone(880, 0.08, "square", 0.03);
}

function castNova() {
  const radius = 168;
  npcs.forEach((npc) => {
    if (npc.hp <= 0) return;
    const dx = npc.x - player.x;
    const dy = npc.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius + npc.r) return;
    const push = 96 * (1 - dist / (radius + npc.r));
    npc.x += (dx / dist) * push;
    npc.y += (dy / dist) * push;
    clampEntity(npc);
    npc.hp -= 32;
    npc.flash = 0.1;
    rewardKill(npc);
  });
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    particles.push({
      x: player.x + Math.cos(angle) * 18,
      y: player.y + Math.sin(angle) * 18,
      vx: Math.cos(angle) * 460,
      vy: Math.sin(angle) * 460,
      life: 0.28,
      max: 0.28,
      color: "#c9a6ff",
      r: 3,
    });
  }
  shake = 6;
  tone(90, 0.18, "sawtooth", 0.05);
}

function castAegis() {
  player.shield = 1.2;
  burst(player.x, player.y, "#7dffc3");
  tone(660, 0.12, "sine", 0.04);
}

function tryPower(id) {
  if (mode !== "playing") return;
  if (!ownedPowers[id] || powerCd[id] > 0) {
    powerFlash[id] = performance.now();
    paintPowerKeys();
    return;
  }
  const power = POWERS.find((item) => item.id === id);
  powerCd[id] = power.cooldown;
  if (id === "blink") castBlink();
  else if (id === "nova") castNova();
  else castAegis();
  paintPowerKeys();
}

function hurt(amount, px, py) {
  if (mode !== "playing" || player.blink > 0) return;
  if (player.shield > 0) {
    if (player.hurt <= 0) {
      player.hurt = 0.28;
      tone(900, 0.05, "sine", 0.02);
    }
    return;
  }
  if (player.hurt > 0) return;
  player.hp = Math.max(0, player.hp - amount);
  player.hurt = 0.72;
  shake = 9;
  const len = Math.hypot(px, py) || 1;
  player.x += (px / len) * 22;
  player.y += (py / len) * 22;
  pushOutOfRocks(player);
  clampEntity(player);
  tone(78, 0.14, "sawtooth", 0.04);
  updateHud();
  if (player.hp <= 0) enterGameOver();
}

function separateNpcs() {
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < npcs.length; i += 1) {
      for (let j = i + 1; j < npcs.length; j += 1) {
        const a = npcs[i];
        const b = npcs[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist === 0) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        if (dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
}

function updateNpc(npc, dt) {
  const spec = NPC_TYPES[npc.type];
  const dx = player.x - npc.x;
  const dy = player.y - npc.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (npc.type === "dasher") {
    if (npc.dashing > 0) {
      npc.x += npc.dvx * dt;
      npc.y += npc.dvy * dt;
      npc.dashing -= dt;
    } else if (npc.dashCd <= 0) {
      npc.dashing = spec.dashTime;
      npc.dashCd = spec.dashEvery;
      npc.dvx = nx * spec.dash;
      npc.dvy = ny * spec.dash;
    } else {
      npc.dashCd -= dt;
      npc.x += nx * spec.speed * dt;
      npc.y += ny * spec.speed * dt;
    }
  } else if (npc.type === "gunner") {
    let dir = 0;
    if (dist > spec.range + 36) dir = 1;
    else if (dist < spec.range - 50) dir = -1;
    npc.x += nx * dir * spec.speed * dt;
    npc.y += ny * dir * spec.speed * dt;
    npc.shoot -= dt;
    if (npc.shoot <= 0 && dist < spec.range + 70) {
      npc.shoot = spec.shootEvery;
      enemyShot(npc);
      tone(260, 0.05, "square", 0.02);
    }
  } else {
    npc.x += nx * spec.speed * dt;
    npc.y += ny * spec.speed * dt;
  }

  npc.flash = Math.max(0, npc.flash - dt);
}

function updatePlaying(dt) {
  POWERS.forEach((power) => {
    powerCd[power.id] = Math.max(0, powerCd[power.id] - dt);
  });
  player.shield = Math.max(0, player.shield - dt);
  const { mx, my } = moveAxes();
  if (player.blink > 0) {
    player.x += player.bvx * dt;
    player.y += player.bvy * dt;
    player.blink -= dt;
    particles.push({
      x: player.x,
      y: player.y,
      vx: 0,
      vy: 0,
      life: 0.18,
      max: 0.18,
      color: "#5ee7ff",
      r: 4,
    });
  } else if (mx || my) {
    const len = Math.hypot(mx, my);
    player.x += (mx / len) * player.speed * dt;
    player.y += (my / len) * player.speed * dt;
  }
  clampEntity(player);
  pushOutOfRocks(player);
  clampEntity(player);
  paintPowerKeys();
  collectDrops();
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.hurt = Math.max(0, player.hurt - dt);
  if (mouse.down && player.cooldown <= 0 && player.hp > 0) shoot();

  npcs.forEach((npc) => updateNpc(npc, dt));
  separateNpcs();
  npcs.forEach((npc) => {
    clampEntity(npc);
    pushOutOfRocks(npc);
    const dx = npc.x - player.x;
    const dy = npc.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const overlap = player.r + npc.r - dist;
    if (overlap > 0) {
      npc.x += (dx / dist) * overlap;
      npc.y += (dy / dist) * overlap;
      hurt(npc.touch, -dx, -dy);
    }
  });

  bullets.forEach((bullet) => {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < -40 || bullet.y < -40 || bullet.x > world.w + 40 || bullet.y > world.h + 40 || bulletHitsRock(bullet)) {
      bullet.dead = true;
    }
  });

  bullets.forEach((bullet) => {
    if (bullet.dead || !bullet.friendly) return;
    for (const npc of npcs) {
      if (npc.hp <= 0) continue;
      if (Math.hypot(bullet.x - npc.x, bullet.y - npc.y) < bullet.r + npc.r) {
        npc.hp -= bullet.damage;
        npc.flash = 0.08;
        bullet.dead = true;
        tone(240, 0.04, "triangle", 0.02);
        if (npc.hp <= 0) rewardKill(npc);
        break;
      }
    }
  });

  bullets.forEach((bullet) => {
    if (bullet.dead || bullet.friendly) return;
    if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < bullet.r + player.r) {
      bullet.dead = true;
      hurt(bullet.damage, bullet.vx, bullet.vy);
    }
  });

  bullets = bullets.filter((bullet) => !bullet.dead);
  npcs = npcs.filter((npc) => npc.hp > 0);

  if (mode !== "playing") return;
  if (npcs.length === 0) {
    clearTimer -= dt;
    if (clearTimer <= 0) {
      wave += 1;
      clearTimer = 0.7;
      spawnWave(wave);
      updateHud();
      if (dropRepair()) announce(`Wave ${wave} · repair dropped`);
      else if (!banner || banner.life < 0.4) announce(`Wave ${wave}`);
    }
  }
}

function updateCountdown(dt) {
  countAcc += dt;
  if (countAcc >= 1) {
    countAcc = 0;
    countLeft -= 1;
    if (countLeft <= 0) beginWave();
    else countNum.textContent = String(countLeft);
  }
}

function updateJuice(dt) {
  player.muzzle = Math.max(0, player.muzzle - dt);
  particles.forEach((bit) => {
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.life -= dt;
  });
  particles = particles.filter((bit) => bit.life > 0);
  floaters.forEach((floater) => {
    floater.y -= 28 * dt;
    floater.life -= dt;
  });
  floaters = floaters.filter((floater) => floater.life > 0);
  if (banner) {
    banner.life -= dt;
    if (banner.life <= 0) banner = null;
  }
  drops.forEach((drop) => {
    drop.bob += dt * 3;
  });
  if (shake > 0) shake = Math.max(0, shake - dt * 36);
}

function shadeHex(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const mix = (channel) => Math.max(0, Math.min(255, channel + amount));
  const r = mix((value >> 16) & 255);
  const g = mix((value >> 8) & 255);
  const b = mix(value & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function mirrorHull(points) {
  const lower = [];
  for (let i = points.length - 1; i >= 0; i -= 1) {
    const [x, y] = points[i];
    if (y !== 0) lower.push([x, -y]);
  }
  return points.concat(lower);
}

function traceHull(context, radius, points) {
  context.beginPath();
  points.forEach(([x, y], index) => {
    const px = x * radius;
    const py = y * radius;
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  });
  context.closePath();
}

function drawNozzles(context, radius, nozzles, thrusting) {
  nozzles.forEach(([nx, ny]) => {
    const x = nx * radius;
    const y = ny * radius;
    const length = (thrusting ? 0.62 + Math.random() * 0.4 : 0.2) * radius;
    const flame = context.createLinearGradient(x, y, x - length, y);
    flame.addColorStop(0, "#fff4c8");
    flame.addColorStop(0.4, thrusting ? "#ff8a2a" : "#7ec8ff");
    flame.addColorStop(1, "rgba(255, 90, 20, 0)");
    context.save();
    context.globalAlpha = thrusting ? 0.95 : 0.5;
    context.fillStyle = flame;
    context.beginPath();
    context.moveTo(x, y - radius * 0.045);
    context.lineTo(x - length, y);
    context.lineTo(x, y + radius * 0.045);
    context.closePath();
    context.fill();
    context.restore();
    context.fillStyle = "#141820";
    context.fillRect(x - radius * 0.02, y - radius * 0.07, radius * 0.16, radius * 0.14);
  });
}

function drawCockpit(context, x, rx, ry) {
  context.fillStyle = "rgba(186, 226, 255, 0.92)";
  context.beginPath();
  context.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(8, 16, 24, 0.55)";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = "rgba(255,255,255,0.75)";
  context.beginPath();
  context.ellipse(x - rx * 0.28, -ry * 0.28, rx * 0.32, ry * 0.26, -0.5, 0, Math.PI * 2);
  context.fill();
}

function drawShip(context, radius, color, upper, nozzles, cockpit, thrusting) {
  const hull = mirrorHull(upper);
  drawNozzles(context, radius, nozzles, thrusting);
  traceHull(context, radius, hull);
  const gradient = context.createLinearGradient(radius, -radius * 0.9, -radius * 0.4, radius * 0.9);
  gradient.addColorStop(0, shadeHex(color, 78));
  gradient.addColorStop(0.42, color);
  gradient.addColorStop(1, shadeHex(color, -62));
  context.fillStyle = gradient;
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = "rgba(0,0,0,0.55)";
  context.stroke();
  context.strokeStyle = "rgba(255,255,255,0.22)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(upper[0][0] * radius * 0.92, 0);
  context.lineTo(upper[upper.length - 1][0] * radius * 0.7, 0);
  context.stroke();
  drawCockpit(context, cockpit[0] * radius, cockpit[1] * radius, cockpit[2] * radius);
}

function shipIsThrusting() {
  return ["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"].some((key) => keys.has(key));
}

function drawShape(context, shape, radius, color) {
  const thrusting = shipIsThrusting();
  if (shape === "diamond") {
    drawShip(
      context,
      radius,
      color,
      [[1.02, 0], [0.38, -0.34], [-0.22, -0.72], [-0.92, -0.3], [-0.64, 0]],
      [[-0.72, -0.12], [-0.72, 0.12]],
      [0.12, 0.22, 0.13],
      thrusting,
    );
  } else if (shape === "arrow") {
    drawShip(
      context,
      radius,
      color,
      [[1.22, 0], [0.42, -0.16], [0.02, -0.4], [-0.32, -0.2], [-0.48, -0.5], [-0.98, -0.16], [-0.64, 0]],
      [[-0.78, 0]],
      [0.46, 0.14, 0.08],
      thrusting,
    );
  } else {
    drawShip(
      context,
      radius,
      color,
      [[1.12, 0], [0.58, -0.22], [0.08, -0.7], [-0.42, -0.76], [-0.88, -0.3], [-1.08, -0.16], [-0.76, 0]],
      [[-0.92, -0.16], [-0.92, 0.16]],
      [0.36, 0.18, 0.1],
      thrusting,
    );
  }
}

function paintEnemy(context, npc, visual) {
  const color = npc.flash > 0 ? "#f4f7fb" : npc.color;
  const dashing = npc.type === "dasher" && npc.dashing > 0;
  if (npc.type === "dasher") {
    drawShip(
      context,
      visual,
      color,
      [[1.28, 0], [0.4, -0.1], [-0.05, -0.34], [-0.62, -0.12], [-0.82, 0]],
      [[-0.68, 0]],
      [0.42, 0.11, 0.06],
      dashing,
    );
  } else if (npc.type === "brute") {
    drawShip(
      context,
      visual,
      color,
      [[0.78, 0], [0.48, -0.42], [-0.2, -0.7], [-0.72, -0.58], [-0.98, -0.26], [-0.68, 0]],
      [[-0.8, -0.22], [-0.8, 0.22]],
      [0.22, 0.14, 0.1],
      false,
    );
    context.fillStyle = npc.flash > 0 ? "#f4f7fb" : shadeHex(npc.color, -48);
    context.fillRect(-visual * 0.15, -visual * 0.58, visual * 0.34, visual * 0.14);
    context.fillRect(-visual * 0.15, visual * 0.44, visual * 0.34, visual * 0.14);
  } else if (npc.type === "gunner") {
    drawShip(
      context,
      visual,
      color,
      [[0.62, 0], [0.4, -0.24], [-0.18, -0.5], [-0.78, -0.28], [-0.55, 0]],
      [[-0.58, -0.12], [-0.58, 0.12]],
      [0.02, 0.13, 0.09],
      true,
    );
    context.fillStyle = npc.flash > 0 ? "#f4f7fb" : "#d7e7f2";
    context.fillRect(visual * 0.28, -visual * 0.055, visual * 0.78, visual * 0.11);
    context.fillStyle = npc.flash > 0 ? "#f4f7fb" : "#243040";
    context.fillRect(visual * 0.98, -visual * 0.09, visual * 0.12, visual * 0.18);
  } else if (npc.type === "splitter") {
    drawShip(
      context,
      visual,
      color,
      [[0.72, 0], [0.28, -0.5], [-0.2, -0.68], [-0.78, -0.42], [-0.96, -0.16], [-0.62, 0]],
      [[-0.72, -0.16], [-0.72, 0.16]],
      [0.08, 0.16, 0.1],
      false,
    );
    context.strokeStyle = npc.flash > 0 ? "#f4f7fb" : "rgba(40, 16, 8, 0.7)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(visual * 0.18, -visual * 0.42);
    context.lineTo(-visual * 0.08, visual * 0.42);
    context.stroke();
  } else if (npc.type === "mite") {
    drawShip(
      context,
      visual,
      color,
      [[1.2, 0], [0.15, -0.22], [-0.55, -0.1], [-0.4, 0]],
      [[-0.42, 0]],
      [0.28, 0.1, 0.06],
      true,
    );
  } else {
    drawShip(
      context,
      visual,
      color,
      [[1.02, 0], [0.42, -0.26], [-0.12, -0.64], [-0.72, -0.32], [-0.98, -0.16], [-0.7, 0]],
      [[-0.8, -0.14], [-0.8, 0.14]],
      [0.24, 0.16, 0.1],
      true,
    );
  }
}

function drawNpc(npc) {
  const angle = Math.atan2(player.y - npc.y, player.x - npc.x);
  const visual = npc.r * (npc.type === "brute" ? 1.2 : 1.45);
  ctx.save();
  ctx.translate(npc.x, npc.y);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, visual * 0.62, visual * 0.62, visual * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (npc.type === "dasher" && npc.dashing > 0) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.translate(-npc.dvx * 0.05, -npc.dvy * 0.05);
    ctx.rotate(angle);
    paintEnemy(ctx, npc, visual);
    ctx.restore();
  }
  ctx.rotate(angle);
  paintEnemy(ctx, npc, visual);
  ctx.restore();

  if (npc.hp < npc.maxHp) {
    const width = visual * 1.5;
    const x = npc.x - width / 2;
    const y = npc.y - visual * 0.85 - 8;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x, y, width, 4);
    ctx.fillStyle = npc.color;
    ctx.fillRect(x, y, width * Math.max(0, npc.hp / npc.maxHp), 4);
  }
}

function drawPowerGlyph(drop) {
  ctx.strokeStyle = drop.color;
  ctx.fillStyle = drop.color;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (drop.id === "blink") {
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(2, 0);
    ctx.lineTo(-8, 7);
    ctx.moveTo(-1, -7);
    ctx.lineTo(9, 0);
    ctx.lineTo(-1, 7);
    ctx.stroke();
  } else if (drop.id === "nova") {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 3, Math.sin(angle) * 3);
      ctx.lineTo(Math.cos(angle) * 11, Math.sin(angle) * 11);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDrops() {
  drops.forEach((drop) => {
    const pulse = 1 + Math.sin(drop.bob) * 0.12;
    const power = drop.kind === "power";
    const color = drop.color || "#ffe14a";
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (power) drawPowerGlyph(drop);
    else if (drop.kind === "repair") {
      ctx.strokeStyle = "#5dffa8";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 9);
      ctx.moveTo(-9, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-7, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = color;
    ctx.font = '700 14px "Avenir Next", "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(drop.name, drop.x, drop.y - 36);
  });
}

function drawShield() {
  if (player.shield <= 0 || mode !== "playing") return;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = "rgba(125, 255, 195, 0.14)";
  ctx.strokeStyle = "rgba(125, 255, 195, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, player.r * 2.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRocks() {
  if (mode !== "playing" && mode !== "countdown") return;
  rocks.forEach((rock) => {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.beginPath();
    rock.verts.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    const gradient = ctx.createLinearGradient(-rock.r, -rock.r, rock.r, rock.r);
    gradient.addColorStop(0, "#9aa6ba");
    gradient.addColorStop(1, "#2c3444");
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  });
}

function drawDropPing() {
  if (mode !== "playing" || drops.length === 0) return;
  const drop = drops[drops.length - 1];
  const dx = drop.x - world.w / 2;
  const dy = drop.y - world.h / 2;
  const hw = world.w / 2 - 34;
  const hh = world.h / 2 - 34;
  const scale = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
  if (scale < 0.72) return;
  const x = world.w / 2 + dx / scale;
  const y = world.h / 2 + dy / scale;
  const angle = Math.atan2(drop.y - y, drop.x - x);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = drop.color || "#ffe14a";
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, 6);
  ctx.lineTo(-7, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  const visual = player.r * 1.85;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, visual * 0.72, visual * 0.7, visual * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.hurt > 0) ctx.globalAlpha = Math.sin(performance.now() / 40) > 0 ? 0.4 : 1;
  ctx.rotate(player.angle);
  drawShape(ctx, look.shape, visual, lookHex());
  if (player.muzzle > 0) {
    const nose = player.r * 1.2;
    ctx.fillStyle = "#fff4cc";
    ctx.beginPath();
    ctx.moveTo(nose, 0);
    ctx.lineTo(nose + 11, 3.5);
    ctx.lineTo(nose + 11, -3.5);
    ctx.fill();
  }
  ctx.restore();
}

function draw() {
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.beginPath();
  for (let x = 0; x <= world.w; x += 56) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, world.h);
  }
  for (let y = 0; y <= world.h; y += 56) {
    ctx.moveTo(0, y);
    ctx.lineTo(world.w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(62,224,197,0.22)";
  ctx.strokeRect(10, 10, world.w - 20, world.h - 20);

  if (mode === "menu") {
    player.x = Math.min(world.w * 0.72, world.w - 90);
    player.y = world.h * 0.54;
  }

  particles.forEach((bit) => {
    ctx.globalAlpha = Math.max(0, bit.life / bit.max);
    ctx.fillStyle = bit.color;
    ctx.beginPath();
    ctx.arc(bit.x, bit.y, bit.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  bullets.forEach((bullet) => {
    ctx.fillStyle = bullet.color;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
    ctx.fill();
    if (!bullet.friendly || Math.hypot(bullet.vx, bullet.vy) > 1000) {
      ctx.strokeStyle = bullet.color;
      ctx.lineWidth = bullet.friendly ? 2 : 3;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y);
      ctx.lineTo(bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02);
      ctx.stroke();
    }
  });

  drawRocks();
  npcs.forEach(drawNpc);
  drawDrops();
  drawPlayer();
  drawShield();

  ctx.fillStyle = "#f4f7fb";
  ctx.font = '700 16px "Avenir Next", "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  floaters.forEach((floater) => {
    ctx.globalAlpha = Math.max(0, floater.life / 0.8);
    ctx.fillText(floater.text, floater.x, floater.y);
  });
  ctx.globalAlpha = 1;

  if (mode === "menu") {
    ctx.fillStyle = "rgba(237,241,247,0.75)";
    ctx.font = '600 13px "Avenir Next", "Segoe UI", sans-serif';
    ctx.fillText("You", player.x, player.y + player.r * 1.85 + 18);
  }

  ctx.restore();

  const vignette = ctx.createRadialGradient(world.w / 2, world.h / 2, world.h * 0.2, world.w / 2, world.h / 2, world.h * 0.75);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, world.w, world.h);
  drawDropPing();

  if (banner && (mode === "playing" || mode === "countdown")) {
    ctx.globalAlpha = Math.min(1, banner.life);
    ctx.fillStyle = "#f4f7fb";
    ctx.font = '750 42px "Avenir Next", "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(banner.text, world.w / 2, world.h * 0.22);
    ctx.globalAlpha = 1;
  }

  if (mode === "playing" || mode === "countdown") {
    ctx.strokeStyle = lookHex();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function frame(time) {
  const dt = Math.min(0.033, (time - last) / 1000 || 0);
  last = time;
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  updateJuice(dt);
  if (mode === "playing") updatePlaying(dt);
  else if (mode === "countdown") updateCountdown(dt);
  draw();
  requestAnimationFrame(frame);
}

function equipByKey(key) {
  const index = Number(key) - 1;
  const gun = GUNS[index];
  if (!gun || !owned[gun.id]) return;
  equipped = gun.id;
  updateHud();
  renderHotkeys();
}

window.addEventListener("resize", () => {
  resize();
  clampEntity(player);
  npcs.forEach(clampEntity);
});

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  keys.add(event.key.toLowerCase());
  unlockAudio();
  if (!event.repeat && mode === "playing" && event.key >= "1" && event.key <= "5") equipByKey(event.key);
  if (!event.repeat && mode === "playing") {
    const power = POWERS.find((item) => item.key === event.key.toLowerCase());
    if (power) tryPower(power.id);
  }
  if (!event.repeat && event.key === "Enter") {
    if (mode === "menu") startRun();
    else if (mode === "gameover") showMenu();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
  keys.clear();
  mouse.down = false;
});

window.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = event.clientX - rect.left;
  mouse.y = event.clientY - rect.top;
});

window.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  mouse.down = true;
  unlockAudio();
});

window.addEventListener("mouseup", () => {
  mouse.down = false;
});

canvas.addEventListener("contextmenu", (event) => event.preventDefault());

document.getElementById("start").addEventListener("click", startRun);
document.getElementById("restart").addEventListener("click", showMenu);

resize();
player.x = world.w * 0.72;
player.y = world.h * 0.54;
saveLook();
renderAllLooks();
showMenu();
requestAnimationFrame(frame);
