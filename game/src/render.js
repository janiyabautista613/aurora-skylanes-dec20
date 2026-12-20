// Aurora Skylanes — chase/cockpit 3D renderer on Canvas 2D.
// Terrain is a projected heightfield grid; rings, runway, scenery and
// clouds are world objects projected through the same camera.

import { terrainHeight, sceneryInCell, RUNWAY, compass, wrapAngle } from "./world.js";

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
}
function shade(hex, f) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
}

export function makeCamera(plane, W, H) {
  const { heading: hd, pitch } = plane;
  const fwd = [Math.sin(hd) * Math.cos(pitch), Math.sin(pitch), Math.cos(hd) * Math.cos(pitch)];
  const right = [Math.cos(hd), 0, -Math.sin(hd)];
  // up = fwd x right (heading north: (0,0,1) x (1,0,0) = (0,1,0), world up)
  const up = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  const back = plane.camera === "cockpit" ? -4 : 46;
  const lift = plane.camera === "cockpit" ? 3 : 15;
  const cam = [plane.x - fwd[0] * back, plane.y - fwd[1] * back + lift, plane.z - fwd[2] * back];
  const focal = H * 0.92;
  const cosR = Math.cos(-plane.roll * 0.82), sinR = Math.sin(-plane.roll * 0.82);
  return function project(x, y, z) {
    const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2];
    const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
    if (cz < 6) return null;
    const cx = dx * right[0] + dy * right[1] + dz * right[2];
    const cy = dx * up[0] + dy * up[1] + dz * up[2];
    let sx = (cx / cz) * focal, sy = -(cy / cz) * focal;
    const rx = sx * cosR - sy * sinR, ry = sx * sinR + sy * cosR;
    return { x: W / 2 + rx, y: H * 0.46 + ry, z: cz, s: focal / cz };
  };
}

function drawSky(ctx, W, H, state) {
  const { map, plane, t } = state;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, map.sky[0]); g.addColorStop(0.52, map.sky[1]); g.addColorStop(0.78, map.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars on dark maps.
  const dark = ["aurora night", "neon night", "dusk eruption", "violet dawn"].includes(map.time);
  if (dark) {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 150; i++) {
      const sx = ((i * 173.3 - plane.heading * 320) % W + W) % W;
      const sy = (i * 97.7) % (H * 0.5);
      ctx.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun / moon with halo, fixed bearing so it sweeps as you turn.
  const sunBearing = 0.7, rel = wrapAngle(sunBearing - plane.heading);
  if (Math.abs(rel) < 1.5) {
    const sx = W / 2 + Math.tan(rel) * W * 0.55, sy = H * 0.2 - plane.pitch * H * 0.5;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    halo.addColorStop(0, map.sun); halo.addColorStop(0.18, map.sun + "aa"); halo.addColorStop(1, "transparent");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 7); ctx.fill();
    ctx.fillStyle = map.sun; ctx.beginPath(); ctx.arc(sx, sy, dark ? 26 : 34, 0, 7); ctx.fill();
  }
  // Aurora ribbons.
  if (map.aurora) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = H * (0.1 + band * 0.07) + Math.sin(x * 0.006 + t * 0.35 + band * 1.7) * 34 + Math.sin(x * 0.017 - t * 0.2) * 12;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ["rgba(82,255,184,0.5)", "rgba(122,224,255,0.4)", "rgba(200,140,255,0.35)"][band];
      ctx.lineWidth = 26 - band * 6; ctx.lineCap = "round"; ctx.stroke();
    }
  }
  // Distant mountain silhouette.
  ctx.beginPath(); ctx.moveTo(0, H * 0.52);
  for (let x = 0; x <= W; x += 32) {
    const a = plane.heading + (x / W - 0.5) * 1.6;
    const y = H * 0.52 - (Math.abs(Math.sin(a * 7.3)) * 70 + Math.abs(Math.sin(a * 17.1)) * 38) * map.amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.52); ctx.closePath();
  ctx.fillStyle = mix(map.mid, map.fog, 0.55); ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
}

