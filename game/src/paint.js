// Procedural Canvas painters. Every painter uses color, color2, pattern, flip
// (asymmetric detail) and rotation, so every mutation kind is visible.
import { makeRng } from './rng.js';
import { PANEL_W, PANEL_H } from './scenes.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function tri(ctx, x1, y1, x2, y2, x3, y3) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
}

export function paintBackdrop(ctx, theme, backdropSeed) {
  const rng = makeRng(backdropSeed);
  const g = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  g.addColorStop(0, theme.sky[0]); g.addColorStop(0.55, theme.sky[1]); g.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  // distant hills / waves (identical on both panels: same backdrop seed)
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = layer === 2 ? theme.ground : theme.ground2;
    ctx.globalAlpha = 0.35 + layer * 0.3;
    ctx.beginPath();
    const base = PANEL_H - 90 + layer * 34;
    ctx.moveTo(0, PANEL_H);
    for (let x = 0; x <= PANEL_W; x += 40) {
      ctx.lineTo(x, base + Math.sin(x * 0.02 + layer * 2.1 + backdropSeed % 7) * 16);
    }
    ctx.lineTo(PANEL_W, PANEL_H); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // speckle stars / sparkles
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = rng.range(6, PANEL_W - 6), y = rng.range(6, PANEL_H * 0.62), r = rng.range(1, 2.6);
    circ(ctx, x, y, r); ctx.fill();
  }
  // postcard border inset
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
  ctx.strokeRect(7, 7, PANEL_W - 14, PANEL_H - 14);
}

