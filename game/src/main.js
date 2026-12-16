// Echo Atlas: Twin Postcards — a spot-the-difference campaign.
// Two postcards that should be identical; find every place the echo drifted.
import { generateLevel, hitTest, gradeFor, DIFFICULTIES, CAMPAIGN_LEVELS, PANEL_W, PANEL_H } from './scenes.js';
import { paintPanel } from './paint.js';
import { dailySeed } from './rng.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 720;
const PANEL_Y = 122;
const LEFT_X = 34, RIGHT_X = W - 34 - PANEL_W;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = params.get('seed') || String(Math.floor(Math.random() * 1e9));
let difficulty = ['easy', 'normal', 'hard'].includes(params.get('diff')) ? params.get('diff') : 'normal';

const G = {
  state: 'title', // title | playing | paused | help | levelclear | gameover | victory
  prevState: 'title',
  level: 0, data: null, found: new Set(),
  score: 0, lives: 3, hints: 2, timeLeft: 0,
  streak: 0, bestStreak: 0, clicks: 0, correct: 0, wrongThisLevel: 0,
  totalFound: 0, totalDiffs: 0, message: '', messageUntil: 0,
  hintDiff: -1, hintUntil: 0, shakeUntil: 0, lastTickSec: -1,
  particles: [], floaters: [], rings: [],
  cross: { x: PANEL_W / 2, y: PANEL_H / 2, side: 0, visible: false },
  levelBonus: 0, frozen: false, startedAt: 0,
};

function now() { return performance.now(); }
function say(msg, ms = 2600) { G.message = msg; G.messageUntil = now() + ms; }

function loadLevel(level) {
  G.level = level;
  G.data = generateLevel(seed, level, difficulty);
  G.found = new Set();
  G.timeLeft = G.data.timeLimit;
  G.hints = G.data.hints;
  G.wrongThisLevel = 0;
  G.hintDiff = -1;
  G.lastTickSec = -1;
  G.cross = { x: PANEL_W / 2, y: PANEL_H / 2, side: 0, visible: false };
}

function startCampaign(newSeed) {
  if (newSeed) seed = newSeed;
  G.score = 0; G.streak = 0; G.bestStreak = 0;
  G.clicks = 0; G.correct = 0; G.totalFound = 0; G.totalDiffs = 0;
  loadLevel(0);
  G.lives = G.data.lives;
  G.state = 'playing';
  say(G.data.theme.name + ' — find ' + G.data.diffs.length + ' differences!', 3200);
}

function accuracy() { return G.clicks ? G.correct / G.clicks : 1; }

function endRun(won) {
  G.state = won ? 'victory' : 'gameover';
  if (won) sfx.victory(); else sfx.gameOver();
}

function levelCleared() {
  const timeBonus = Math.round(G.timeLeft) * 5;
  const flawless = G.wrongThisLevel === 0 ? 300 : 0;
  G.levelBonus = timeBonus + flawless;
  G.score += G.levelBonus;
  G.totalFound += G.found.size;
  G.totalDiffs += G.data.diffs.length;
  sfx.levelClear();
  if (G.level + 1 >= CAMPAIGN_LEVELS) { endRun(true); return; }
  G.state = 'levelclear';
}

function burst(sx, sy, color) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 150;
    G.particles.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 0.7, color });
  }
}