function terrainColor(map, h, slope, dist) {
  let c;
  if (h < map.waterLevel) c = map.water;
  else if (h < map.waterLevel + 16) c = map.low;
  else if (h < 150) c = mix(map.low, map.mid, (h - map.waterLevel) / 150);
  else if (h < 300) c = mix(map.mid, map.high, (h - 150) / 150);
  else c = mix(map.high, map.peak, Math.min(1, (h - 300) / 220));
  if (map.lava && h > 330) c = "#ff6b35";
  const lit = 0.82 + Math.max(-0.25, Math.min(0.3, slope * 0.012));
  const fogT = Math.min(0.82, Math.max(0, (dist - 900) / 3400));
  // shade() needs hex; convert mixed rgb back through a canvas-free path:
  if (c.startsWith("#")) return mix(shadeToHex(c, lit), map.fog, fogT);
  return c;
}
function shadeToHex(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const p = (v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, "0");
  return `#${p(r)}${p(g)}${p(b)}`;
}

function drawTerrain(ctx, W, H, state, project) {
  const { map, plane, mission } = state;
  const seed = mission.seed;
  const STEP = 170, LAT = 13, FWD = 24;
  const sinH = Math.sin(plane.heading), cosH = Math.cos(plane.heading);
  const pts = [];
  for (let j = 0; j <= FWD; j++) {
    pts.push([]);
    for (let i = -LAT; i <= LAT; i++) {
      const fwdD = -340 + j * STEP, latD = i * STEP;
      const wx = plane.x + sinH * fwdD + cosH * latD;
      const wz = plane.z + cosH * fwdD - sinH * latD;
      const h = terrainHeight(map, seed, wx, wz);
      const drawH = Math.max(h, map.waterLevel);
      pts[j].push({ p: project(wx, drawH, wz), h, dist: Math.hypot(fwdD, latD), wx, wz });
    }
  }
  // Far rows first (painter's algorithm).
  for (let j = FWD - 1; j >= 0; j--) {
    for (let i = 0; i < LAT * 2; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const avgH = (a.h + b.h + c.h + d.h) / 4;
      const slope = (d.h - a.h) / STEP * 10;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath();
      ctx.fillStyle = terrainColor(map, avgH, slope, (a.dist + c.dist) / 2);
      ctx.fill();
      // Field/contour detail so the ground reads as recognisable terrain.
      if (((i * 7 + j * 13) % 5) === 0 && avgH >= map.waterLevel) {
        ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
      }
      ctx.strokeStyle = "rgba(10,30,25,0.14)"; ctx.lineWidth = 1; ctx.stroke();
      if (avgH < map.waterLevel && (i + j) % 3 === 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.stroke();
      }
    }
  }
}

function drawRunway(ctx, state, project) {
  const { t } = state;
  const hw = RUNWAY.width / 2;
  const corners = [[-hw, RUNWAY.z0], [hw, RUNWAY.z0], [hw, RUNWAY.z1], [-hw, RUNWAY.z1]]
    .map(([x, z]) => project(x, RUNWAY.elev + 0.6, z));
  if (corners.some((p) => !p)) {
    // Still draw whichever end is visible via segmented strips below.
  } else {
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fillStyle = "#2b2f36"; ctx.fill();
    ctx.strokeStyle = "#f5f7fa"; ctx.lineWidth = 2; ctx.stroke();
  }
  // Centreline dashes, threshold bars and edge lights, segment by segment.
  for (let z = RUNWAY.z0 + 30; z < RUNWAY.z1 - 20; z += 64) {
    const a = project(0, RUNWAY.elev + 1, z), b = project(0, RUNWAY.elev + 1, z + 34);
    if (a && b) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, a.s * 3.2);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 84) {
    for (const side of [-hw - 4, hw + 4]) {
      const p = project(side, RUNWAY.elev + 2, z);
      if (!p) continue;
      const blink = Math.sin(t * 4 - z * 0.02) > 0;
      ctx.fillStyle = blink ? "#ffe14d" : "#c8a83d";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.s * 2.4), 0, 7); ctx.fill();
    }
  }
  // Approach light gantry ahead of the threshold.
  for (let i = 1; i <= 5; i++) {
    const p = project(0, RUNWAY.elev + 3, RUNWAY.z0 - i * 90);
    if (p) { ctx.fillStyle = "#7ae0ff"; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 3), 0, 7); ctx.fill(); }
  }
}

