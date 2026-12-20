// Aurora Skylanes — terrain heightfield, course generation and scenery.
// The world is a pure function of (map, seed): no assets, no network.

import { mulberry } from "./data.js";

function hash2(x, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Terrain height in metres at world (x,z). Flattened near the runway (origin strip).
export function terrainHeight(map, seed, x, z) {
  const s = 0.0016;
  let h = smoothNoise(x * s, z * s, seed) * 0.62
        + smoothNoise(x * s * 2.7, z * s * 2.7, seed + 7) * 0.26
        + smoothNoise(x * s * 6.5, z * s * 6.5, seed + 13) * 0.12;
  h = Math.pow(h, 1.35) * 420 * map.amp - 40;
  // Carve a flat airfield pad around the runway at the origin.
  const dx = Math.max(0, Math.abs(x) - 90);
  const dz = Math.max(0, Math.abs(z) - 520);
  const d = Math.hypot(dx, dz);
  const flat = Math.min(1, d / 420);
  const pad = 12;
  return pad + (h - pad) * (flat * flat * (3 - 2 * flat));
}

export const RUNWAY = { x: 0, z0: -420, z1: 420, width: 46, elev: 12, heading: 0 };

// Build a ring course: a sweeping route out from the runway and back,
// each ring with position, radius and the heading you should cross it on.
export function buildCourse(mission) {
  const rnd = mulberry(mission.seed);
  const rings = [];
  let x = 0, z = 700, heading = 0;
  for (let i = 0; i < mission.rings; i++) {
    heading += (rnd() - 0.5) * 1.15;
    const step = 620 + rnd() * 420;
    x += Math.sin(heading) * step;
    z += Math.cos(heading) * step;
    const alt = 170 + rnd() * 330 + Math.sin(i * 1.3) * 60;
    rings.push({ x, z, alt, r: 58 - Math.min(20, mission.difficulty * 3), heading, id: i, passed: false, missed: false });
  }
  return rings;
}

// Deterministic scenery scatter (trees / towers / rocks) in a cell grid,
// so the same hillside always grows the same forest.
export function sceneryInCell(map, seed, cx, cz) {
  const rnd = mulberry((cx * 73856093) ^ (cz * 19349663) ^ seed);
  const items = [];
  const n = Math.floor(rnd() * 5 * map.trees) + (map.city ? 4 : 0);
  for (let i = 0; i < n; i++) {
    const x = cx * 260 + rnd() * 260;
    const z = cz * 260 + rnd() * 260;
    if (Math.abs(x) < 120 && Math.abs(z) < 560) continue; // keep airfield clear
    const h = terrainHeight(map, seed, x, z);
    if (h < map.waterLevel + 2) continue;
    items.push({
      x, z, h,
      kind: map.city ? "tower" : rnd() < 0.82 ? "tree" : "rock",
      size: map.city ? 45 + rnd() * 120 : 14 + rnd() * 22,
      tone: rnd(),
    });
  }
  return items;
}

export function cloudField(seed, count = 46) {
  const rnd = mulberry(seed + 4242);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (rnd() - 0.5) * 9000, z: (rnd() - 0.5) * 9000,
      alt: 620 + rnd() * 520, scale: 130 + rnd() * 320, puffs: 4 + Math.floor(rnd() * 5), seed: rnd() * 100,
    });
  }
  return clouds;
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function compass(headingRad) {
  let deg = Math.round(((headingRad * 180) / Math.PI) % 360);
  if (deg < 0) deg += 360;
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return { deg, point: pts[Math.round(deg / 45) % 8] };
}