function markAt(panelX, panelY, side) {
  if (G.state !== 'playing' || G.frozen) return;
  const id = hitTest(G.data, G.found, panelX, panelY);
  const sx = (side === 0 ? LEFT_X : RIGHT_X) + panelX;
  const sy = PANEL_Y + panelY;
  G.clicks++;
  if (id >= 0) {
    G.found.add(id);
    G.correct++;
    G.streak++;
    G.bestStreak = Math.max(G.bestStreak, G.streak);
    const pts = Math.round((100 + 15 * (G.streak - 1)) * G.data.scoreMul);
    G.score += pts;
    const d = G.data.diffs[id];
    G.rings.push({ x: d.x, y: d.y, r: d.r, born: now() });
    G.floaters.push({ x: sx, y: sy - 14, text: '+' + pts, born: now(), color: '#7CFC9A' });
    burst(LEFT_X + d.x, PANEL_Y + d.y, '#ffd166');
    burst(RIGHT_X + d.x, PANEL_Y + d.y, '#7CFC9A');
    if (G.hintDiff === id) G.hintDiff = -1;
    sfx.found(G.streak);
    if (G.found.size >= G.data.diffs.length) { levelCleared(); return; }
    say('Found ' + G.found.size + ' / ' + G.data.diffs.length + (G.streak >= 3 ? '  —  streak x' + G.streak + '!' : ''));
  } else {
    G.streak = 0;
    G.wrongThisLevel++;
    G.lives--;
    G.score = Math.max(0, G.score - 50);
    G.timeLeft = Math.max(0, G.timeLeft - 5);
    G.shakeUntil = now() + 320;
    G.floaters.push({ x: sx, y: sy - 14, text: '-50  ✕', born: now(), color: '#ff7b7b' });
    sfx.wrong();
    if (G.lives <= 0) { G.totalFound += G.found.size; G.totalDiffs += G.data.diffs.length; endRun(false); return; }
    say('Not a difference! -5s, ' + G.lives + (G.lives === 1 ? ' life' : ' lives') + ' left.');
  }
}