function drawScenery(ctx, state, project) {
  const { map, plane, mission, t } = state;
  const items = [];
  const ccx = Math.floor(plane.x / 260), ccz = Math.floor(plane.z / 260);
  for (let dz = -2; dz <= 9; dz++) for (let dx = -7; dx <= 7; dx++) {
    const cx = ccx + dx, cz = ccz + dz;
    for (const it of sceneryInCell(map, mission.seed, cx, cz)) {
      const d = Math.hypot(it.x - plane.x, it.z - plane.z);
      if (d < 2600) items.push({ ...it, d });
    }
  }
  items.sort((a, b) => b.d - a.d);
  for (const it of items.slice(0, 260)) {
    const base = project(it.x, it.h, it.z);
    const top = project(it.x, it.h + it.size, it.z);
    if (!base || !top) continue;
    const w = Math.max(1.5, base.s * it.size * 0.42);
    if (it.kind === "tree") {
      ctx.fillStyle = shade(map.mid, 0.55 + it.tone * 0.4);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(base.x - w / 2, base.y); ctx.lineTo(base.x + w / 2, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(map.low, 0.8);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + (base.y - top.y) * 0.45);
      ctx.lineTo(base.x - w * 0.38, base.y); ctx.lineTo(base.x + w * 0.38, base.y);
      ctx.closePath(); ctx.fill();
    } else if (it.kind === "tower") {
      ctx.fillStyle = shade(map.mid, 0.7 + it.tone * 0.5);
      ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
      ctx.fillStyle = it.tone > 0.5 ? "#ff4dd2" : "#4dc3ff";
      const rows = Math.min(9, Math.floor(it.size / 16));
      for (let r = 0; r < rows; r++) {
        if ((r * 7 + Math.floor(it.tone * 20)) % 3 === 0) continue;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(base.x - w * 0.32, top.y + 4 + r * ((base.y - top.y) / rows), w * 0.2, 2.4);
        ctx.fillRect(base.x + w * 0.12, top.y + 4 + r * ((base.y - top.y) / rows), w * 0.2, 2.4);
      }
      ctx.globalAlpha = 1;
      if (Math.sin(t * 3 + it.tone * 9) > 0.4) { ctx.fillStyle = "#ff4757"; ctx.beginPath(); ctx.arc(top.x, top.y - 3, 2.6, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = shade(map.high, 0.75);
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + w / 2, base.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawClouds(ctx, state, project) {
  const { clouds, plane } = state;
  const sorted = [...clouds].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const c of sorted) {
    const p = project(c.x, c.alt, c.z);
    if (!p || p.z > 7000) continue;
    const w = c.scale * p.s;
    if (w < 8) continue;
    ctx.fillStyle = state.map.time.includes("night") || state.map.time.includes("dusk")
      ? "rgba(200,205,235,0.62)" : "rgba(255,255,255,0.85)";
    for (let i = 0; i < c.puffs; i++) {
      const ox = Math.sin(c.seed + i * 2.4) * w * 0.42;
      const oy = Math.cos(c.seed * 2 + i * 1.9) * w * 0.07;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, w * (0.3 - i * 0.018), w * 0.13, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(190,210,235,0.5)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.08, w * 0.5, w * 0.09, 0, 0, 7); ctx.fill();
  }
}

function drawRings(ctx, state, project) {
  const { rings, nextRing, t, map } = state;
  const order = [...rings].sort((a, b) =>
    Math.hypot(b.x - state.plane.x, b.z - state.plane.z) - Math.hypot(a.x - state.plane.x, a.z - state.plane.z));
  for (const ring of order) {
    const isNext = ring.id === nextRing;
    const right = [Math.cos(ring.heading), 0, -Math.sin(ring.heading)];
    ctx.beginPath();
    let started = false, centre = null;
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const px = ring.x + right[0] * Math.cos(a) * ring.r;
      const pz = ring.z + right[2] * Math.cos(a) * ring.r;
      const py = ring.alt + Math.sin(a) * ring.r;
      const p = project(px, py, pz);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      if (i === 0) centre = project(ring.x, ring.alt, ring.z);
    }
    const pulse = isNext ? 0.75 + Math.sin(t * 5) * 0.25 : 1;
    ctx.strokeStyle = ring.passed ? "rgba(82,255,150,0.9)" : isNext ? `rgba(255,225,77,${pulse})` : "rgba(122,224,255,0.55)";
    ctx.lineWidth = isNext ? 7 : 4;
    ctx.shadowColor = isNext ? "#ffe14d" : map.accent;
    ctx.shadowBlur = isNext ? 22 : 8;
    ctx.stroke(); ctx.shadowBlur = 0;
    if (centre && isNext) {
      // Light beam + bouncing chevron so the target reads at a glance.
      const ground = project(ring.x, Math.max(0, ring.alt - 260), ring.z);
      if (ground) {
        ctx.strokeStyle = "rgba(255,225,77,0.35)"; ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(ground.x, ground.y); ctx.stroke(); ctx.setLineDash([]);
      }
      const bob = Math.sin(t * 4) * 8;
      ctx.fillStyle = "#ffe14d";
      ctx.beginPath();
      ctx.moveTo(centre.x - 16, centre.y - ring.r * centre.s - 34 + bob);
      ctx.lineTo(centre.x + 16, centre.y - ring.r * centre.s - 34 + bob);
      ctx.lineTo(centre.x, centre.y - ring.r * centre.s - 12 + bob);
      ctx.closePath(); ctx.fill();
      const dist = Math.round(Math.hypot(ring.x - state.plane.x, ring.z - state.plane.z));
      ctx.font = "700 17px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.lineWidth = 4;
      const label = `RING ${ring.id + 1} · ${dist} m`;
      ctx.strokeText(label, centre.x, centre.y - ring.r * centre.s - 44 + bob);
      ctx.fillText(label, centre.x, centre.y - ring.r * centre.s - 44 + bob);
    }
  }
}

// Detailed chase-view aircraft, drawn entirely in code. hue = livery.
export function drawAircraft(ctx, x, y, scale, hue, bank, pitchVis, t, throttle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.9);
  ctx.scale(scale, scale * (1 - Math.abs(pitchVis) * 0.12));
  const body = `hsl(${hue} 72% 52%)`, dark = `hsl(${hue} 70% 34%)`, light = `hsl(${hue} 85% 72%)`;
  // Contrail / exhaust shimmer
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 118, 26);
    ctx.quadraticCurveTo(side * 132, 74, side * (126 + Math.sin(t * 9 + side) * 5), 128);
    ctx.stroke();
  }
  // Main wings with aileron split and tip lights
  for (const side of [-1, 1]) {
    const wg = ctx.createLinearGradient(0, 0, side * 128, 0);
    wg.addColorStop(0, light); wg.addColorStop(0.55, body); wg.addColorStop(1, dark);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(side * 10, -16); ctx.lineTo(side * 126, 12); ctx.lineTo(side * 130, 30);
    ctx.lineTo(side * 14, 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(10,20,40,0.35)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(Math.min(side * 44, side * 112), 8, Math.abs(112 - 44), 5);
    ctx.fillStyle = side < 0 ? "#ff4757" : "#2ee66b";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * 128, 22, 5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    // Engine pods
    ctx.fillStyle = dark; rr(ctx, side * 62 - 11, -4, 22, 40, 9); ctx.fill();
    ctx.fillStyle = "#1b2432"; ctx.beginPath(); ctx.ellipse(side * 62, 34, 8, 5, 0, 0, 7); ctx.fill();
    if (throttle > 0.55) {
      ctx.fillStyle = `rgba(255,${150 + Math.sin(t * 30) * 40 | 0},60,0.75)`;
      ctx.beginPath(); ctx.moveTo(side * 62 - 6, 38); ctx.lineTo(side * 62 + 6, 38);
      ctx.lineTo(side * 62, 38 + throttle * 30); ctx.closePath(); ctx.fill();
    }
  }
  // Tailplane + fin
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-46, 66); ctx.lineTo(46, 66); ctx.lineTo(38, 80); ctx.lineTo(-38, 80); ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-6, 44); ctx.lineTo(0, 18); ctx.lineTo(7, 44); ctx.lineTo(5, 76); ctx.lineTo(-5, 76); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "800 13px system-ui"; ctx.textAlign = "center"; ctx.fillText("✦", 0, 62);
  // Fuselage
  const fg = ctx.createLinearGradient(-20, 0, 20, 0);
  fg.addColorStop(0, dark); fg.addColorStop(0.5, light); fg.addColorStop(1, dark);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(19, -70, 17, -10);
  ctx.quadraticCurveTo(15, 44, 7, 78);
  ctx.lineTo(-7, 78);
  ctx.quadraticCurveTo(-15, 44, -17, -10);
  ctx.quadraticCurveTo(-19, -70, 0, -96);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(10,20,40,0.4)"; ctx.lineWidth = 2; ctx.stroke();
  // Stripe + canopy + nose
  ctx.fillStyle = "#ffffff"; ctx.fillRect(-16, 18, 32, 7);
  const cg = ctx.createLinearGradient(0, -78, 0, -28);
  cg.addColorStop(0, "#cfeeff"); cg.addColorStop(0.5, "#3a7ab8"); cg.addColorStop(1, "#16324f");
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.ellipse(0, -52, 11, 27, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(-3, -58, 4, 15, -0.25, 0, 7); ctx.stroke();
  // Propeller blur disc at the nose
  ctx.fillStyle = "rgba(220,235,255,0.28)";
  ctx.beginPath(); ctx.ellipse(0, -97, 44, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -97, 44, 7, 0, 0, 7); ctx.stroke();
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, min, max, unit, color) {
  ctx.save();
  ctx.fillStyle = "rgba(8,16,32,0.88)";
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? "#fff" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = "#ffe14d"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "800 19px system-ui"; ctx.fillText(String(Math.round(value)), x, y + r * 0.52);
  ctx.font = "700 10px system-ui"; ctx.fillStyle = color;
  ctx.fillText(`${label} ${unit}`, x, y + r * 0.52 + 14);
  ctx.restore();
}

