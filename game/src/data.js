// Aurora Skylanes — procedural content catalogue.
// Every count shown in the game and README is computed from these arrays,
// so the advertised scale is always exactly the generated scale.

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MODES = [
  { id: "campaign", name: "Campaign Skylanes", desc: "Fly the ring route, then land on the home runway.", icon: "◆" },
  { id: "ringrush", name: "Ring Rush", desc: "Every ring adds seconds. Chain them for combo score.", icon: "◎" },
  { id: "timetrial", name: "Time Trial", desc: "Beat the gold clock through the full course.", icon: "◷" },
  { id: "landing", name: "Landing Challenge", desc: "Short final: touch down gently inside the touchdown zone.", icon: "▽" },
  { id: "cargo", name: "Cargo Run", desc: "Heavy load, low fuel margin — deliver through every gate.", icon: "▣" },
  { id: "freeflight", name: "Free Flight", desc: "No clock, no fail state. Explore the whole map.", icon: "✦" },
];

// 12 maps / biomes. palette drives sky, terrain, water and light in render.js.
export const MAPS = [
  { name: "Aurora Fjord", biome: "polar fjord", sky: ["#0b1e4b", "#2a6f8e", "#bfe8d8"], sun: "#eafff2", water: "#14607a", low: "#2e6b5e", mid: "#4d8a6a", high: "#cfe8e2", peak: "#ffffff", accent: "#52ffb8", fog: "#9fd8c8", time: "aurora night", amp: 1.15, waterLevel: 4, aurora: true, trees: 0.5 },
  { name: "Ember Canyon", biome: "red canyon", sky: ["#3a1650", "#c7512f", "#ffd9a0"], sun: "#fff3c4", water: "#7a4a2a", low: "#8a4a26", mid: "#b8662f", high: "#e09a52", peak: "#f7d9a8", accent: "#ffb347", fog: "#e8b07a", time: "sunset", amp: 1.3, waterLevel: -30, trees: 0.08 },
  { name: "Verdant Archipelago", biome: "tropical islands", sky: ["#1b6fb8", "#5fc3e8", "#dff7ff"], sun: "#fffbe0", water: "#0e7fa8", low: "#e8d98a", mid: "#3fae5a", high: "#2a7a44", peak: "#8a9a8a", accent: "#ffe14d", fog: "#bfeaff", time: "midday", amp: 0.8, waterLevel: 10, trees: 0.9 },
  { name: "Sahara Meridian", biome: "dune sea", sky: ["#7a3a6b", "#e88a4d", "#ffe8b8"], sun: "#fff0b0", water: "#c98a4d", low: "#d9a85c", mid: "#e8bc72", high: "#f2d492", peak: "#fff0c0", accent: "#ff7847", fog: "#f2cf96", time: "golden hour", amp: 0.55, waterLevel: -40, trees: 0.02 },
  { name: "Alpine Crown", biome: "snow peaks", sky: ["#274b8f", "#7ab3e8", "#eaf6ff"], sun: "#ffffff", water: "#3a7ab8", low: "#4d7a5e", mid: "#7a9a8a", high: "#dfeaf2", peak: "#ffffff", accent: "#4dc3ff", fog: "#cfe4f5", time: "morning", amp: 1.7, waterLevel: -10, trees: 0.55 },
  { name: "Monsoon Delta", biome: "river delta", sky: ["#2a4a5e", "#5e8a9a", "#cfe0d8"], sun: "#e8f2e0", water: "#2a6b7a", low: "#3d7a4d", mid: "#5a9a52", high: "#8ab86a", peak: "#c8d8b0", accent: "#aef29a", fog: "#a8c8b8", time: "overcast", amp: 0.45, waterLevel: 14, trees: 0.85 },
  { name: "Volcano Rim", biome: "volcanic island", sky: ["#1a0f2e", "#6b2a3a", "#e87a4d"], sun: "#ffb37a", water: "#24304d", low: "#3a3238", mid: "#5e3a34", high: "#8a4a3a", peak: "#ff6b35", accent: "#ffcf4d", fog: "#7a4a4a", time: "dusk eruption", amp: 1.45, waterLevel: 6, trees: 0.15, lava: true },
  { name: "Bamboo Highlands", biome: "terraced hills", sky: ["#3a7ab8", "#8fd0e8", "#f2ffe8"], sun: "#fffbe8", water: "#4da8a0", low: "#6ab84d", mid: "#8fd05a", high: "#c8e87a", peak: "#eef5c8", accent: "#2ee6a8", fog: "#cdeed8", time: "late morning", amp: 0.95, waterLevel: 0, trees: 1.0 },
  { name: "Crystal Tundra", biome: "frozen tundra", sky: ["#4d6ba8", "#a8c8e8", "#f5fbff"], sun: "#ffffff", water: "#8fc3e0", low: "#cfe0ea", mid: "#e4f0f7", high: "#f4fafd", peak: "#ffffff", accent: "#7ae0ff", fog: "#e2f0fa", time: "polar day", amp: 0.5, waterLevel: 2, trees: 0.25 },
  { name: "Neon Coast City", biome: "coastal city", sky: ["#12082e", "#3a1c6b", "#b84d8a"], sun: "#ffd9f2", water: "#14284d", low: "#2a3550", mid: "#3d4a6b", high: "#5e6b8a", peak: "#9ab0d0", accent: "#ff4dd2", fog: "#5e4a8a", time: "neon night", amp: 0.35, waterLevel: 8, trees: 0.1, city: true },
  { name: "Savanna Horizon", biome: "open savanna", sky: ["#2a6bb8", "#8fd3f2", "#fff3d0"], sun: "#fff6c8", water: "#5e9ab8", low: "#c8a84d", mid: "#b8943d", high: "#9a7a34", peak: "#7a6230", accent: "#ffe14d", fog: "#ecd9a0", time: "afternoon", amp: 0.4, waterLevel: -20, trees: 0.35 },
  { name: "Cloudspire Isles", biome: "sky islands", sky: ["#5e3a9e", "#c86bb8", "#ffe0f2"], sun: "#fff0fa", water: "#7a5ec8", low: "#5e8a6b", mid: "#7ab87a", high: "#b8d89a", peak: "#f5e8ff", accent: "#ffd94d", fog: "#e8c8f2", time: "violet dawn", amp: 1.25, waterLevel: -60, trees: 0.7, aurora: true },
].map((m, i) => ({ ...m, id: i }));

