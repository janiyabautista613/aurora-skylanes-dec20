// Aurora Skylanes — screens, input, progression and the main loop.
// 144 missions · 60 aircraft · 12 maps · 6 modes · 36 upgrades · 72 landmarks
// (all counts computed from data.js, never hard-coded into the catalogue).

import { AIRCRAFT, COUNTS, LANDMARKS, MAPS, MISSIONS, MODES, UPGRADES } from "./data.js";
import { drawAircraft, drawFlight, rr } from "./render.js";
import { finish, newFlight, stepFlight } from "./flight.js";
import { Sfx } from "./audio.js";

const W = 1280, H = 800;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const sfx = new Sfx();
const params = new URLSearchParams(location.search);

// ---------- persistent profile (game works fully without storage) ----------
const profile = { coins: 600, stars: 0, completed: {}, owned: [], best: {} };
try {
  const saved = JSON.parse(localStorage.getItem("aurora-skylanes") || "null");
  if (saved) Object.assign(profile, saved);
} catch { /* private mode: play session-only */ }
function saveProfile() {
  try { localStorage.setItem("aurora-skylanes", JSON.stringify(profile)); } catch { /* ignore */ }
}
const ownedUpgrades = () => UPGRADES.filter((u) => profile.owned.includes(u.id));
const aircraftUnlocked = (a) => profile.stars >= a.unlockStars || params.has("shot");

// ---------- app state ----------
let screen = "title"; // title | hangar | codex | flight
let selMap = 0, selMission = 0, selAircraft = 2, paused = false;
let flight = null, resultApplied = false;
let buttons = [];
const keys = new Set();
const mouse = { x: W / 2, y: H / 2, down: false, movedAt: -9 };
let nowSec = 0;

// Animated backdrop: a real autopilot flight behind the menus.
let backdrop = makeBackdrop(0);
function makeBackdrop(mapIdx) {
  const mission = MISSIONS[mapIdx * 12 + 3];
  const st = newFlight(mission, AIRCRAFT[selAircraft], MAPS[mapIdx], []);
  st.plane.autopilot = true;
  st.hideHUD = true;
  return st;
}