export function drawHUD(ctx, W, H, state) {
  const { plane, mission, map, score, timeLeft, rings, nextRing, combo } = state;
  const comp = compass(plane.heading);
  const altFt = Math.max(0, Math.round((plane.y - RUNWAY.elev) * 3.281));
  // Top mission bar
  ctx.fillStyle = "rgba(6,14,30,0.82)"; rr(ctx, 14, 12, W - 28, 58, 14); ctx.fill();
  ctx.strokeStyle = map.accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left"; ctx.fillStyle = "#fff";
  ctx.font = "800 21px system-ui";
  ctx.fillText(`✦ ${mission.name}`, 30, 38);
  ctx.font = "600 14px system-ui"; ctx.fillStyle = "#bfe3ff";
  ctx.fillText(`${state.aircraft.name} · ${map.biome} · ${map.time}`, 30, 59);
  ctx.textAlign = "right";
  ctx.font = "800 24px system-ui"; ctx.fillStyle = "#ffe14d";
  ctx.fillText(`SCORE ${score.toLocaleString()}`, W - 30, 38);
  ctx.font = "700 15px system-ui"; ctx.fillStyle = timeLeft < 20 && state.mode.id !== "freeflight" ? "#ff6b6b" : "#bfe3ff";
  const clock = state.mode.id === "freeflight" ? "FREE FLIGHT" : `⏱ ${Math.max(0, Math.ceil(timeLeft))}s`;
  ctx.fillText(`${clock}   ◎ RINGS ${rings.filter((r) => r.passed).length}/${rings.length}${combo > 1 ? `   COMBO ×${combo}` : ""}`, W - 30, 59);
  // Big ALT / SPD / HDG readouts, centre-top under the bar
  const readouts = [
    ["ALT", `${altFt.toLocaleString()} ft`], ["SPD", `${Math.round(plane.speedKt)} kt`],
    ["HDG", `${String(comp.deg).padStart(3, "0")}° ${comp.point}`],
    ["V/S", `${plane.vs >= 0 ? "+" : ""}${Math.round(plane.vs * 197)} fpm`],
  ];
  readouts.forEach(([label, val], i) => {
    const x = W / 2 - 252 + i * 130;
    ctx.fillStyle = "rgba(6,14,30,0.78)"; rr(ctx, x, 80, 122, 52, 10); ctx.fill();
    ctx.strokeStyle = "rgba(122,224,255,0.7)"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#7ae0ff"; ctx.font = "800 12px system-ui";
    ctx.fillText(label, x + 61, 99);
    ctx.fillStyle = "#fff"; ctx.font = "800 21px system-ui"; ctx.fillText(val, x + 61, 124);
  });
  // Lit instrument gauges, lower left
  gauge(ctx, 86, H - 196, 62, "AIRSPEED", plane.speedKt, 0, 360, "kt", "#7ae0ff");
  gauge(ctx, 216, H - 196, 62, "ALTITUDE", altFt / 100, 0, 40, "×100ft", "#52ffb8");
  // Artificial horizon
  ctx.save();
  ctx.beginPath(); ctx.arc(346, H - 196, 62, 0, 7); ctx.clip();
  ctx.translate(346, H - 196); ctx.rotate(-plane.roll);
  ctx.fillStyle = "#3a8ad8"; ctx.fillRect(-90, -90 + plane.pitch * 90, 180, 90);
  ctx.fillStyle = "#8a5a34"; ctx.fillRect(-90, plane.pitch * 90, 180, 90);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-90, plane.pitch * 90); ctx.lineTo(90, plane.pitch * 90); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(346, H - 196, 62, 0, 7); ctx.stroke();
  ctx.strokeStyle = "#ffe14d"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(316, H - 196); ctx.lineTo(338, H - 196); ctx.moveTo(354, H - 196); ctx.lineTo(376, H - 196); ctx.stroke();
  ctx.fillStyle = "#ffd94d"; ctx.font = "700 10px system-ui"; ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", 346, H - 196 + 46);
  // Bottom systems panel
  ctx.fillStyle = "rgba(6,14,30,0.86)"; rr(ctx, 14, H - 118, 560, 104, 14); ctx.fill();
  ctx.strokeStyle = "rgba(122,224,255,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  const bars = [
    ["THROTTLE", plane.throttle, "#ffb347"], ["FUEL", plane.fuel / plane.fuelMax, "#52ffb8"],
    ["HULL", plane.hull / plane.hullMax, plane.hull < 30 ? "#ff4757" : "#7ae0ff"],
  ];
  bars.forEach(([label, frac, color], i) => {
    const y = H - 96 + i * 30;
    ctx.textAlign = "left"; ctx.fillStyle = "#bfe3ff"; ctx.font = "800 13px system-ui";
    ctx.fillText(label, 30, y + 5);
    ctx.fillStyle = "rgba(255,255,255,0.14)"; rr(ctx, 128, y - 9, 300, 17, 8); ctx.fill();
    ctx.fillStyle = color; rr(ctx, 128, y - 9, Math.max(8, 300 * Math.max(0, Math.min(1, frac))), 17, 8); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 14px system-ui";
    ctx.fillText(`${Math.round(frac * 100)}%`, 440, y + 5);
  });
  ctx.font = "800 14px system-ui"; ctx.textAlign = "left";
  ctx.fillStyle = plane.gear ? "#52ffb8" : "rgba(255,255,255,0.4)";
  ctx.fillText(plane.gear ? "● GEAR DOWN" : "○ GEAR UP", 492, H - 92);
  ctx.fillStyle = plane.flaps ? "#ffe14d" : "rgba(255,255,255,0.4)";
  ctx.fillText(plane.flaps ? "● FLAPS" : "○ FLAPS", 492, H - 62);
  ctx.fillStyle = plane.autopilot ? "#ff9ff3" : "rgba(255,255,255,0.4)";
  ctx.fillText(plane.autopilot ? "● AUTOPILOT" : "○ AUTOPILOT", 492, H - 32);
  // Compass tape + minimap, right side
  drawCompassTape(ctx, W, plane);
  drawMinimap(ctx, W, H, state);
  // Stall / warning banner
  if (plane.speedKt < state.aircraft.stall && plane.y > RUNWAY.elev + 30) {
    ctx.fillStyle = "rgba(200,30,40,0.9)"; rr(ctx, W / 2 - 130, 146, 260, 40, 10); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("⚠ STALL — NOSE DOWN", W / 2, 174);
  }
  if (state.message && state.t < state.messageUntil) {
    ctx.font = "900 34px system-ui"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.65)"; ctx.lineWidth = 7;
    ctx.strokeText(state.message, W / 2, 226);
    ctx.fillStyle = "#ffe14d"; ctx.fillText(state.message, W / 2, 226);
  }
  // Next-ring direction arrow at screen centre
  const ring = rings[nextRing];
  if (ring) {
    const bearing = Math.atan2(ring.x - plane.x, ring.z - plane.z);
    const rel = wrapAngle(bearing - plane.heading);
    ctx.save(); ctx.translate(W / 2, 196); ctx.rotate(rel);
    ctx.fillStyle = "#ffe14d"; ctx.shadowColor = "#ffe14d"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 8); ctx.lineTo(0, 2); ctx.lineTo(-11, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "rgba(6,14,30,0.82)"; rr(ctx, W / 2 - 330, H - 30, 660, 24, 12); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "600 13px system-ui"; ctx.textAlign = "center";
  ctx.fillText("W/S throttle · ←→↑↓ / mouse steer · Q/E rudder · G gear · F flaps · C camera · T autopilot · P pause", W / 2, H - 13);
}