const MAKERS = ["Kestrelworks", "Aurora Dynamics", "Meridian Aero", "Solace Aviation", "Northwind Labs", "Halcyon Flight"];
const CLASSES = [
  { cls: "Trainer", names: ["Sparrow", "Pipit", "Wren", "Finch", "Lark", "Robin", "Swiftlet", "Martin", "Junco", "Tern"], base: { spd: 0.72, agi: 0.85, hull: 0.7, fuel: 0.8 }, hue: 42 },
  { cls: "Tourer", names: ["Voyager", "Wanderer", "Pilgrim", "Drifter", "Nomad", "Rover", "Rambler", "Traveler", "Seeker", "Wayfarer"], base: { spd: 0.85, agi: 0.78, hull: 0.85, fuel: 1.15 }, hue: 205 },
  { cls: "Racer", names: ["Comet", "Meteor", "Streak", "Bolt", "Dash", "Blitz", "Quiver", "Flicker", "Surge", "Velocity"], base: { spd: 1.3, agi: 1.15, hull: 0.55, fuel: 0.65 }, hue: 350 },
  { cls: "Seaplane", names: ["Albatross", "Pelican", "Osprey", "Gannet", "Frigate", "Cormorant", "Petrel", "Shearwater", "Auk", "Puffin"], base: { spd: 0.8, agi: 0.82, hull: 0.95, fuel: 1.0 }, hue: 175 },
  { cls: "Cargo", names: ["Mule", "Oxcart", "Hauler", "Freighter", "Packhorse", "Dray", "Tumbrel", "Wain", "Lifter", "Carrier"], base: { spd: 0.78, agi: 0.6, hull: 1.3, fuel: 1.35 }, hue: 95 },
  { cls: "Experimental", names: ["Aurora X", "Skylane X", "Ionwing", "Flux", "Prism", "Halo", "Zenith", "Apex", "Vertex", "Quanta"], base: { spd: 1.18, agi: 1.3, hull: 0.8, fuel: 0.95 }, hue: 275 },
];