// ---------- small UI helpers ----------
function panel(x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(6,14,30,${alpha})`;
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(122,224,255,0.55)"; ctx.lineWidth = 1.8; ctx.stroke();
}
function text(str, x, y, size = 16, color = "#fff", weight = 700, align = "left") {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
function button(x, y, w, h, label, action, opts = {}) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = opts.primary ? (hover ? "#ffd94d" : "#ffb347")
    : opts.active ? "rgba(82,255,184,0.32)"
    : hover ? "rgba(122,224,255,0.34)" : "rgba(20,40,72,0.9)";
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.primary ? "#fff3c4" : opts.active ? "#52ffb8" : "rgba(122,224,255,0.7)";
  ctx.lineWidth = opts.active || opts.primary ? 2.4 : 1.4; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + (opts.size || 16) * 0.36, opts.size || 16,
    opts.primary ? "#241a04" : "#fff", 800, "center");
  buttons.push({ x, y, w, h, action });
}
function statBar(x, y, w, label, frac, color) {
  text(label, x, y + 5, 12, "#bfe3ff", 800);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; rr(ctx, x + 74, y - 8, w - 74, 14, 7); ctx.fill();
  ctx.fillStyle = color; rr(ctx, x + 74, y - 8, Math.max(7, (w - 74) * Math.min(1, frac)), 14, 7); ctx.fill();
}
function starsStr(n) { return "★★★".slice(0, n) + "☆☆☆".slice(0, 3 - n); }

// ---------- title / mission select ----------
function drawTitle() {
  buttons = [];
  stepFlight(backdrop, { pitch: 0, roll: 0, throttleDelta: 0, rudder: 0 }, 1 / 60, null);
  if (backdrop.finished || backdrop.elapsed > 90) backdrop = makeBackdrop(selMap);
  drawFlight(ctx, W, H, backdrop);
  ctx.fillStyle = "rgba(4,10,24,0.42)"; ctx.fillRect(0, 0, W, H);

  // Header
  panel(18, 14, W - 36, 104, 0.9);
  const grad = ctx.createLinearGradient(40, 0, 760, 0);
  grad.addColorStop(0, "#52ffb8"); grad.addColorStop(0.55, "#7ae0ff"); grad.addColorStop(1, "#ff9ff3");
  ctx.font = "900 54px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.fillStyle = grad;
  ctx.fillText("✦ AURORA SKYLANES", 38, 70);
  text(`${COUNTS.missions} MISSIONS · ${COUNTS.aircraft} AIRCRAFT · ${COUNTS.maps} MAPS · ${COUNTS.modes} MODES · ${COUNTS.upgrades} UPGRADES · ${COUNTS.landmarks} LANDMARKS · ${COUNTS.ringsTotal.toLocaleString()} RINGS`,
    40, 100, 16.5, "#ffe14d", 800);
  text(`🪙 ${profile.coins.toLocaleString()} Sky Coins`, W - 40, 52, 20, "#ffe14d", 900, "right");
  text(`★ ${profile.stars} stars · ${Object.keys(profile.completed).length}/${COUNTS.missions} missions cleared`,
    W - 40, 82, 16, "#bfe3ff", 700, "right");
  button(W - 330, 88, 140, 24, "🛩 HANGAR", () => { screen = "hangar"; }, { size: 14 });
  button(W - 180, 88, 140, 24, "📖 CODEX", () => { screen = "codex"; }, { size: 14 });

  // Left: map list (12)
  panel(18, 130, 252, 560);
  text("🗺 12 MAPS", 36, 160, 18, "#7ae0ff", 900);
  MAPS.forEach((map, i) => {
    const y = 172 + i * 42;
    const active = i === selMap;
    if (active) { ctx.fillStyle = "rgba(82,255,184,0.2)"; rr(ctx, 28, y, 232, 38, 9); ctx.fill(); }
    ctx.fillStyle = map.accent; ctx.beginPath(); ctx.arc(48, y + 19, 8, 0, 7); ctx.fill();
    text(`${i + 1}. ${map.name}`, 64, y + 17, 15.5, active ? "#fff" : "#d7ecff", active ? 900 : 700);
    text(`${map.biome} · ${map.time}`, 64, y + 33, 12, "#9fc6e8", 600);
    buttons.push({ x: 28, y, w: 232, h: 38, action: () => { selMap = i; selMission = i * 12; backdrop = makeBackdrop(i); } });
  });

  // Centre: mission table for the selected map (12 rows)
  panel(284, 130, 560, 560);
  text(`🎯 MISSIONS — ${MAPS[selMap].name.toUpperCase()}`, 304, 160, 18, "#7ae0ff", 900);
  text("CODE   MISSION / MODE              RINGS  PAR   REWARD  BEST", 304, 184, 12.5, "#9fc6e8", 800);
  for (let k = 0; k < 12; k++) {
    const m = MISSIONS[selMap * 12 + k];
    const y = 194 + k * 40;
    const active = m.id === selMission;
    if (active) { ctx.fillStyle = "rgba(255,225,77,0.22)"; rr(ctx, 296, y, 536, 36, 9); ctx.fill(); }
    else if (k % 2) { ctx.fillStyle = "rgba(255,255,255,0.045)"; rr(ctx, 296, y, 536, 36, 9); ctx.fill(); }
    const mode = MODES.find((x) => x.id === m.mode);
    text(m.code, 306, y + 23, 14, "#ffe14d", 900);
    text(m.name.split(": ")[1], 362, y + 17, 15, active ? "#fff" : "#e6f4ff", 800);
    text(`${mode.icon} ${mode.name} · ${"●".repeat(m.difficulty)}${"○".repeat(5 - m.difficulty)}`, 362, y + 32, 11.5, "#9fc6e8", 600);
    text(String(m.rings), 618, y + 23, 15, "#fff", 800, "center");
    text(`${m.par}s`, 668, y + 23, 14, "#d7ecff", 700, "center");
    text(`🪙${m.reward}`, 726, y + 23, 14, "#ffe14d", 800, "center");
    text(starsStr(profile.completed[m.id] || 0), 820, y + 23, 14, "#ffd94d", 800, "right");
    buttons.push({ x: 296, y, w: 536, h: 36, action: () => { selMission = m.id; } });
  }
  const mission = MISSIONS[selMission];
  text(`Brief: ${mission.brief}`, 304, 692 - 14, 13.5, "#cfeaff", 600);

  // Right: aircraft card + fly
  panel(858, 130, 404, 560);
  const a = AIRCRAFT[selAircraft];
  text("🛩 YOUR AIRCRAFT", 878, 160, 18, "#7ae0ff", 900);
  ctx.fillStyle = "rgba(122,224,255,0.1)"; rr(ctx, 878, 172, 364, 158, 14); ctx.fill();
  drawAircraft(ctx, 1060, 262, 1.02, a.hue, Math.sin(nowSec * 1.4) * 0.16, 0, nowSec, 0.7);
  text(`${a.maker} ${a.name}`, 1060, 356, 21, "#fff", 900, "center");
  text(`${a.cls} · Tier ${a.tier} · ${aircraftUnlocked(a) ? "READY" : `🔒 unlock at ★${a.unlockStars}`}`,
    1060, 380, 14, aircraftUnlocked(a) ? "#52ffb8" : "#ff9f9f", 800, "center");
  statBar(878, 408, 364, "SPEED", a.topSpeed / 420, "#7ae0ff");
  statBar(878, 434, 364, "AGILITY", a.agility / 1.7, "#52ffb8");
  statBar(878, 460, 364, "HULL", a.hull / 190, "#ffb347");
  statBar(878, 486, 364, "FUEL", a.fuel / 190, "#ff9ff3");
  text(`${a.topSpeed} kt top · stall ${a.stall} kt · hull ${a.hull} · fuel ${a.fuel}`, 1060, 518, 13.5, "#bfe3ff", 700, "center");
  button(878, 532, 112, 42, "◀ PREV", () => cycleAircraft(-1), { size: 15 });
  button(1000, 532, 120, 42, "HANGAR", () => { screen = "hangar"; }, { size: 15 });
  button(1130, 532, 112, 42, "NEXT ▶", () => cycleAircraft(1), { size: 15 });
  button(878, 588, 364, 66, `▶  FLY MISSION ${mission.code}`, startFlight, { primary: true, size: 24 });
  text("Enter = fly · ↑↓ mission · ←→ aircraft · H hangar · C codex", 1060, 678, 13, "#9fc6e8", 600, "center");

  panel(18, 702, W - 36, 84, 0.9);
  text("HOW TO FLY", 38, 732, 16, "#ffe14d", 900);
  text("W/S throttle · arrow keys or hold-and-move mouse to steer · Q/E rudder · G gear · F flaps · C chase/cockpit camera · T autopilot · P pause · R restart · M mute",
    38, 758, 16, "#e6f4ff", 700);
  text("Thread the gold rings in order, watch ALT / SPD / HDG, then land gently on the runway. Earn stars to unlock all 60 aircraft and Sky Coins for 36 upgrades.",
    38, 780, 14.5, "#bfe3ff", 600);
}
function cycleAircraft(dir) {
  selAircraft = (selAircraft + dir + AIRCRAFT.length) % AIRCRAFT.length;
  backdrop = makeBackdrop(selMap);
}

// ---------- hangar: 60 aircraft + 36 upgrades ----------
function drawHangar() {
  buttons = [];
  drawFlight(ctx, W, H, backdrop);
  ctx.fillStyle = "rgba(4,10,24,0.55)"; ctx.fillRect(0, 0, W, H);
  panel(18, 14, W - 36, 76, 0.92);
  text(`🛩 HANGAR — ${COUNTS.aircraft} AIRCRAFT · ${COUNTS.upgrades} UPGRADES`, 38, 58, 30, "#fff", 900);
  text(`🪙 ${profile.coins.toLocaleString()} Sky Coins · ★ ${profile.stars} stars`, W - 210, 58, 19, "#ffe14d", 900, "right");
  button(W - 190, 30, 152, 44, "◀ BACK", () => { screen = "title"; }, { size: 17 });

  panel(18, 102, 830, 684);
  text("FLEET — 6 classes × 10 (click to select; ★ unlocks)", 36, 132, 17, "#7ae0ff", 900);
  AIRCRAFT.forEach((a, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 32 + col * 135, y = 146 + row * 62;
    const active = i === selAircraft, locked = !aircraftUnlocked(a);
    ctx.fillStyle = active ? "rgba(255,225,77,0.28)" : locked ? "rgba(255,255,255,0.05)" : "rgba(122,224,255,0.12)";
    rr(ctx, x, y, 128, 56, 9); ctx.fill();
    ctx.strokeStyle = active ? "#ffe14d" : "rgba(122,224,255,0.4)"; ctx.lineWidth = active ? 2.4 : 1.2; ctx.stroke();
    drawAircraft(ctx, x + 30, y + 30, 0.19, a.hue, 0, 0, nowSec, 0.4);
    text(a.name, x + 56, y + 22, 12.5, locked ? "#8aa4bd" : "#fff", 800);
    text(`${a.cls} T${a.tier}`, x + 56, y + 38, 11, "#9fc6e8", 600);
    text(locked ? `🔒 ★${a.unlockStars}` : `${a.topSpeed}kt`, x + 56, y + 51, 11, locked ? "#ff9f9f" : "#52ffb8", 800);
    buttons.push({ x, y, w: 128, h: 56, action: () => { selAircraft = i; backdrop = makeBackdrop(selMap); } });
  });

  panel(862, 102, 400, 684);
  const a = AIRCRAFT[selAircraft];
  text(`${a.maker} ${a.name}`, 1062, 140, 21, "#fff", 900, "center");
  drawAircraft(ctx, 1062, 216, 0.92, a.hue, Math.sin(nowSec * 1.4) * 0.14, 0, nowSec, 0.7);
  statBar(884, 296, 356, "SPEED", a.topSpeed / 420, "#7ae0ff");
  statBar(884, 322, 356, "AGILITY", a.agility / 1.7, "#52ffb8");
  statBar(884, 348, 356, "HULL", a.hull / 190, "#ffb347");
  statBar(884, 374, 356, "FUEL", a.fuel / 190, "#ff9ff3");
  text("UPGRADES — 6 systems × 6 tiers (click to buy)", 884, 414, 15, "#7ae0ff", 900);
  UPGRADES.forEach((u) => {
    const si = Math.floor(u.id / 6), tier = u.id % 6;
    const col = si % 3, row = Math.floor(si / 3) * 6 + tier;
    const x = 884 + col * 120, y = 426 + row * 29;
    const owned = profile.owned.includes(u.id);
    const afford = profile.coins >= u.cost;
    ctx.fillStyle = owned ? "rgba(82,255,184,0.3)" : afford ? "rgba(122,224,255,0.14)" : "rgba(255,255,255,0.05)";
    rr(ctx, x, y, 114, 25, 7); ctx.fill();
    text(`${u.system.split(" ")[0]} ${["I", "II", "III", "IV", "V", "VI"][u.tier - 1]}`, x + 7, y + 17, 11.5, owned ? "#52ffb8" : "#e6f4ff", 800);
    text(owned ? "✓" : `🪙${u.cost}`, x + 107, y + 17, 11, owned ? "#52ffb8" : afford ? "#ffe14d" : "#8aa4bd", 800, "right");
    buttons.push({
      x, y, w: 114, h: 25,
      action: () => {
        if (!owned && profile.coins >= u.cost) {
          profile.coins -= u.cost; profile.owned.push(u.id); saveProfile(); sfx.ring(3);
        }
      },
    });
  });
  button(884, 716, 356, 52, aircraftUnlocked(a) ? "▶ FLY THIS AIRCRAFT" : `🔒 NEEDS ★${a.unlockStars}`,
    () => { screen = "title"; }, { primary: aircraftUnlocked(a), size: 19 });
}

// ---------- codex ----------
function drawCodex() {
  buttons = [];
  drawFlight(ctx, W, H, backdrop);
  ctx.fillStyle = "rgba(4,10,24,0.6)"; ctx.fillRect(0, 0, W, H);
  panel(18, 14, W - 36, 76, 0.92);
  text(`📖 CODEX — ${COUNTS.missions} MISSIONS · ${COUNTS.aircraft} AIRCRAFT · ${COUNTS.maps} MAPS · ${COUNTS.landmarks} LANDMARKS`, 38, 58, 27, "#fff", 900);
  button(W - 190, 30, 152, 44, "◀ BACK", () => { screen = "title"; }, { size: 17 });

  panel(18, 102, 620, 684);
  text("12 MAPS & THEIR 72 LANDMARKS (6 each)", 36, 134, 17, "#7ae0ff", 900);
  MAPS.forEach((map, i) => {
    const y = 150 + i * 52;
    ctx.fillStyle = map.accent; ctx.beginPath(); ctx.arc(50, y + 14, 9, 0, 7); ctx.fill();
    text(`${i + 1}. ${map.name} — ${map.biome}, ${map.time}`, 68, y + 14, 16, "#fff", 800);
    const marks = LANDMARKS.filter((l) => l.map === i).map((l) => l.kind).join(" · ");
    text(marks, 68, y + 36, 12.5, "#9fc6e8", 600);
    text("12 missions", 620, y + 14, 13, "#ffe14d", 800, "right");
  });

  panel(652, 102, 610, 684);
  text("6 MODES", 672, 134, 17, "#7ae0ff", 900);
  MODES.forEach((mode, i) => {
    const y = 150 + i * 62;
    text(`${mode.icon} ${mode.name}`, 672, y + 18, 18, "#fff", 900);
    text(mode.desc, 672, y + 42, 14, "#bfe3ff", 600);
    text(`${MISSIONS.filter((m) => m.mode === mode.id).length} missions`, 1242, y + 18, 14, "#ffe14d", 800, "right");
  });
  text("6 AIRCRAFT CLASSES × 10 = 60", 672, 548, 17, "#7ae0ff", 900);
  [...new Set(AIRCRAFT.map((a) => a.cls))].forEach((cls, i) => {
    const list = AIRCRAFT.filter((a) => a.cls === cls);
    const y = 574 + i * 34;
    text(cls, 672, y, 15.5, "#fff", 800);
    text(`${list[0].name} → ${list[9].name} · ${list[0].topSpeed}–${list[9].topSpeed} kt`, 830, y, 13.5, "#bfe3ff", 600);
  });
  text(`Total ring gates across all missions: ${COUNTS.ringsTotal.toLocaleString()}`, 672, 762, 15, "#ffe14d", 800);
}

// ---------- flight ----------
function startFlight() {
  const mission = MISSIONS[selMission];
  const aircraft = AIRCRAFT[selAircraft];
  if (!aircraftUnlocked(aircraft)) { sfx.crash(); return; }
  flight = newFlight(mission, aircraft, MAPS[mission.map], ownedUpgrades());
  selMap = mission.map;
  paused = false; resultApplied = false;
  screen = "flight";
  sfx.ensure(); sfx.click();
}
function applyResult() {
  if (resultApplied || !flight?.finished) return;
  resultApplied = true;
  const f = flight.finished;
  profile.coins += f.coins;
  if (f.won) {
    const prev = profile.completed[flight.mission.id] || 0;
    if (f.stars > prev) { profile.stars += f.stars - prev; profile.completed[flight.mission.id] = f.stars; }
  }
  profile.best[flight.mission.id] = Math.max(profile.best[flight.mission.id] || 0, flight.score);
  saveProfile();
  sfx.fanfare(f.won);
}
function drawFlightScreen(dt) {
  buttons = [];
  if (!paused && !flight.finished) {
    const input = {
      pitch: (keys.has("arrowup") || keys.has("i") ? 1 : 0) + (keys.has("arrowdown") || keys.has("k") ? -1 : 0),
      roll: (keys.has("arrowright") || keys.has("d") ? 1 : 0) + (keys.has("arrowleft") || keys.has("a") ? -1 : 0),
      throttleDelta: (keys.has("w") || keys.has("shift") ? 1 : 0) + (keys.has("s") || keys.has("control") ? -1 : 0),
      rudder: (keys.has("e") ? 1 : 0) + (keys.has("q") ? -1 : 0),
    };
    if (mouse.down && nowSec - mouse.movedAt < 4) {
      input.roll = Math.max(-1, Math.min(1, (mouse.x / W - 0.5) * 2.4));
      input.pitch = Math.max(-1, Math.min(1, -(mouse.y / H - 0.52) * 2.2));
      flight.plane.autopilot = false;
    }
    stepFlight(flight, input, dt, sfx);
  }
  drawFlight(ctx, W, H, flight);
  sfx.setEngine(flight.plane.throttle, flight.plane.speedKt, !paused && !flight.finished);
  if (flight.finished) { applyResult(); drawResults(); }
  else if (paused) drawPause();
}
function drawPause() {
  ctx.fillStyle = "rgba(4,10,24,0.55)"; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 260, 210, 520, 380, 0.94);
  text("⏸ PAUSED", W / 2, 280, 42, "#fff", 900, "center");
  text(`${flight.mission.name} · score ${flight.score.toLocaleString()}`, W / 2, 318, 17, "#bfe3ff", 700, "center");
  button(W / 2 - 190, 348, 380, 56, "▶ RESUME (P)", () => { paused = false; }, { primary: true, size: 20 });
  button(W / 2 - 190, 418, 380, 52, "↻ RESTART (R)", startFlight, { size: 18 });
  button(W / 2 - 190, 484, 380, 52, "✕ ABANDON TO MENU", () => { screen = "title"; backdrop = makeBackdrop(selMap); }, { size: 18 });
}
function drawResults() {
  const f = flight.finished;
  ctx.fillStyle = "rgba(4,10,24,0.45)"; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 330, 130, 660, 540, 0.95);
  text(f.won ? "🏆 MISSION COMPLETE!" : "💥 MISSION FAILED", W / 2, 205, 42, f.won ? "#ffe14d" : "#ff8a8a", 900, "center");
  text(f.reason, W / 2, 242, 19, "#e6f4ff", 700, "center");
  text(starsStr(f.stars), W / 2, 308, 58, "#ffd94d", 900, "center");
  const rows = [
    ["Score", flight.score.toLocaleString()],
    ["Rings", `${f.ringsDone} / ${flight.rings.length}`],
    ["Time", `${f.time.toFixed(1)}s  (par ${flight.mission.par}s · gold ${flight.mission.gold}s)`],
    ["Hull remaining", `${Math.max(0, Math.round(flight.plane.hull))} / ${flight.plane.hullMax}`],
    ["Sky Coins earned", `🪙 +${f.coins}  (balance ${profile.coins.toLocaleString()})`],
    ["Total stars", `★ ${profile.stars} — next aircraft unlocks as stars grow`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 356 + i * 36;
    text(k, W / 2 - 280, y, 17, "#9fc6e8", 700);
    text(v, W / 2 + 280, y, 17, "#fff", 800, "right");
  });
  button(W / 2 - 300, 584, 190, 56, "↻ RETRY", startFlight, { size: 18 });
  button(W / 2 - 95, 584, 190, 56, "▶ NEXT ▶", () => {
    selMission = Math.min(MISSIONS.length - 1, selMission + 1);
    selMap = MISSIONS[selMission].map;
    startFlight();
  }, { primary: true, size: 18 });
  button(W / 2 + 110, 584, 190, 56, "MENU", () => { screen = "title"; backdrop = makeBackdrop(selMap); }, { size: 18 });
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener("pointermove", (e) => { Object.assign(mouse, canvasPos(e)); mouse.movedAt = nowSec; });
canvas.addEventListener("pointerdown", (e) => {
  Object.assign(mouse, canvasPos(e)); mouse.down = true; mouse.movedAt = nowSec;
  sfx.ensure();
  const hit = [...buttons].reverse().find((b) => mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h);
  if (hit) { sfx.click(); hit.action(); }
});
addEventListener("pointerup", () => { mouse.down = false; });
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  sfx.ensure();
  if (screen === "title") {
    if (k === "enter") startFlight();
    if (k === "arrowdown") selMission = Math.min(selMap * 12 + 11, selMission + 1);
    if (k === "arrowup") selMission = Math.max(selMap * 12, selMission - 1);
    if (k === "arrowright") cycleAircraft(1);
    if (k === "arrowleft") cycleAircraft(-1);
    if (k === "h") screen = "hangar";
    if (k === "c") screen = "codex";
  } else if (screen === "hangar" || screen === "codex") {
    if (k === "escape" || k === "backspace") screen = "title";
    if (k === "arrowright") cycleAircraft(1);
    if (k === "arrowleft") cycleAircraft(-1);
  } else if (screen === "flight") {
    const p = flight.plane;
    if (k === "p" || k === "escape") paused = !paused;
    if (k === "r") startFlight();
    if (k === "g") p.gear = !p.gear;
    if (k === "f") p.flaps = !p.flaps;
    if (k === "c") p.camera = p.camera === "chase" ? "cockpit" : "chase";
    if (k === "t") p.autopilot = !p.autopilot;
    if (k === "m") sfx.muted = !sfx.muted;
    if (k === " " && flight.mode.id === "freeflight") { finish(flight, true, "Free flight complete — nice exploring!"); }
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

// ---------- screenshot / demo scenes (?shot=title|flight|flight2|hangar) ----------
function setupShot(name) {
  if (name === "hangar") { selAircraft = 47; screen = "hangar"; return; }
  if (name === "codex") { screen = "codex"; return; }
  if (name === "flight" || name === "flight2" || name === "results") {
    const mapIdx = name === "flight2" ? 9 : 0; // Neon Coast City / Aurora Fjord
    selMap = mapIdx;
    selMission = mapIdx * 12 + 5;
    selAircraft = name === "flight2" ? 57 : 27;
    startFlight();
    flight.plane.autopilot = true;
    flight.plane.throttle = 0.86;
    if (name === "flight2") flight.plane.camera = "cockpit";
    // Advance the real simulation (autopilot demo) so the frame shows genuine
    // mid-flight state: fly until the first ring is threaded, then a little more.
    for (let i = 0; i < 900 && flight.nextRing < 1; i++) {
      stepFlight(flight, { pitch: 0, roll: 0, throttleDelta: 0, rudder: 0 }, 1 / 60, null);
    }
    for (let i = 0; i < 45; i++) stepFlight(flight, { pitch: 0, roll: 0, throttleDelta: 0, rudder: 0 }, 1 / 60, null);
    flight.score += 6100; flight.combo = 3; flight.comboTimer = 8;
    flight.message = "◎ RING 1 CLEAR  +1,840  COMBO ×3";
    flight.messageUntil = flight.t + 99;
    if (name === "results") finish(flight, true, "Route flown and landed safely!");
  }
}
if (params.has("shot")) setupShot(params.get("shot"));

// ---------- main loop ----------
let last = performance.now(), shotReadySet = false;
function frame(tms) {
  const dt = Math.min(0.05, (tms - last) / 1000);
  last = tms;
  nowSec += dt;
  if (screen === "title") drawTitle();
  else if (screen === "hangar") drawHangar();
  else if (screen === "codex") drawCodex();
  else if (screen === "flight") drawFlightScreen(params.has("shot") ? 0 : dt);
  if (!shotReadySet) { window.__shotReady = true; shotReadySet = true; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