function drawCompassTape(ctx, W, plane) {
  const x0 = W - 330, y = 86, w = 316;
  ctx.fillStyle = "rgba(6,14,30,0.82)"; rr(ctx, x0, y, w, 44, 10); ctx.fill();
  ctx.strokeStyle = "rgba(122,224,255,0.7)"; ctx.stroke();
  const deg = ((plane.heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.save(); ctx.beginPath(); rr(ctx, x0 + 4, y + 4, w - 8, 36, 8); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((Math.round((deg + d) / 15) * 15) % 360 + 360) % 360;
    const x = x0 + w / 2 + (hd - deg + (hd - deg > 180 ? -360 : hd - deg < -180 ? 360 : 0)) * 2.4;
    const label = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" }[hd] || String(hd);
    ctx.fillStyle = hd % 90 === 0 ? "#ffe14d" : "#bfe3ff";
    ctx.font = hd % 90 === 0 ? "900 18px system-ui" : "700 13px system-ui";
    ctx.fillText(label, x, y + 29);
  }
  ctx.restore();
  ctx.fillStyle = "#ff4757";
  ctx.beginPath(); ctx.moveTo(x0 + w / 2 - 7, y + 2); ctx.lineTo(x0 + w / 2 + 7, y + 2); ctx.lineTo(x0 + w / 2, y + 13); ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, W, H, state) {
  const { plane, rings, nextRing, map } = state;
  const cx = W - 172, cy = H - 196, r = 118;
  ctx.fillStyle = "rgba(6,20,36,0.88)"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = map.accent; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, 7); ctx.clip();
  // Range rings + sweep
  ctx.strokeStyle = "rgba(122,224,255,0.25)"; ctx.lineWidth = 1;
  for (const rr2 of [40, 80]) { ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, 7); ctx.stroke(); }
  const sweep = state.t * 1.4;
  ctx.strokeStyle = "rgba(82,255,184,0.7)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * r, cy + Math.sin(sweep) * r); ctx.stroke();
  const scale = r / 3200;
  const plot = (wx, wz) => {
    const dx = (wx - plane.x) * scale, dz = (wz - plane.z) * scale;
    const c = Math.cos(-plane.heading), s = Math.sin(-plane.heading);
    return [cx + dx * c - dz * s, cy - (dx * s + dz * c)];
  };
  // Runway
  const [rx1, ry1] = plot(0, RUNWAY.z0), [rx2, ry2] = plot(0, RUNWAY.z1);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
  rings.forEach((ring, i) => {
    const [x, y] = plot(ring.x, ring.z);
    ctx.fillStyle = ring.passed ? "#52ffb8" : i === nextRing ? "#ffe14d" : "#7ae0ff";
    ctx.beginPath(); ctx.arc(x, y, i === nextRing ? 7 : 4.5, 0, 7); ctx.fill();
    if (i === nextRing) { ctx.strokeStyle = "#ffe14d"; ctx.beginPath(); ctx.arc(x, y, 12 + Math.sin(state.t * 5) * 3, 0, 7); ctx.stroke(); }
  });
  // Own ship
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 7, cy + 8); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx - 7, cy + 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#bfe3ff"; ctx.font = "800 12px system-ui"; ctx.textAlign = "center";
  ctx.fillText("NAV MAP", cx, cy + r + 18);
}

