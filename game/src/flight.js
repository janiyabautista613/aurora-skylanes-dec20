// Aurora Skylanes — flight model, objectives, scoring and win/loss rules.

import { MODES } from "./data.js";
import { buildCourse, cloudField, terrainHeight, wrapAngle, RUNWAY } from "./world.js";

export function newFlight(mission, aircraft, map, upgrades = []) {
  const engineBoost = 1 + upgrades.filter((u) => u.system === "Engine").length * 0.06;
  const hullBonus = upgrades.filter((u) => u.system === "Airframe").length * 12;
  const fuelBonus = 1 + upgrades.filter((u) => u.system === "Fuel Tank").length * 0.15;
  const rings = buildCourse(mission);
  const landing = mission.mode === "landing";
  const plane = {
    x: 0, z: landing ? -2600 : -150, y: landing ? 320 : 300,
    heading: 0, pitch: 0.02, roll: 0,
    speedKt: landing ? 105 : 165, throttle: landing ? 0.42 : 0.78,
    fuel: aircraft.fuel * fuelBonus, fuelMax: aircraft.fuel * fuelBonus,
    hull: aircraft.hull + hullBonus, hullMax: aircraft.hull + hullBonus,
    gear: landing, flaps: landing, camera: "chase", autopilot: false, vs: 0,
  };
  if (!landing && rings[0]) {
    // Start airborne, already pointed at the first ring: instant action.
    plane.heading = Math.atan2(rings[0].x - plane.x, rings[0].z - plane.z);
    plane.y = Math.max(240, rings[0].alt - 40);
  }
  return {
    mission, aircraft, map, mode: MODES.find((m) => m.id === mission.mode),
    plane, rings, nextRing: 0, clouds: cloudField(mission.seed),
    score: 0, combo: 1, comboTimer: 0, elapsed: 0,
    timeLeft: mission.mode === "ringrush" ? 75 : mission.par + 45,
    t: 0, message: "", messageUntil: 0, finished: null, landed: false,
    engineBoost, ringFlash: 0,
  };
}

function say(state, msg) {
  state.message = msg;
  state.messageUntil = state.t + 2.4;
}

