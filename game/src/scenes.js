// Scene generation + twin mutation. Pure logic (no DOM) so it can be headless-tested.
// Both panels render from ONE object list; the twin is the same list with mutations
// applied, so the panels differ ONLY at the recorded differences.
import { makeRng, hashSeed } from './rng.js';

export const PANEL_W = 560;
export const PANEL_H = 440;
export const CAMPAIGN_LEVELS = 7;

export const DIFFICULTIES = {
  easy:   { label: 'EASY',   baseDiffs: 4, diffStep: 0.5, maxDiffs: 7,  baseTime: 170, timeStep: 8,  minTime: 110, lives: 4, hints: 3, scoreMul: 1 },
  normal: { label: 'NORMAL', baseDiffs: 6, diffStep: 0.6, maxDiffs: 9,  baseTime: 140, timeStep: 9,  minTime: 80,  lives: 3, hints: 2, scoreMul: 1.5 },
  hard:   { label: 'HARD',   baseDiffs: 8, diffStep: 0.7, maxDiffs: 12, baseTime: 110, timeStep: 8,  minTime: 58,  lives: 3, hints: 1, scoreMul: 2.2 },
};

export const THEMES = [
  { id: 'harbor', name: 'Harbor Dawn', sky: ['#ffd9a0', '#ff9e7d', '#7ec8e3'], ground: '#2e7fa8', ground2: '#1d5f80',
    palette: ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#f1fa8c', '#ff70a6'],
    kinds: ['boat', 'lighthouse', 'cloud', 'bird', 'sun', 'kite', 'lantern', 'shell'] },
  { id: 'alpine', name: 'Alpine Village', sky: ['#bfe3ff', '#e8f6ff', '#ffffff'], ground: '#eef6fb', ground2: '#cfe6f2',
    palette: ['#c0392b', '#2471a3', '#229954', '#b7950b', '#7d3c98', '#ca6f1e', '#148f77'],
    kinds: ['house', 'pine', 'cloud', 'sun', 'bird', 'lantern', 'mushroom', 'balloon'] },
  { id: 'oasis', name: 'Desert Oasis', sky: ['#ffe8b3', '#ffd166', '#f4a261'], ground: '#edc988', ground2: '#d9a95c',
    palette: ['#bc4749', '#386641', '#6a994e', '#f2cc8f', '#277da1', '#9d4edd', '#e76f51'],
    kinds: ['palm', 'cactus', 'tent', 'sun', 'cloud', 'bird', 'flower', 'lantern'] },
  { id: 'market', name: 'Neon Night Market', sky: ['#1b1b4d', '#3a2a7a', '#6a3fa0'], ground: '#2b2350', ground2: '#1e183d',
    palette: ['#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#ffe66d', '#80ffdb'],
    kinds: ['lantern', 'house', 'star', 'moon', 'kite', 'mushroom', 'balloon', 'flower'] },
  { id: 'reef', name: 'Coral Reef', sky: ['#0b5e7a', '#1288a8', '#3ec6c6'], ground: '#0a4a63', ground2: '#07384c',
    palette: ['#ff8fa3', '#ffb703', '#90e0a8', '#ff6b6b', '#c77dff', '#ffd60a', '#4cc9f0'],
    kinds: ['fish', 'coral', 'shell', 'star', 'mushroom', 'flower', 'bird', 'lantern'] },
  { id: 'observatory', name: 'Autumn Observatory', sky: ['#2c3e70', '#7a4a8a', '#e8836b'], ground: '#4a3560', ground2: '#37264a',
    palette: ['#ffb703', '#fb8500', '#e63946', '#90e0a8', '#4cc9f0', '#f1fa8c', '#ff70a6'],
    kinds: ['telescope', 'star', 'moon', 'pine', 'house', 'balloon', 'lantern', 'bird'] },
  { id: 'orchard', name: 'Spring Orchard', sky: ['#c8f2dc', '#eafff2', '#fff3c8'], ground: '#7ec850', ground2: '#5da83a',
    palette: ['#e63946', '#ff8fab', '#ffb703', '#6a994e', '#4cc9f0', '#9d4edd', '#fb8500'],
    kinds: ['flower', 'pine', 'house', 'bird', 'kite', 'mushroom', 'sun', 'cloud'] },
];

export const MUTATION_KINDS = ['color', 'missing', 'extra', 'size', 'flip', 'rotate', 'move', 'pattern'];

function slots(rng) {
  const out = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      out.push({
        x: 52 + col * 92 + rng.range(-16, 16),
        y: 62 + row * 102 + rng.range(-18, 18),
      });
    }
  }
  return rng.shuffle(out);
}

export function levelConfig(level, difficulty) {
  const d = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  const diffs = Math.min(d.maxDiffs, Math.round(d.baseDiffs + level * d.diffStep));
  const time = Math.max(d.minTime, d.baseTime - level * d.timeStep);
  return { diffs, time, lives: d.lives, hints: d.hints, scoreMul: d.scoreMul };
}

export function themeOrder(seed) {
  const rng = makeRng(hashSeed(String(seed) + ':themes'));
  return rng.shuffle(THEMES.map((t) => t.id));
}