function useHint() {
  if (G.state !== 'playing' || G.frozen) return;
  if (G.hints <= 0) { say('No hints left on this postcard.'); return; }
  const remaining = G.data.diffs.filter((d) => !G.found.has(d.id));
  if (!remaining.length) return;
  G.hints--;
  G.score = Math.max(0, G.score - 75);
  G.hintDiff = remaining[0].id;
  G.hintUntil = now() + 2200;
  sfx.hint();
  say('Hint: watch the pulsing ring (-75).');
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = weight + ' ' + size + 'px "Trebuchet MS","Segoe UI",system-ui,sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function panelFrame(x, label) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fffaf0';
  rr(x - 10, PANEL_Y - 10, PANEL_W + 20, PANEL_H + 20, 14); ctx.fill();
  ctx.restore();
  text(label, x + PANEL_W / 2, PANEL_Y + PANEL_H + 34, 19, '#d9d2ff');
}
function drawPanels() {
  const shake = now() < G.shakeUntil ? Math.sin(now() * 0.09) * 5 : 0;
  ctx.save(); ctx.translate(shake, 0);
  panelFrame(LEFT_X, 'ORIGINAL POSTCARD');
  panelFrame(RIGHT_X, 'THE ECHO');
  ctx.save(); ctx.translate(LEFT_X, PANEL_Y); paintPanel(ctx, G.data, G.data.objects); ctx.restore();
  ctx.save(); ctx.translate(RIGHT_X, PANEL_Y); paintPanel(ctx, G.data, G.data.twin); ctx.restore();
  // found rings on both panels
  for (const d of G.data.diffs) {
    if (!G.found.has(d.id)) continue;
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.strokeStyle = '#2ee66b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, Math.min(d.r, 46), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, Math.min(d.r, 46) + 4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // hint pulse
  if (G.hintDiff >= 0 && (G.frozen || now() < G.hintUntil)) {
    const d = G.data.diffs[G.hintDiff];
    const pulse = G.frozen ? 52 : 44 + Math.sin(now() * 0.012) * 9;
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // keyboard crosshair
  if (G.cross.visible && G.state === 'playing') {
    const cx = (G.cross.side === 0 ? LEFT_X : RIGHT_X) + G.cross.x;
    const cy = PANEL_Y + G.cross.y;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 10, cy);
    ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 30, cy);
    ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 10);
    ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 30);
    ctx.stroke();
  }
  ctx.restore();
  // centre divider badge
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(W / 2, PANEL_Y + PANEL_H / 2, 30, 0, Math.PI * 2); ctx.fill();
  text('VS', W / 2, PANEL_Y + PANEL_H / 2 + 1, 24, '#241a52');
}

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function drawHud() {
  ctx.fillStyle = 'rgba(23,16,58,0.92)';
  rr(24, 14, W - 48, 88, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  text('ECHO ATLAS', 150, 42, 27, '#ffd166', 'center');
  text('Twin Postcards', 150, 74, 17, '#d9d2ff', 'center', 600);
  const items = [
    ['SCORE', String(G.score), '#7CFC9A'],
    ['FOUND', G.data ? G.found.size + ' / ' + G.data.diffs.length : '-', '#ffffff'],
    ['TIME', fmtTime(G.timeLeft), G.timeLeft <= 15 && G.state === 'playing' ? '#ff7b7b' : '#ffffff'],
    ['LIVES', '♥'.repeat(Math.max(0, G.lives)) || '—', '#ff8fab'],
    ['STREAK', 'x' + G.streak, '#ffd166'],
    ['HINTS', String(G.hints), '#4cc9f0'],
  ];
  items.forEach(([label, value, color], i) => {
    const x = 345 + i * 128;
    text(label, x, 36, 15, '#a99fe0');
    text(value, x, 72, 31, color);
  });
  text('POSTCARD ' + (G.level + 1) + '/' + CAMPAIGN_LEVELS, 1236, 36, 15, '#a99fe0', 'right');
  text(G.data ? G.data.theme.name : '', 1236, 72, 18, '#ffffff', 'right');
  // time bar
  if (G.data) {
    const frac = Math.max(0, Math.min(1, G.timeLeft / G.data.timeLimit));
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(24, 108, W - 48, 7, 4); ctx.fill();
    ctx.fillStyle = frac < 0.18 ? '#ff6b6b' : '#06d6a0';
    rr(24, 108, (W - 48) * frac, 7, 4); ctx.fill();
  }
}
function drawBottom() {
  const msg = (G.frozen || now() < G.messageUntil) ? G.message : '';
  if (msg) text(msg, W / 2, 636, 25, '#fff7e8');
  text('Click a difference on either postcard  •  H hint  •  P pause  •  ? help  •  M mute  •  Arrows + Enter to mark', W / 2, 678, 17, '#a99fe0', 'center', 600);
  text('Seed ' + seed + '  •  ' + DIFFICULTIES[difficulty].label, W / 2, 704, 14, '#7d72c4', 'center', 600);
}
function overlayPanel(w, h) {
  ctx.fillStyle = 'rgba(14,9,40,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2b1f66';
  rr(W / 2 - w / 2, H / 2 - h / 2, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  return { x: W / 2 - w / 2, y: H / 2 - h / 2, w, h };
}
const buttons = [];
function button(id, x, y, w, h, label, primary = false) {
  buttons.push({ id, x, y, w, h });
  ctx.fillStyle = primary ? '#ffd166' : '#44348f';
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = primary ? '#fff3c8' : '#7d72c4'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 23, primary ? '#241a52' : '#fff7e8');
}
function drawTitle() {
  drawPanels();
  ctx.fillStyle = 'rgba(14,9,40,0.55)'; ctx.fillRect(0, 0, W, H);
  const p = overlayPanel(760, 500);
  text('ECHO ATLAS', W / 2, p.y + 66, 64, '#ffd166');
  text('T W I N   P O S T C A R D S', W / 2, p.y + 118, 26, '#d9d2ff');
  text('Seven postcards, each echoed with small drifts.', W / 2, p.y + 162, 21, '#fff7e8', 'center', 600);
  text('Spot every difference before time runs out!', W / 2, p.y + 192, 21, '#fff7e8', 'center', 600);
  ['easy', 'normal', 'hard'].forEach((d, i) => {
    const x = W / 2 - 300 + i * 208;
    buttons.push({ id: 'diff:' + d, x, y: p.y + 228, w: 192, h: 54 });
    ctx.fillStyle = difficulty === d ? '#ffd166' : '#44348f';
    rr(x, p.y + 228, 192, 54, 14); ctx.fill();
    text(DIFFICULTIES[d].label, x + 96, p.y + 256, 23, difficulty === d ? '#241a52' : '#fff7e8');
  });
  button('start', W / 2 - 190, p.y + 308, 380, 66, '▶  START CAMPAIGN', true);
  button('daily', W / 2 - 300, p.y + 392, 290, 54, 'Daily seed');
  button('random', W / 2 + 10, p.y + 392, 290, 54, 'Random seed');
}
function drawHelp() {
  drawPanels();
  const p = overlayPanel(820, 520);
  text('HOW TO PLAY', W / 2, p.y + 54, 40, '#ffd166');
  const lines = [
    'Two postcards should be identical — but the echo drifted.',
    'Click (or tap) each difference on EITHER postcard.',
    'Differences can be colour, pattern, size, a flip, a turn,',
    'a move, something missing, or something extra.',
    '',
    'Correct: +100 (more on a streak, more on harder modes).',
    'Wrong: -50, -5 seconds, and you lose a life.',
    'Hint (H): -75, pulses around one remaining difference.',
    'Clear a postcard for a time bonus; flawless earns +300.',
    'Finish all 7 postcards for your final grade!',
    '',
    'Keys: arrows move the crosshair, Enter marks, Tab switches',
    'postcard, 1/2/3 difficulty, P pause, M mute, Esc back.',
  ];
  lines.forEach((l, i) => text(l, W / 2, p.y + 108 + i * 31, 20, '#fff7e8', 'center', 600));
  button('close-help', W / 2 - 130, p.y + 452, 260, 52, 'Got it!', true);
}
function drawPaused() {
  drawPanels();
  const p = overlayPanel(520, 380);
  text('PAUSED', W / 2, p.y + 70, 52, '#ffd166');
  text(G.data.theme.name + '  •  Found ' + G.found.size + ' / ' + G.data.diffs.length, W / 2, p.y + 122, 21, '#fff7e8', 'center', 600);
  button('resume', W / 2 - 160, p.y + 158, 320, 60, '▶  Resume', true);
  button('restart', W / 2 - 160, p.y + 234, 320, 54, 'Restart campaign');
  button('to-title', W / 2 - 160, p.y + 302, 320, 54, 'Back to title');
}
function drawLevelClear() {
  drawPanels();
  const p = overlayPanel(620, 400);
  text('POSTCARD COMPLETE!', W / 2, p.y + 64, 40, '#7CFC9A');
  text(G.data.theme.name, W / 2, p.y + 112, 24, '#d9d2ff', 'center', 600);
  text('Bonus +' + G.levelBonus + (G.wrongThisLevel === 0 ? '  (flawless +300!)' : ''), W / 2, p.y + 162, 27, '#ffd166');
  text('Score ' + G.score + '   •   Lives ' + '♥'.repeat(Math.max(0, G.lives)), W / 2, p.y + 208, 25, '#ffffff');
  button('next', W / 2 - 190, p.y + 252, 380, 64, 'Next postcard  ▶', true);
  text('or press Enter / Space', W / 2, p.y + 348, 16, '#a99fe0', 'center', 600);
}
function drawEnd(won) {
  drawPanels();
  const p = overlayPanel(700, 500);
  const acc = accuracy();
  const grade = gradeFor(acc, won, CAMPAIGN_LEVELS);
  text(won ? 'ATLAS COMPLETE!' : 'THE ECHO FADES…', W / 2, p.y + 58, 44, won ? '#7CFC9A' : '#ff8fab');
  // grade medallion
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(W / 2, p.y + 158, 56, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 4; ctx.stroke();
  text(grade, W / 2, p.y + 162, 68, '#241a52');
  text('FINAL SCORE', W / 2, p.y + 244, 17, '#a99fe0');
  text(String(G.score), W / 2, p.y + 282, 48, '#ffffff');
  text('Accuracy ' + Math.round(acc * 100) + '%   •   Found ' + G.totalFound + ' / ' + G.totalDiffs +
    '   •   Best streak x' + G.bestStreak, W / 2, p.y + 332, 22, '#fff7e8', 'center', 600);
  text(won ? 'Every drift spotted. Master of the atlas!' : 'Reached postcard ' + (G.level + 1) + ' of ' + CAMPAIGN_LEVELS + ' — try again!',
    W / 2, p.y + 368, 20, '#d9d2ff', 'center', 600);
  button('again', W / 2 - 300, p.y + 404, 290, 58, '▶  Play again', true);
  button('to-title', W / 2 + 10, p.y + 404, 290, 58, 'Title');
}
function drawFx(dt) {
  const t = now();
  G.particles = G.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  G.floaters = G.floaters.filter((f) => t - f.born < 1100);
  for (const f of G.floaters) {
    const k = (t - f.born) / 1100;
    ctx.globalAlpha = 1 - k;
    text(f.text, f.x, f.y - k * 44, 27, f.color);
  }
  ctx.globalAlpha = 1;
}
function draw(dt) {
  buttons.length = 0;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2b1f66'); bg.addColorStop(1, '#171233');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (!G.data) loadLevel(0);
  drawHud();
  if (G.state === 'title') drawTitle();
  else if (G.state === 'help') drawHelp();
  else if (G.state === 'paused') drawPaused();
  else if (G.state === 'levelclear') drawLevelClear();
  else if (G.state === 'victory') drawEnd(true);
  else if (G.state === 'gameover') drawEnd(false);
  else drawPanels();
  drawFx(dt);
  drawBottom();
}

// ---------- input ----------
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) };
}
function handleAction(id) {
  sfx.click();
  if (id.startsWith('diff:')) { difficulty = id.slice(5); loadLevel(0); G.lives = G.data.lives; }
  else if (id === 'start' || id === 'again' || id === 'restart') startCampaign();
  else if (id === 'daily') startCampaign(dailySeed());
  else if (id === 'random') startCampaign(String(Math.floor(Math.random() * 1e9)));
  else if (id === 'resume') G.state = 'playing';
  else if (id === 'to-title') { G.state = 'title'; loadLevel(0); }
  else if (id === 'close-help') G.state = G.prevState === 'help' ? 'title' : G.prevState;
  else if (id === 'next') {
    loadLevel(G.level + 1);
    G.state = 'playing';
    say(G.data.theme.name + ' — find ' + G.data.diffs.length + ' differences!', 3200);
  }
}
canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  const p = canvasPos(ev);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { handleAction(b.id); return; }
  }
  if (G.state !== 'playing') return;
  const py = p.y - PANEL_Y;
  if (py < 0 || py > PANEL_H) return;
  if (p.x >= LEFT_X && p.x <= LEFT_X + PANEL_W) markAt(p.x - LEFT_X, py, 0);
  else if (p.x >= RIGHT_X && p.x <= RIGHT_X + PANEL_W) markAt(p.x - RIGHT_X, py, 1);
});
function toggleMute() {
  setMuted(!isMuted());
  document.getElementById('btn-mute').textContent = isMuted() ? 'Sound: off (M)' : 'Sound: on (M)';
  say(isMuted() ? 'Sound off.' : 'Sound on.');
}
function togglePause() {
  if (G.state === 'playing') G.state = 'paused';
  else if (G.state === 'paused') G.state = 'playing';
}
function openHelp() {
  if (G.state !== 'help') { G.prevState = G.state; G.state = 'help'; }
}
document.getElementById('btn-start').addEventListener('click', () => startCampaign());
document.getElementById('btn-hint').addEventListener('click', useHint);
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-help').addEventListener('click', openHelp);
document.getElementById('btn-mute').addEventListener('click', toggleMute);