// 60 aircraft: 6 classes x 10, each with generated performance and livery.
export const AIRCRAFT = [];
CLASSES.forEach((c, ci) => {
  c.names.forEach((name, ni) => {
    const rnd = mulberry(1000 + ci * 97 + ni * 13);
    const tier = ni + 1;
    AIRCRAFT.push({
      id: AIRCRAFT.length,
      name: `${name} ${["Mk I", "Mk II", "Mk III", "GT", "GT-S", "Pro", "Ultra", "Elite", "Apex", "Legend"][ni]}`,
      maker: MAKERS[(ci + ni) % MAKERS.length],
      cls: c.cls,
      tier,
      topSpeed: Math.round(105 + c.base.spd * 108 + tier * 5 + rnd() * 12), // knots
      agility: +(c.base.agi + tier * 0.035 + rnd() * 0.08).toFixed(2),
      hull: Math.round(60 + c.base.hull * 55 + tier * 3),
      fuel: Math.round(45 + c.base.fuel * 60 + tier * 2),
      stall: Math.round(62 - c.base.agi * 14 - tier),
      hue: (c.hue + ni * 9) % 360,
      unlockStars: ci === 0 && ni < 3 ? 0 : Math.max(0, (ci * 10 + ni - 2) * 2),
      price: tier * 120 + ci * 450,
    });
  });
});

// 36 upgrades: 6 systems x 6 tiers, bought with Sky Coins earned in missions.
export const UPGRADES = [];
[["Engine", "+6% thrust"], ["Propeller", "+4% climb"], ["Airframe", "+12 hull"], ["Fuel Tank", "+15% fuel"], ["Avionics", "ring magnet +"], ["Landing Gear", "softer touchdown"]]
  .forEach(([sys, eff], si) => {
    for (let t = 1; t <= 6; t++) UPGRADES.push({ id: UPGRADES.length, system: sys, tier: t, effect: eff, cost: t * 150 + si * 40 });
  });

const MISSION_KINDS = ["Ring Route", "Dawn Patrol", "Supply Drop", "Photo Survey", "Storm Thread", "Golden Circuit", "Low Pass", "Summit Run", "Harbor Approach", "Aurora Chase", "Crosswind Test", "Final Landing"];

// 144 missions: 12 maps x 12. Mode, rings, par time and reward all derive
// from position, so every mission is distinct and reproducible.
export const MISSIONS = [];
MAPS.forEach((map, mi) => {
  for (let k = 0; k < 12; k++) {
    const rnd = mulberry(5000 + mi * 131 + k * 17);
    const mode = MODES[(mi + k) % MODES.length];
    const rings = mode.id === "landing" ? 3 : mode.id === "freeflight" ? 8 : 6 + ((mi + k) % 7);
    MISSIONS.push({
      id: MISSIONS.length,
      code: `${String(mi + 1).padStart(2, "0")}-${String(k + 1).padStart(2, "0")}`,
      name: `${map.name}: ${MISSION_KINDS[k]}`,
      map: mi,
      mode: mode.id,
      rings,
      par: 55 + rings * 14 + Math.floor(rnd() * 25),
      gold: 45 + rings * 11,
      reward: 120 + k * 35 + mi * 20,
      difficulty: 1 + ((mi + k) % 5),
      wind: Math.round(rnd() * 24),
      seed: 9000 + mi * 977 + k * 61,
      brief: `${mode.desc} ${rings} rings over the ${map.biome}, wind ${Math.round(rnd() * 24)} kt.`,
    });
  }
});

export const LANDMARKS = [];
MAPS.forEach((map, mi) => {
  ["Beacon Tower", "Old Lighthouse", "Sky Bridge", "Observatory", "Windmill Farm", "Harbor Crane"].forEach((kind, li) => {
    LANDMARKS.push({ id: LANDMARKS.length, name: `${map.name} ${kind}`, map: mi, kind });
  });
});

export const COUNTS = {
  missions: MISSIONS.length,
  aircraft: AIRCRAFT.length,
  maps: MAPS.length,
  modes: MODES.length,
  upgrades: UPGRADES.length,
  landmarks: LANDMARKS.length,
  ringsTotal: MISSIONS.reduce((s, m) => s + m.rings, 0),
  classes: CLASSES.length,
};