export function generateLevel(seed, level, difficulty) {
  const cfg = levelConfig(level, difficulty);
  const order = themeOrder(seed);
  const theme = THEMES.find((t) => t.id === order[level % order.length]);
  const rng = makeRng(hashSeed([seed, level, difficulty].join(':')));
  const pool = slots(rng);
  const objectCount = 17 + Math.min(4, level);
  const objects = [];
  for (let i = 0; i < objectCount; i++) {
    const p = pool[i];
    objects.push({
      id: i,
      kind: rng.pick(theme.kinds),
      x: Math.round(p.x), y: Math.round(p.y),
      s: Math.round(rng.range(30, 46)),
      color: rng.pick(theme.palette),
      color2: rng.pick(theme.palette),
      pattern: rng.int(0, 3),
      flip: rng.chance(0.5),
      rot: Math.round(rng.range(-0.14, 0.14) * 100) / 100,
    });
  }
  const freeSlots = pool.slice(objectCount);
  const twin = objects.map((o) => ({ ...o }));
  const diffs = [];
  const usedIds = new Set();
  const kindsCycle = rng.shuffle(MUTATION_KINDS.concat(MUTATION_KINDS));
  let guard = 0;
  while (diffs.length < cfg.diffs && guard++ < 3000) {
    // spacing relaxes as attempts mount so hard levels always reach their count
    const minGap = guard < 300 ? 72 : guard < 900 ? 58 : 40;
    const mut = kindsCycle[(diffs.length + Math.floor(guard / 250)) % kindsCycle.length];
    if (mut === 'extra') {
      if (!freeSlots.length) continue;
      const p = freeSlots[0];
      if (diffs.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < minGap)) { freeSlots.shift(); continue; }
      freeSlots.shift();
      const extra = {
        id: 1000 + diffs.length, kind: rng.pick(theme.kinds),
        x: Math.round(p.x), y: Math.round(p.y), s: Math.round(rng.range(32, 44)),
        color: rng.pick(theme.palette), color2: rng.pick(theme.palette),
        pattern: rng.int(0, 3), flip: rng.chance(0.5), rot: 0,
      };
      twin.push(extra);
      diffs.push({ id: diffs.length, mutation: 'extra', x: extra.x, y: extra.y, r: Math.max(38, extra.s) });
      continue;
    }
    const cand = rng.pick(objects);
    if (usedIds.has(cand.id)) continue;
    if (diffs.some((d) => Math.hypot(d.x - cand.x, d.y - cand.y) < minGap)) continue;
    const t = twin.find((o) => o.id === cand.id);
    let cx = cand.x, cy = cand.y, r = Math.max(38, cand.s);
    if (mut === 'color') {
      const others = theme.palette.filter((c) => c !== cand.color);
      t.color = rng.pick(others);
    } else if (mut === 'pattern') {
      t.pattern = (cand.pattern + rng.int(1, 3)) % 4;
    } else if (mut === 'size') {
      t.s = Math.round(cand.s * (rng.chance(0.5) ? 1.5 : 0.58));
      r = Math.max(40, cand.s * 1.1);
    } else if (mut === 'flip') {
      t.flip = !cand.flip;
    } else if (mut === 'rotate') {
      t.rot = Math.round((cand.rot + (rng.chance(0.5) ? 0.95 : -0.95)) * 100) / 100;
    } else if (mut === 'move') {
      const ang = rng.range(0, Math.PI * 2);
      const nx = Math.round(Math.max(34, Math.min(PANEL_W - 34, cand.x + Math.cos(ang) * 52)));
      const ny = Math.round(Math.max(40, Math.min(PANEL_H - 34, cand.y + Math.sin(ang) * 52)));
      if (Math.hypot(nx - cand.x, ny - cand.y) < 36) continue; // validate BEFORE mutating twin
      t.x = nx; t.y = ny;
      cx = Math.round((cand.x + t.x) / 2); cy = Math.round((cand.y + t.y) / 2);
      r = Math.hypot(t.x - cand.x, t.y - cand.y) / 2 + 30;
    } else if (mut === 'missing') {
      twin.splice(twin.indexOf(t), 1);
    }
    usedIds.add(cand.id);
    diffs.push({ id: diffs.length, mutation: mut, x: cx, y: cy, r: Math.round(r) });
  }
  return {
    seed: String(seed), level, difficulty, theme,
    objects, twin, diffs,
    timeLimit: cfg.time, lives: cfg.lives, hints: cfg.hints, scoreMul: cfg.scoreMul,
    backdropSeed: hashSeed(String(seed) + ':bg:' + level),
  };
}

// Returns diff id if (x,y) in panel coords hits an unfound difference, else -1.
export function hitTest(levelData, found, x, y) {
  let best = -1, bestDist = Infinity;
  for (const d of levelData.diffs) {
    if (found.has(d.id)) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.r && dist < bestDist) { best = d.id; bestDist = dist; }
  }
  return best;
}

export function gradeFor(accuracy, completed, totalLevels) {
  if (!completed) return 'D';
  if (accuracy >= 0.92) return 'S';
  if (accuracy >= 0.82) return 'A';
  if (accuracy >= 0.7) return 'B';
  if (accuracy >= 0.55) return 'C';
  return 'D';
}