export function drawFlight(ctx, W, H, state) {
  const project = makeCamera(state.plane, W, H);
  drawSky(ctx, W, H, state);
  drawTerrain(ctx, W, H, state, project);
  drawRunway(ctx, state, project);
  drawScenery(ctx, state, project);
  drawRings(ctx, state, project);
  drawClouds(ctx, state, project);
  // Speed streaks
  if (state.plane.speedKt > 190) {
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + state.t * 0.7;
      const r0 = 300 + ((i * 53 + state.t * 700) % 260);
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H * 0.46 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r0 + 46), H * 0.46 + Math.sin(a) * (r0 + 46) * 0.62);
      ctx.stroke();
    }
  }
  if (state.plane.camera === "chase") {
    // Soft shadow blob under the aircraft when low.
    drawAircraft(ctx, W / 2, H * 0.66 - state.plane.pitch * 60, 1.28, state.aircraft.hue,
      state.plane.roll, state.plane.pitch, state.t, state.plane.throttle);
  } else {
    // Cockpit: nose, canopy frame and glareshield.
    ctx.fillStyle = `hsl(${state.aircraft.hue} 65% 40%)`;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 130, H); ctx.quadraticCurveTo(W / 2 - 60, H * 0.74, W / 2, H * 0.72);
    ctx.quadraticCurveTo(W / 2 + 60, H * 0.74, W / 2 + 130, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(220,235,255,0.3)";
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.72, 120, 16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(10,16,28,0.9)"; ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(0, H); ctx.quadraticCurveTo(W * 0.16, H * 0.42, W * 0.3, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W, H); ctx.quadraticCurveTo(W * 0.84, H * 0.42, W * 0.7, 0); ctx.stroke();
    ctx.fillStyle = "rgba(8,14,26,0.96)"; rr(ctx, W * 0.405, H - 92, W * 0.23, 92, 18); ctx.fill();
    ctx.strokeStyle = state.map.accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#52ffb8"; ctx.font = "800 14px system-ui"; ctx.textAlign = "center";
    ctx.fillText("✦ AURORA AVIONICS ✦", W / 2, H - 62);
    ctx.fillStyle = "#bfe3ff"; ctx.font = "600 13px system-ui";
    ctx.fillText(`${state.aircraft.name} · gear ${state.plane.gear ? "DOWN" : "UP"} · flaps ${state.plane.flaps ? "SET" : "CLEAN"}`, W / 2, H - 40);
    ctx.fillText("COCKPIT VIEW · C FOR CHASE", W / 2, H - 18);
  }
  if (!state.hideHUD) drawHUD(ctx, W, H, state);
}