window.addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(k)) ev.preventDefault();
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'h' || k === 'H') { useHint(); return; }
  if (k === 'p' || k === 'P') { togglePause(); return; }
  if (k === '?') { openHelp(); return; }
  if (k === 'Escape') {
    if (G.state === 'help') handleAction('close-help');
    else if (G.state === 'paused') G.state = 'playing';
    else if (G.state === 'playing') G.state = 'paused';
    return;
  }
  if (k === '1' || k === '2' || k === '3') {
    difficulty = ['easy', 'normal', 'hard'][Number(k) - 1];
    if (G.state === 'title') { loadLevel(0); G.lives = G.data.lives; }
    say('Difficulty: ' + DIFFICULTIES[difficulty].label);
    return;
  }
  if (k === 'Tab') { G.cross.side = 1 - G.cross.side; G.cross.visible = true; return; }
  const step = ev.shiftKey ? 8 : 26;
  if (k.startsWith('Arrow')) {
    G.cross.visible = true;
    if (k === 'ArrowLeft') G.cross.x -= step;
    if (k === 'ArrowRight') G.cross.x += step;
    if (k === 'ArrowUp') G.cross.y -= step;
    if (k === 'ArrowDown') G.cross.y += step;
    G.cross.x = Math.max(6, Math.min(PANEL_W - 6, G.cross.x));
    G.cross.y = Math.max(6, Math.min(PANEL_H - 6, G.cross.y));
    return;
  }
  if (k === 'Enter' || k === ' ') {
    if (G.state === 'title') startCampaign();
    else if (G.state === 'levelclear') handleAction('next');
    else if (G.state === 'victory' || G.state === 'gameover') startCampaign();
    else if (G.state === 'paused') G.state = 'playing';
    else if (G.state === 'help') handleAction('close-help');
    else if (G.state === 'playing') { G.cross.visible = true; markAt(G.cross.x, G.cross.y, G.cross.side); }
  }
});