// input: {pitch, roll, throttleDelta, rudder} each -1..1 (throttleDelta per second)
export function stepFlight(state, input, dt, sfx) {
  if (state.finished) return;
  const { plane, aircraft, mission, map } = state;
  state.t += dt;
  state.elapsed += dt;
  if (state.mode.id !== "freeflight") state.timeLeft -= dt;
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 1; }

  let pitchIn = input.pitch, rollIn = input.roll;
  if (plane.autopilot) {
    const target = state.rings[state.nextRing];
    const tx = target ? target.x : 0, tz = target ? target.z : 0;
    const tAlt = target ? target.alt : 180;
    const bearing = Math.atan2(tx - plane.x, tz - plane.z);
    rollIn = Math.max(-1, Math.min(1, wrapAngle(bearing - plane.heading) * 1.6));
    pitchIn = Math.max(-0.62, Math.min(0.62, (tAlt - plane.y) / 260));
    plane.throttle += ((target ? 0.82 : 0.45) - plane.throttle) * dt;
  }
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt * 0.55));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.55);

  const targetRoll = rollIn * 1.05;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2);
  plane.pitch += (pitchIn * 0.42 - plane.pitch) * Math.min(1, dt * 2.4);
  plane.heading += plane.roll * aircraft.agility * dt * 0.62 + input.rudder * dt * 0.35;

  const topKt = aircraft.topSpeed * state.engineBoost * (mission.mode === "cargo" ? 0.88 : 1);
  const targetKt = 42 + plane.throttle * (topKt - 42) - Math.sin(plane.pitch) * 95 - (plane.gear ? 14 : 0) - (plane.flaps ? 10 : 0);
  plane.speedKt += (targetKt - plane.speedKt) * Math.min(1, dt * 0.55);
  if (plane.speedKt < aircraft.stall) plane.pitch -= dt * 0.55; // stall drops the nose

  const vel = plane.speedKt * 0.514; // m/s
  plane.x += Math.sin(plane.heading) * Math.cos(plane.pitch) * vel * dt;
  plane.z += Math.cos(plane.heading) * Math.cos(plane.pitch) * vel * dt;
  plane.vs = Math.sin(plane.pitch) * vel;
  plane.y += plane.vs * dt;
  plane.y = Math.min(plane.y, 1600);
  state.score += Math.round(dt * plane.speedKt * 0.06);

  // Ring capture (generous sphere: threading near the centre counts).
  const ring = state.rings[state.nextRing];
  if (ring) {
    const d = Math.hypot(ring.x - plane.x, ring.alt - plane.y, ring.z - plane.z);
    if (d < ring.r + 14) {
      ring.passed = true;
      state.nextRing++;
      state.combo = Math.min(8, state.combo + (state.comboTimer > 0 ? 1 : 0));
      state.comboTimer = 9;
      const gained = 500 * state.combo + Math.round(plane.speedKt);
      state.score += gained;
      if (state.mode.id === "ringrush") state.timeLeft += 9;
      say(state, `◎ RING ${ring.id + 1}  +${gained.toLocaleString()}${state.combo > 1 ? `  COMBO ×${state.combo}` : ""}`);
      sfx?.ring(state.combo);
      if (state.nextRing >= state.rings.length) {
        if (state.mode.id === "campaign" || state.mode.id === "cargo") {
          say(state, "ALL RINGS CLEAR — LAND ON THE RUNWAY ▽");
          plane.autopilot = false;
        } else if (state.mode.id !== "freeflight" && state.mode.id !== "landing") {
          finish(state, true, "Course complete!");
        } else {
          say(state, "ALL RINGS CLEAR — FREE SKY ✦");
        }
      }
    }
  }

  // Ground contact: gentle runway touchdown wins, anything else hurts.
  const ground = Math.max(terrainHeight(map, mission.seed, plane.x, plane.z), map.waterLevel);
  const onRunway = Math.abs(plane.x) < RUNWAY.width / 2 + 8 && plane.z > RUNWAY.z0 && plane.z < RUNWAY.z1;
  if (plane.y <= ground + 5) {
    const gentle = plane.vs > -7 && plane.speedKt < 150 && Math.abs(plane.roll) < 0.45;
    if (onRunway && plane.gear && gentle) {
      plane.y = RUNWAY.elev + 5;
      state.landed = true;
      const ringsDone = state.nextRing >= state.rings.length;
      if (state.mode.id === "landing") {
        const zone = plane.z > -260 && plane.z < 60;
        finish(state, zone, zone ? "Perfect touchdown in the zone!" : "Landed — but outside the touchdown zone.");
      } else if ((state.mode.id === "campaign" || state.mode.id === "cargo") && ringsDone) {
        finish(state, true, "Route flown and landed safely!");
      } else if (state.mode.id === "freeflight") {
        say(state, "TOUCHDOWN — roll out, then throttle up to fly again");
        plane.pitch = 0; plane.roll = 0;
        if (plane.speedKt < 55) plane.speedKt = 55;
      } else {
        say(state, "TOUCHDOWN — take off and finish the rings!");
        plane.pitch = 0.08;
      }
      sfx?.thud();
    } else {
      const hard = plane.vs < -14 || plane.speedKt > 210 || !plane.gear;
      plane.hull -= hard ? 65 : 28;
      plane.y = ground + 26;
      plane.pitch = Math.abs(plane.pitch) * 0.6 + 0.12;
      plane.speedKt *= 0.72;
      say(state, onRunway && !plane.gear ? "⚠ BELLY LANDING — GEAR UP! (G)" : "⚠ TERRAIN STRIKE!");
      sfx?.crash();
      if (plane.hull <= 0) finish(state, false, "Airframe destroyed.");
    }
  }

  if (state.mode.id !== "freeflight" && state.timeLeft <= 0 && !state.finished) {
    finish(state, false, "Out of time.");
  }
  if (plane.fuel <= 0 && plane.y <= ground + 30 && !state.finished) {
    finish(state, false, "Out of fuel.");
  }
}

export function finish(state, won, reason) {
  if (state.finished) return;
  const ringsDone = state.rings.filter((r) => r.passed).length;
  let stars = 0;
  if (won) {
    stars = 1;
    if (state.elapsed <= state.mission.par) stars++;
    if (state.plane.hull >= state.plane.hullMax * 0.8 && state.elapsed <= state.mission.gold + 30) stars++;
    state.score += Math.round(state.plane.hull * 8 + Math.max(0, state.timeLeft) * 25 + stars * 1000);
  }
  state.finished = {
    won, reason, stars, ringsDone,
    coins: won ? state.mission.reward + stars * 60 : Math.round(state.score / 60),
    time: state.elapsed,
  };
}