function patternOverlay(ctx, o) {
  if (!o.pattern) return;
  const s = o.s;
  ctx.save();
  circ(ctx, 0, 0, s * 0.62); ctx.clip();
  ctx.fillStyle = o.color2; ctx.strokeStyle = o.color2;
  ctx.globalAlpha = 0.85;
  if (o.pattern === 1) { // stripes
    ctx.lineWidth = Math.max(3, s * 0.14);
    for (let x = -s; x <= s; x += s * 0.34) {
      ctx.beginPath(); ctx.moveTo(x, -s); ctx.lineTo(x + s * 0.35, s); ctx.stroke();
    }
  } else if (o.pattern === 2) { // dots
    for (let x = -s * 0.6; x <= s * 0.6; x += s * 0.4) {
      for (let y = -s * 0.6; y <= s * 0.6; y += s * 0.4) {
        circ(ctx, x, y, Math.max(2.5, s * 0.1)); ctx.fill();
      }
    }
  } else { // checks
    const cell = s * 0.34;
    for (let ix = -2; ix < 2; ix++) for (let iy = -2; iy < 2; iy++) {
      if ((ix + iy) % 2 === 0) ctx.fillRect(ix * cell, iy * cell, cell, cell);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

const PAINTERS = {
  sun(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = o.color; ctx.lineWidth = Math.max(3, s * 0.13); ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i === 0 ? s * 1.05 : s * 0.82; // one long ray: flip/rotate visible
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.fillStyle = o.color; circ(ctx, 0, 0, s * 0.55); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = '#33302a';
    circ(ctx, s * 0.18, -s * 0.08, s * 0.07); ctx.fill();
    circ(ctx, -s * 0.18, -s * 0.08, s * 0.07); ctx.fill();
    ctx.strokeStyle = '#33302a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, s * 0.08, s * 0.24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  },
  moon(ctx, o) {
    const s = o.s;
    // crescent via even-odd path (never erases the backdrop)
    const crescent = () => {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
      ctx.arc(s * 0.36, -s * 0.2, s * 0.5, 0, Math.PI * 2, true);
    };
    ctx.fillStyle = o.color; crescent(); ctx.fill('evenodd');
    ctx.save(); crescent(); ctx.clip('evenodd'); patternOverlay(ctx, o); ctx.restore();
    ctx.fillStyle = o.color2;
    tri(ctx, s * 0.55, s * 0.3, s * 0.78, s * 0.52, s * 0.42, s * 0.55); ctx.fill();
    circ(ctx, -s * 0.3, s * 0.28, s * 0.09); ctx.fill(); // crater
  },
  cloud(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    circ(ctx, -s * 0.42, s * 0.12, s * 0.36); ctx.fill();
    circ(ctx, 0, -s * 0.14, s * 0.48); ctx.fill();
    circ(ctx, s * 0.48, s * 0.1, s * 0.3); ctx.fill();
    rr(ctx, -s * 0.72, s * 0.02, s * 1.45, s * 0.42, s * 0.2); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; circ(ctx, s * 0.52, -s * 0.34, s * 0.13); ctx.fill(); // puff marker
  },
  bird(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.42, -0.25, 0, Math.PI * 2); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; // wing
    ctx.beginPath(); ctx.ellipse(-s * 0.08, -s * 0.05, s * 0.36, s * 0.2, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.color; circ(ctx, s * 0.52, -s * 0.34, s * 0.3); ctx.fill(); // head
    ctx.fillStyle = '#ffb703';
    tri(ctx, s * 0.78, -s * 0.36, s * 1.08, -s * 0.24, s * 0.76, -s * 0.16); ctx.fill(); // beak
    ctx.fillStyle = '#222'; circ(ctx, s * 0.58, -s * 0.42, s * 0.07); ctx.fill();
    ctx.strokeStyle = o.color2; ctx.lineWidth = Math.max(3, s * 0.1); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.1); ctx.lineTo(-s * 0.95, -s * 0.18); ctx.stroke(); // tail
  },
  boat(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color2;
    tri(ctx, 0, -s * 0.95, 0, s * 0.15, s * 0.72, s * 0.15); ctx.fill(); // big sail
    ctx.fillStyle = o.color;
    tri(ctx, -s * 0.08, -s * 0.7, -s * 0.08, s * 0.15, -s * 0.58, s * 0.15); ctx.fill();
    patternOverlay(ctx, o);
    ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = Math.max(3, s * 0.09);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 0.3); ctx.stroke();
    ctx.fillStyle = o.color; // flag on +x side
    tri(ctx, 0, -s, s * 0.42, -s * 0.88, 0, -s * 0.74); ctx.fill();
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, s * 0.28); ctx.lineTo(s * 0.85, s * 0.28);
    ctx.lineTo(s * 0.58, s * 0.72); ctx.lineTo(-s * 0.58, s * 0.72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = o.color2; rr(ctx, -s * 0.85, s * 0.28, s * 1.7, s * 0.14, 3); ctx.fill();
  },
  lighthouse(ctx, o) {
    const s = o.s;
    ctx.fillStyle = '#f8f4ec';
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, s * 0.85); ctx.lineTo(-s * 0.22, -s * 0.55);
    ctx.lineTo(s * 0.22, -s * 0.55); ctx.lineTo(s * 0.34, s * 0.85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = o.color;
    ctx.fillRect(-s * 0.3, -s * 0.18, s * 0.6, s * 0.3);
    ctx.fillRect(-s * 0.34, s * 0.42, s * 0.68, s * 0.3);
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; rr(ctx, -s * 0.26, -s * 0.92, s * 0.52, s * 0.38, 4); ctx.fill();
    ctx.fillStyle = '#ffe66d'; circ(ctx, 0, -s * 0.73, s * 0.15); ctx.fill();
    ctx.fillStyle = o.color;
    tri(ctx, -s * 0.34, -s * 0.92, s * 0.34, -s * 0.92, 0, -s * 1.25); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,109,0.5)'; // beam to +x
    tri(ctx, s * 0.2, -s * 0.73, s * 1.05, -s * 1.0, s * 1.05, -s * 0.45); ctx.fill();
    ctx.fillStyle = '#33302a'; rr(ctx, -s * 0.1, s * 0.55, s * 0.2, s * 0.3, 3); ctx.fill();
  },
  house(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color; rr(ctx, -s * 0.62, -s * 0.05, s * 1.24, s * 0.9, 4); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    tri(ctx, -s * 0.78, -s * 0.05, s * 0.78, -s * 0.05, 0, -s * 0.78); ctx.fill(); // roof
    ctx.fillRect(s * 0.34, -s * 0.72, s * 0.2, s * 0.42); // chimney +x
    ctx.fillStyle = '#fff7e0';
    rr(ctx, -s * 0.46, s * 0.16, s * 0.3, s * 0.3, 3); ctx.fill();
    rr(ctx, s * 0.2, s * 0.16, s * 0.3, s * 0.3, 3); ctx.fill();
    ctx.fillStyle = '#5b3a29'; rr(ctx, -s * 0.13, s * 0.38, s * 0.26, s * 0.47, 3); ctx.fill();
    ctx.fillStyle = '#ffd166'; circ(ctx, s * 0.07, s * 0.62, s * 0.045); ctx.fill();
  },
  pine(ctx, o) {
    const s = o.s;
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-s * 0.09, s * 0.45, s * 0.18, s * 0.45);
    ctx.fillStyle = o.color;
    tri(ctx, -s * 0.68, s * 0.55, s * 0.68, s * 0.55, 0, -s * 0.25); ctx.fill();
    tri(ctx, -s * 0.54, s * 0.08, s * 0.54, s * 0.08, 0, -s * 0.68); ctx.fill();
    tri(ctx, -s * 0.38, -s * 0.38, s * 0.38, -s * 0.38, 0, -s * 1.05); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; // ornaments, asymmetric
    circ(ctx, s * 0.3, s * 0.3, s * 0.1); ctx.fill();
    circ(ctx, -s * 0.18, -s * 0.12, s * 0.09); ctx.fill();
    circ(ctx, s * 0.14, -s * 0.55, s * 0.08); ctx.fill();
    ctx.fillStyle = '#ffd166';
    tri(ctx, 0, -s * 1.28, s * 0.13, -s * 1.02, -s * 0.13, -s * 1.02); ctx.fill();
  },
  palm(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(4, s * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.quadraticCurveTo(s * 0.18, s * 0.1, s * 0.42, -s * 0.55); ctx.stroke();
    ctx.strokeStyle = o.color; ctx.lineWidth = Math.max(3, s * 0.12);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.05 + i * 0.24);
      ctx.beginPath();
      ctx.moveTo(s * 0.42, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.42 + Math.cos(a) * s * 0.55, -s * 0.55 - Math.sin(a) * s * 0.5,
        s * 0.42 + Math.cos(a) * s * 0.9, -s * 0.55 - Math.sin(a) * s * 0.35 + s * 0.3);
      ctx.stroke();
    }
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    circ(ctx, s * 0.3, -s * 0.42, s * 0.13); ctx.fill();
    circ(ctx, s * 0.55, -s * 0.4, s * 0.11); ctx.fill();
  },
  cactus(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    rr(ctx, -s * 0.22, -s * 0.85, s * 0.44, s * 1.7, s * 0.22); ctx.fill();
    rr(ctx, s * 0.22, -s * 0.35, s * 0.42, s * 0.24, s * 0.12); ctx.fill(); // arm +x
    rr(ctx, s * 0.42, -s * 0.72, s * 0.24, s * 0.6, s * 0.12); ctx.fill();
    rr(ctx, -s * 0.58, s * 0.05, s * 0.36, s * 0.22, s * 0.11); ctx.fill();
    rr(ctx, -s * 0.58, -s * 0.3, s * 0.22, s * 0.55, s * 0.11); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; circ(ctx, 0, -s * 0.92, s * 0.16); ctx.fill(); // flower
    ctx.fillStyle = '#fff7e0'; circ(ctx, 0, -s * 0.92, s * 0.07); ctx.fill();
  },
  tent(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    tri(ctx, -s * 0.9, s * 0.8, s * 0.9, s * 0.8, 0, -s * 0.75); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    tri(ctx, -s * 0.34, s * 0.8, s * 0.34, s * 0.8, 0, -s * 0.05); ctx.fill(); // door
    ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = Math.max(3, s * 0.08);
    ctx.beginPath(); ctx.moveTo(0, -s * 0.75); ctx.lineTo(0, -s * 1.05); ctx.stroke();
    ctx.fillStyle = o.color2;
    tri(ctx, 0, -s * 1.05, s * 0.45, -s * 0.94, 0, -s * 0.8); ctx.fill(); // flag
  },
  lantern(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = '#3a3348'; ctx.lineWidth = Math.max(2.5, s * 0.07);
    ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(0, -s * 0.62); ctx.stroke();
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s * 0.68, 0, 0, Math.PI * 2); ctx.fill();
    patternOverlay(ctx, o);
    ctx.strokeStyle = o.color2; ctx.lineWidth = Math.max(2.5, s * 0.07);
    for (const f of [-0.62, 0, 0.62]) {
      ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(f) * s * 0.55 + 2, s * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#3a3348';
    rr(ctx, -s * 0.26, -s * 0.78, s * 0.52, s * 0.16, 3); ctx.fill();
    rr(ctx, -s * 0.26, s * 0.62, s * 0.52, s * 0.16, 3); ctx.fill();
    ctx.strokeStyle = o.color2; ctx.lineWidth = Math.max(3, s * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, s * 0.78); ctx.lineTo(s * 0.18, s * 1.08); ctx.stroke(); // tassel bent +x
  },
  kite(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.95); ctx.lineTo(s * 0.62, -s * 0.1);
    ctx.lineTo(0, s * 0.85); ctx.lineTo(-s * 0.62, -s * 0.1); ctx.closePath(); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    tri(ctx, 0, -s * 0.95, s * 0.62, -s * 0.1, 0, -s * 0.1); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,50,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, s * 0.85);
    ctx.quadraticCurveTo(s * 0.4, s * 1.15, s * 0.15, s * 1.4); ctx.stroke();
    ctx.fillStyle = o.color2;
    tri(ctx, s * 0.3, s * 1.05, s * 0.55, s * 1.18, s * 0.28, s * 1.28); ctx.fill();
  },
  balloon(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.ellipse(0, -s * 0.42, s * 0.62, s * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    ctx.beginPath(); ctx.ellipse(s * 0.3, -s * 0.42, s * 0.22, s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,50,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.22); ctx.lineTo(-s * 0.24, s * 0.62);
    ctx.moveTo(s * 0.2, s * 0.22); ctx.lineTo(s * 0.24, s * 0.62); ctx.stroke();
    ctx.fillStyle = '#8a5a33'; rr(ctx, -s * 0.3, s * 0.62, s * 0.6, s * 0.36, 4); ctx.fill();
    ctx.fillStyle = o.color2; circ(ctx, s * 0.42, s * 0.55, s * 0.12); ctx.fill(); // sandbag +x
  },
  fish(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72, s * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    tri(ctx, -s * 0.62, 0, -s * 1.05, -s * 0.45, -s * 1.05, s * 0.45); ctx.fill(); // tail
    tri(ctx, -s * 0.05, -s * 0.38, s * 0.3, -s * 0.72, s * 0.42, -s * 0.3); ctx.fill(); // fin
    ctx.fillStyle = '#fff'; circ(ctx, s * 0.42, -s * 0.12, s * 0.14); ctx.fill();
    ctx.fillStyle = '#222'; circ(ctx, s * 0.46, -s * 0.12, s * 0.07); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s * 0.24, 0, s * 0.3, -1.1, 1.1); ctx.stroke(); // gill
  },
  coral(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = o.color; ctx.lineCap = 'round';
    const branch = (x, y, ang, len, w, depth) => {
      if (depth === 0 || len < 6) { ctx.fillStyle = o.color2; circ(ctx, x, y, Math.max(3, w * 0.7)); ctx.fill(); return; }
      const nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
      branch(nx, ny, ang - 0.45, len * 0.72, w * 0.72, depth - 1);
      branch(nx, ny, ang + 0.3, len * 0.78, w * 0.72, depth - 1);
    };
    branch(0, s * 0.85, -Math.PI / 2 + 0.18, s * 0.62, Math.max(5, s * 0.2), 3);
    patternOverlay(ctx, o);
  },
  shell(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.72);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      const r = s * (0.78 + (i % 2 ? 0.08 : 0));
      ctx.lineTo(Math.cos(a) * r, s * 0.72 + Math.sin(a) * r * 1.05);
    }
    ctx.closePath(); ctx.fill();
    patternOverlay(ctx, o);
    ctx.strokeStyle = o.color2; ctx.lineWidth = Math.max(2.5, s * 0.07);
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.beginPath(); ctx.moveTo(0, s * 0.72);
      ctx.lineTo(Math.cos(a) * s * 0.8, s * 0.72 + Math.sin(a) * s * 0.84); ctx.stroke();
    }
    ctx.fillStyle = '#fff7e0'; circ(ctx, s * 0.34, s * 0.3, s * 0.15); ctx.fill(); // pearl +x
  },
  star(ctx, o) {
    const s = o.s;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.85 : s * 0.38;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; circ(ctx, s * 0.16, -s * 0.05, s * 0.16); ctx.fill();
    ctx.fillStyle = '#33302a';
    circ(ctx, -s * 0.12, -s * 0.12, s * 0.055); ctx.fill();
    circ(ctx, s * 0.2, -s * 0.12, s * 0.055); ctx.fill();
  },
  flower(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = '#3e7d32'; ctx.lineWidth = Math.max(3, s * 0.1); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.quadraticCurveTo(s * 0.12, s * 0.4, 0, -s * 0.05); ctx.stroke();
    ctx.fillStyle = '#4c9a45';
    ctx.beginPath(); ctx.ellipse(s * 0.3, s * 0.55, s * 0.3, s * 0.14, -0.5, 0, Math.PI * 2); ctx.fill(); // leaf +x
    ctx.fillStyle = o.color;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * s * 0.42, -s * 0.38 + Math.sin(a) * s * 0.42, s * 0.3, s * 0.2, a, 0, Math.PI * 2);
      ctx.fill();
    }
    patternOverlay(ctx, { ...o, s: s * 0.9 });
    ctx.fillStyle = o.color2; circ(ctx, 0, -s * 0.38, s * 0.26); ctx.fill();
    ctx.fillStyle = '#8a5a1e'; circ(ctx, s * 0.08, -s * 0.44, s * 0.06); ctx.fill();
  },
  mushroom(ctx, o) {
    const s = o.s;
    ctx.fillStyle = '#f3e9d2'; rr(ctx, -s * 0.24, s * 0.05, s * 0.48, s * 0.75, s * 0.16); ctx.fill();
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.78, Math.PI, 0); ctx.closePath(); ctx.fill();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2;
    circ(ctx, -s * 0.38, -s * 0.3, s * 0.13); ctx.fill();
    circ(ctx, s * 0.22, -s * 0.48, s * 0.1); ctx.fill();
    circ(ctx, s * 0.48, -s * 0.12, s * 0.09); ctx.fill();
    ctx.fillStyle = '#33302a';
    circ(ctx, -s * 0.1, s * 0.42, s * 0.05); ctx.fill();
    circ(ctx, s * 0.12, s * 0.42, s * 0.05); ctx.fill();
  },
  telescope(ctx, o) {
    const s = o.s;
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = Math.max(3.5, s * 0.11); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.25); ctx.lineTo(-s * 0.5, s * 0.95);
    ctx.moveTo(0, s * 0.25); ctx.lineTo(s * 0.55, s * 0.95);
    ctx.moveTo(0, s * 0.25); ctx.lineTo(s * 0.05, s * 0.95);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -s * 0.1); ctx.rotate(-0.55);
    ctx.fillStyle = o.color; rr(ctx, -s * 0.75, -s * 0.2, s * 1.5, s * 0.4, s * 0.14); ctx.fill();
    ctx.fillStyle = o.color2; rr(ctx, s * 0.55, -s * 0.26, s * 0.3, s * 0.52, s * 0.1); ctx.fill();
    rr(ctx, -s * 0.95, -s * 0.11, s * 0.24, s * 0.22, 3); ctx.fill();
    ctx.restore();
    patternOverlay(ctx, o);
    ctx.fillStyle = o.color2; circ(ctx, s * 0.72, -s * 0.72, s * 0.13); ctx.fill(); // sparkle target
  },
};

export function drawObject(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.rot || 0);
  if (o.flip) ctx.scale(-1, 1);
  // soft shadow
  ctx.fillStyle = 'rgba(30,25,45,0.18)';
  ctx.beginPath(); ctx.ellipse(0, o.s * 0.92, o.s * 0.62, o.s * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  const painter = PAINTERS[o.kind] || PAINTERS.star;
  painter(ctx, o);
  ctx.restore();
}

export function paintPanel(ctx, levelData, objects) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, PANEL_W, PANEL_H); ctx.clip();
  paintBackdrop(ctx, levelData.theme, levelData.backdropSeed);
  const sorted = objects.slice().sort((a, b) => a.y - b.y);
  for (const o of sorted) drawObject(ctx, o);
  ctx.restore();
}