// ---------- screenshot deep links (frozen rich states) ----------
function setupShot(kind) {
  G.frozen = true;
  if (kind === 'title') {
    difficulty = 'normal'; loadLevel(0); G.lives = G.data.lives; G.state = 'title';
    G.score = 0; G.timeLeft = G.data.timeLimit; G.hints = G.data.hints;
  } else if (kind === 'play') {
    difficulty = 'normal'; loadLevel(1);
    G.state = 'playing'; G.score = 1450; G.lives = 3; G.streak = 3; G.bestStreak = 3;
    G.timeLeft = 74; G.hints = 1; G.clicks = 5; G.correct = 4;
    G.data.diffs.slice(0, 3).forEach((d) => G.found.add(d.id));
    const rem = G.data.diffs.find((d) => !G.found.has(d.id));
    if (rem) { G.hintDiff = rem.id; G.hintUntil = Infinity; }
    say('Found 3 / ' + G.data.diffs.length + '  —  streak x3!  Hint ring showing.');
  } else if (kind === 'hard') {
    difficulty = 'hard'; loadLevel(5);
    G.state = 'playing'; G.score = 3890; G.lives = 2; G.streak = 5; G.bestStreak = 6;
    G.timeLeft = 41; G.hints = 0; G.clicks = 14; G.correct = 11;
    G.data.diffs.slice(0, 5).forEach((d) => G.found.add(d.id));
    say('HARD — ' + G.data.theme.name + ': ' + (G.data.diffs.length - 5) + ' differences still hiding!');
  } else if (kind === 'victory') {
    difficulty = 'normal'; loadLevel(6);
    G.state = 'victory'; G.score = 8640; G.lives = 2; G.streak = 6; G.bestStreak = 9;
    G.timeLeft = 52; G.hints = 1; G.clicks = 58; G.correct = 54;
    G.totalFound = 52; G.totalDiffs = 52;
    G.data.diffs.forEach((d) => G.found.add(d.id));
    say('Atlas complete — grade S performance!');
  }
}
if (shot) setupShot(shot);
else { loadLevel(0); G.lives = G.data.lives; G.timeLeft = G.data.timeLimit; G.hints = G.data.hints; }

// test hooks (harmless in production)
window.__game = {
  state: () => ({
    state: G.state, score: G.score, lives: G.lives, hints: G.hints,
    found: G.found.size, total: G.data ? G.data.diffs.length : 0,
    level: G.level, streak: G.streak, muted: isMuted(), difficulty,
    theme: G.data ? G.data.theme.name : null, timeLeft: Math.round(G.timeLeft),
  }),
  diffScreen: (i, side = 0) => {
    const d = G.data.diffs[i];
    return { x: (side === 0 ? LEFT_X : RIGHT_X) + d.x, y: PANEL_Y + d.y, mutation: d.mutation };
  },
  start: () => startCampaign(),
};

let last = now();
function frame() {
  const t = now();
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (G.state === 'playing' && !G.frozen) {
    G.timeLeft -= dt;
    const sec = Math.ceil(G.timeLeft);
    if (sec <= 10 && sec > 0 && sec !== G.lastTickSec) { G.lastTickSec = sec; sfx.tick(); }
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      G.totalFound += G.found.size; G.totalDiffs += G.data.diffs.length;
      say('Time up!');
      endRun(false);
    }
  }
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
