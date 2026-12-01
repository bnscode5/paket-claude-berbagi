// Shared library for "Keunikan Angka Dua v2" (720x1280 vertical motlab video, 30 fps)
// Features: 5 transparent aligned character poses + 6 lip-sync viseme mouth sprites
// (X/A/B/C/D/O) driven by assets/lipsync.json + periodic natural eye blinks + subtle speaking nod.
// Page contract: canvas #c, renderAt(t), TOTAL, ready, EVENTS, ?t=, ?scale=

const W = 720;
const H = 1280;
const params = new URLSearchParams(location.search);
const SCALE = parseFloat(params.get('scale') || '1');
const cv = document.getElementById('c');
cv.width = Math.round(W * SCALE);
cv.height = Math.round(H * SCALE);
const ctx = cv.getContext('2d');

// Design tokens (editorial cream palette matching v1)
const C = {
  cream: '#FAF6EF',
  creamDeep: '#F1E9DB',
  creamLine: '#E6DCCB',
  dot: '#DFD4C0',
  card: '#FFFFFF',
  ink: '#181614',
  inkSoft: '#4A433B',
  muted: '#7B7166',
  orange: '#E4572E',
  orangeDark: '#BF3E19',
  orangeSoft: '#FCE5DD',
  blue: '#4EA8DE',
  blueDark: '#2B7FB3',
  blueSoft: '#E0F1FB',
  gold: '#F0B429',
  shadow: '#D9CEBC',
  shadowDark: 'rgba(24, 22, 20, 0.16)',
  subBg: 'rgba(22, 20, 18, 0.90)',
};

const SANS = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
const SERIF = '"C059", "Liberation Serif", "DejaVu Serif", Georgia, serif';
const MONO = '"Liberation Mono", "DejaVu Sans Mono", monospace';

// Exact timing & subtitles from audio/timing.json (identical to v1)
const SCENE_META = [
  { n: 1, start: 0.000,    dur: 4.640, sub: 'Dua pangkat dua pangkat dua, hasilnya enam belas. Kok bisa?' },
  { n: 2, start: 4.640,  dur: 5.400, sub: 'Hitung dari kiri. Dua pangkat dua = empat. Empat pangkat dua = enam belas.' },
  { n: 3, start: 10.040, dur: 6.480, sub: 'Hitung dari kanan. Dua pangkat dua = empat. Dua pangkat empat = enam belas.' },
  { n: 4, start: 16.520, dur: 5.800, sub: 'Sama persis! Ini kebetulan langka — urutan pangkat biasanya mengubah hasil.' },
  { n: 5, start: 22.320, dur: 3.240, sub: 'Sekarang naikkan satu tingkat. Menara empat angka dua!' },
  { n: 6, start: 25.560, dur: 4.480, sub: 'Hasilnya 65.536!' },
  { n: 7, start: 30.040, dur: 3.560, sub: 'Tambah satu tingkat lagi. Menara lima angka dua!' },
  { n: 8, start: 33.600, dur: 3.320, sub: 'Angkanya terlalu panjang untuk ditampilkan di layar.' },
  { n: 9, start: 36.920, dur: 5.560, sub: 'Jumlah digitnya saja: 19.729 digit!' },
  { n: 10, start: 42.480, dur: 5.640, sub: 'Dari enam belas ke sembilan belas ribu digit — hanya menambah satu angka dua.' },
];

// Deterministic math & easing helpers
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, b) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a)));
const outCubic = k => 1 - Math.pow(1 - clamp(k), 3);
const inOutCubic = k => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; };
const outExpo = k => { k = clamp(k); return k === 1 ? 1 : 1 - Math.pow(2, -10 * k); };
const outBack = (k, s = 1.55) => { k = clamp(k); const u = k - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
const springPop = k => {
  k = clamp(k);
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  return 1 - Math.exp(-7.5 * k) * Math.cos(10.5 * k);
};
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// --- Asset loading: 5 poses + 6 mouth sprites + anchors.json + lipsync.json ---
const POSE_NAMES = ['bicara', 'tunjuk', 'pikir', 'kaget', 'senang'];
const VISEME_NAMES = ['X', 'A', 'B', 'C', 'D', 'O'];

const POSES = {};
const MOUTHS = {};
let ANCHORS = {
  canvas: { w: 1024, h: 1024 },
  mouth: { x: 486, y: 456, spriteW: 172, spriteH: 124 },
  eyes: {
    left:  { cx: 404, cy: 326, rx: 58, ry: 36 },
    right: { cx: 584, cy: 330, rx: 58, ry: 36 },
    eyelidColor: '#FBCDA6',
    lashColor: '#2A1816',
  },
};
let LIPSYNC = null;

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(img);
    img.src = src;
  });
}

const assetsReady = Promise.all([
  ...POSE_NAMES.map(name => loadImage(`../assets/poses/pose-${name}.png`).then(img => { POSES[name] = img; })),
  ...VISEME_NAMES.map(v => loadImage(`../assets/mouths/mouth-${v}.png`).then(img => { MOUTHS[v] = img; })),
  fetch('../assets/poses/anchors.json').then(r => r.json()).then(j => { ANCHORS = j; }).catch(() => {}),
  fetch('../assets/lipsync.json').then(r => r.json()).then(j => { LIPSYNC = j; }).catch(() => {}),
]);

// Look up active viseme at local scene time t (0-based sceneIdx)
function getVisemeAt(sceneIdx, t) {
  if (!LIPSYNC || !LIPSYNC.scenes || !LIPSYNC.scenes[sceneIdx]) return 'X';
  const cues = LIPSYNC.scenes[sceneIdx].cues;
  if (!cues || !cues.length) return 'X';
  let v = 'X';
  for (let i = 0; i < cues.length; i++) {
    if (cues[i].t <= t + 0.001) v = cues[i].v;
    else break;
  }
  return v;
}

// Compute smooth blink amount 0..1 every ~3.4s using global video time
function getBlinkAmount(globalT) {
  const period = 3.45;
  const phase = (globalT + 1.15) % period;
  const blinkStart = 2.65;
  const dur = 0.15;
  if (phase < blinkStart || phase > blinkStart + dur) return 0;
  const u = (phase - blinkStart) / dur;
  // Fast close (0..0.35), brief hold (0.35..0.55), smooth open (0.55..1.0)
  if (u < 0.35) return outCubic(u / 0.35);
  if (u < 0.55) return 1.0;
  return 1.0 - outCubic((u - 0.55) / 0.45);
}

// Draw natural descending upper eyelid curtains over both eyes during brief blink frames
// When blink == 0 (~96% of frames), draws NOTHING so the milky right eye & dark left eye stay 100% original.
function drawEyeBlink(g, blink) {
  if (blink <= 0.02) return;
  const eyes = [ANCHORS.eyes.left, ANCHORS.eyes.right];
  const lidColor = ANCHORS.eyes.eyelidColor || '#FBCDA6';
  const lashColor = ANCHORS.eyes.lashColor || '#2A1816';

  for (const e of eyes) {
    g.save();
    // Clip to natural oval eye region
    g.beginPath();
    g.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
    g.clip();

    const topY = e.cy - e.ry - 6;
    const lidBottomY = lerp(e.cy - e.ry - 2, e.cy + e.ry * 0.68, blink);
    const archCurve = lerp(e.ry * 0.35, -e.ry * 0.15, blink);

    // Skin-toned upper eyelid gradient
    const grad = g.createLinearGradient(0, topY, 0, lidBottomY + 12);
    grad.addColorStop(0, lidColor);
    grad.addColorStop(0.82, '#F5BE94');
    grad.addColorStop(1, '#E0A178');

    g.beginPath();
    g.moveTo(e.cx - e.rx - 8, topY);
    g.lineTo(e.cx + e.rx + 8, topY);
    g.lineTo(e.cx + e.rx + 8, lidBottomY);
    g.quadraticCurveTo(e.cx, lidBottomY + archCurve, e.cx - e.rx - 8, lidBottomY);
    g.closePath();
    g.fillStyle = grad;
    g.fill();

    // Crisp upper eyelash line moving down with eyelid
    g.beginPath();
    g.moveTo(e.cx - e.rx * 0.94, lidBottomY - 1);
    g.quadraticCurveTo(e.cx, lidBottomY + archCurve + 2, e.cx + e.rx * 0.94, lidBottomY - 1);
    g.strokeStyle = lashColor;
    g.lineWidth = 6.5;
    g.lineCap = 'round';
    g.stroke();

    g.restore();
  }
}

// Draw full transparent speaking character (pose + lip-sync mouth + blink + subtle speaking nod)
// NEVER horizontally flips the character so the distinctive milky right eye (viewer's left) is ALWAYS preserved.
function drawSpeakingCharacter(g, cx, cy, drawSize, t, sceneIdx, opts = {}) {
  const {
    pose = 'bicara',    // 'bicara' | 'tunjuk' | 'pikir' | 'kaget' | 'senang'
    rot = 0.0,          // base slight lean radians
    popStart = 0.05,
    popDur = 0.38,
    shakeAmp = 0,       // micro-shake px (for shock/overflow)
    badge = null,       // optional small pill badge below feet
    badgeBg = C.orange,
    shadow = true,      // grounded shadow oval under shoes
  } = opts;

  const meta = SCENE_META[sceneIdx] || { start: 0, dur: 5 };
  const globalT = meta.start + t;
  const viseme = getVisemeAt(sceneIdx, t);
  const blink = getBlinkAmount(globalT);

  // Subtle natural speaking energy (gentle nod/bob when talking, calm breathing when silent)
  const speakEnergy = viseme === 'D' ? 1.0
    : (viseme === 'C' || viseme === 'O') ? 0.72
    : viseme === 'B' ? 0.45
    : viseme === 'A' ? 0.25 : 0.0;

  const pop = popDur > 0 ? springPop(prog(t, popStart, popStart + popDur)) : 1;
  const breathY = Math.sin(globalT * 2.2) * 2.2;
  const speakNodY = speakEnergy * Math.sin(globalT * 13.5) * 2.6;
  const speakTilt = (0.011 + speakEnergy * 0.014) * Math.sin(globalT * 4.8 + sceneIdx * 1.3);
  const shX = shakeAmp ? (hash(Math.floor(t * 30) * 3.1) - 0.5) * 2 * shakeAmp : 0;
  const shY = shakeAmp ? (hash(Math.floor(t * 30) * 7.7) - 0.5) * 2 * shakeAmp : 0;

  const poseImg = POSES[pose] || POSES.bicara;
  const mouthImg = MOUTHS[viseme] || MOUTHS.X;
  const canvasW = ANCHORS.canvas.w || 1024;
  const s = (drawSize / canvasW) * pop;

  // Ground contact shadow beneath feet (in world space before nod/tilt)
  if (shadow && pop > 0.1) {
    g.save();
    g.fillStyle = 'rgba(24, 22, 20, 0.13)';
    g.beginPath();
    g.ellipse(cx, cy + drawSize * 0.465, drawSize * 0.23 * pop, drawSize * 0.036 * pop, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  g.save();
  // Pivot around lower-mid body (feet/waist stay grounded while head nods slightly!)
  const pivotOffsetY = drawSize * 0.28;
  g.translate(cx + shX, cy + pivotOffsetY + breathY + speakNodY + shY);
  g.rotate(rot + speakTilt);
  g.translate(0, -pivotOffsetY);

  // Transform directly into 1024x1024 pose space centered at (0, 0)
  g.scale(s, s);
  g.translate(-canvasW / 2, -canvasW / 2);

  // 1. Pose body layer
  if (poseImg && poseImg.complete && poseImg.naturalWidth > 0) {
    g.drawImage(poseImg, 0, 0, canvasW, canvasW);
  }

  // 2. Lip-sync mouth sprite locked to exact anchor (486, 456)
  if (mouthImg && mouthImg.complete && mouthImg.naturalWidth > 0) {
    const mw = ANCHORS.mouth.spriteW || 172;
    const mh = ANCHORS.mouth.spriteH || 124;
    const mx = (ANCHORS.mouth.x || 486) - mw / 2;
    const my = (ANCHORS.mouth.y || 456) - mh / 2;
    g.drawImage(mouthImg, mx, my, mw, mh);
  }

  // 3. Periodic natural blink (brief upper eyelid curtain)
  drawEyeBlink(g, blink);

  g.restore();

  // Optional crisp pill badge tucked cleanly below shoes (zero overlap)
  if (badge && pop > 0.2) {
    g.save();
    g.translate(cx, cy + drawSize * 0.515);
    g.scale(pop, pop);
    g.font = `800 15px ${SANS}`;
    const bw = g.measureText(badge).width + 24;
    const bh = 28;
    rr(g, -bw / 2 + 2, -bh / 2 + 3, bw, bh, 14);
    g.fillStyle = C.shadow;
    g.fill();
    rr(g, -bw / 2, -bh / 2, bw, bh, 14);
    g.fillStyle = badgeBg;
    g.fill();
    g.lineWidth = 2.2;
    g.strokeStyle = C.ink;
    g.stroke();
    g.fillStyle = '#FFFFFF';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(badge, 0, 1);
    g.restore();
  }
}

// Round-rect path helper
function rr(g, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.roundRect(x, y, w, h, rad);
}

// Background with cream fill, subtle drifting dot pattern, editorial motif, and 10-scene progress bar
function drawBg(g, t, motif, sceneIdx, sceneDur) {
  g.fillStyle = C.cream;
  g.fillRect(0, 0, W, H);

  // Subtle drifting dot matrix
  const step = 28;
  const dyOff = (t * 8) % step;
  g.fillStyle = C.dot;
  for (let y = -step + dyOff; y < H + step; y += step) {
    for (let x = 14; x < W; x += step) {
      g.beginPath();
      g.arc(x, y, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Editorial background motif
  g.save();
  if (motif === 'radar') {
    const cx = W / 2, cy = 460;
    g.strokeStyle = C.creamLine;
    g.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
      const r = 110 * i + (t * 10) % 110;
      g.globalAlpha = clamp(1 - r / 680, 0.15, 0.65);
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 0.45;
    g.beginPath();
    g.moveTo(cx, 120); g.lineTo(cx, 820);
    g.moveTo(40, cy); g.lineTo(W - 40, cy);
    g.stroke();
  } else if (motif === 'grid-left') {
    g.fillStyle = 'rgba(228, 87, 46, 0.045)';
    g.fillRect(0, 0, W * 0.56, H);
    g.strokeStyle = C.creamLine;
    g.lineWidth = 1.5;
    for (let x = 64; x < W; x += 64) {
      g.beginPath(); g.moveTo(x, 120); g.lineTo(x, 1100); g.stroke();
    }
    g.strokeStyle = 'rgba(228, 87, 46, 0.14)';
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const y = 240 + i * 210 + ((t * 18) % 210) - 105;
      g.beginPath(); g.moveTo(18, y); g.lineTo(36, y + 18); g.lineTo(18, y + 36); g.stroke();
    }
  } else if (motif === 'grid-right') {
    g.fillStyle = 'rgba(78, 168, 222, 0.055)';
    g.fillRect(W * 0.44, 0, W * 0.56, H);
    g.strokeStyle = C.creamLine;
    g.lineWidth = 1.5;
    for (let x = 64; x < W; x += 64) {
      g.beginPath(); g.moveTo(x, 120); g.lineTo(x, 1100); g.stroke();
    }
    g.strokeStyle = 'rgba(78, 168, 222, 0.18)';
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const y = 240 + i * 210 + ((t * 18) % 210) - 105;
      g.beginPath(); g.moveTo(W - 18, y); g.lineTo(W - 36, y + 18); g.lineTo(W - 18, y + 36); g.stroke();
    }
  } else if (motif === 'split') {
    g.fillStyle = 'rgba(228, 87, 46, 0.045)';
    g.fillRect(0, 0, W / 2, H);
    g.fillStyle = 'rgba(78, 168, 222, 0.05)';
    g.fillRect(W / 2, 0, W / 2, H);
    g.strokeStyle = C.creamLine;
    g.lineWidth = 2;
    g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(W / 2, 130); g.lineTo(W / 2, 1080); g.stroke();
    g.setLineDash([]);
  } else if (motif === 'stairs') {
    g.fillStyle = C.creamDeep;
    for (let i = 0; i < 6; i++) {
      const bw = 120;
      const bh = 160 + i * 110;
      g.fillRect(i * bw, H - bh - 120, bw - 8, bh + 120);
    }
    g.strokeStyle = C.creamLine;
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = 920 - i * 155;
      g.beginPath(); g.moveTo(40, y); g.lineTo(W - 40, y); g.stroke();
    }
  } else if (motif === 'burst') {
    const cx = W / 2, cy = 460;
    const rays = 18;
    const rot = t * 0.08;
    g.fillStyle = 'rgba(232, 222, 203, 0.55)';
    for (let i = 0; i < rays; i++) {
      const a0 = rot + (i / rays) * Math.PI * 2;
      const a1 = a0 + (0.42 / rays) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, 900, a0, a1);
      g.closePath();
      g.fill();
    }
  } else if (motif === 'warning') {
    g.strokeStyle = 'rgba(228, 87, 46, 0.09)';
    g.lineWidth = 14;
    const shift = (t * 28) % 44;
    for (let d = -H; d < W + H; d += 44) {
      g.beginPath();
      g.moveTo(d + shift, 120);
      g.lineTo(d + shift - 280, 1100);
      g.stroke();
    }
  }
  g.restore();

  // Subtle corner editorial frame ticks
  g.save();
  g.strokeStyle = '#CFC3AE';
  g.lineWidth = 2;
  const m = 28;
  g.beginPath();
  g.moveTo(m, 118); g.lineTo(m, 102); g.lineTo(m + 16, 102);
  g.moveTo(W - m, 118); g.lineTo(W - m, 102); g.lineTo(W - m - 16, 102);
  g.stroke();
  g.restore();

  // 10-segment chapter progress bar at y = 66
  if (typeof sceneIdx === 'number') {
    const barX = 48, barW = W - 96, gap = 7;
    const segW = (barW - gap * 9) / 10;
    const barY = 66, barH = 6;
    for (let i = 0; i < 10; i++) {
      const sx = barX + i * (segW + gap);
      rr(g, sx, barY, segW, barH, 3);
      g.fillStyle = '#E2D8C7';
      g.fill();
      if (i < sceneIdx) {
        rr(g, sx, barY, segW, barH, 3);
        g.fillStyle = C.ink;
        g.fill();
      } else if (i === sceneIdx) {
        const fillW = Math.max(6, segW * clamp(t / Math.max(0.01, sceneDur)));
        rr(g, sx, barY, fillW, barH, 3);
        g.fillStyle = C.orange;
        g.fill();
      }
    }
    g.font = `700 16px ${SANS}`;
    g.fillStyle = C.muted;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(`${String(sceneIdx + 1).padStart(2, '0')} / 10`, W - 48, barY - 6);
    g.textAlign = 'left';
    g.fillText('KEUNIKAN ANGKA DUA', 48, barY - 6);
  }
}

// Tactile rounded white card with flat offset shadow (ZERO shadowBlur)
function drawCard(g, x, y, w, h, opts = {}) {
  const {
    r = 28,
    fill = C.card,
    border = C.ink,
    borderWidth = 3,
    shadowDx = 7,
    shadowDy = 9,
    shadowColor = C.shadow,
  } = opts;
  g.save();
  if (shadowDx || shadowDy) {
    rr(g, x + shadowDx, y + shadowDy, w, h, r);
    g.fillStyle = shadowColor;
    g.fill();
  }
  rr(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (borderWidth > 0) {
    g.lineWidth = borderWidth;
    g.strokeStyle = border;
    g.stroke();
  }
  g.restore();
}

// Capsule pill badge centered at (cx, cy)
function drawPill(g, cx, cy, text, opts = {}) {
  const {
    bg = C.orange,
    fg = '#FFFFFF',
    border = C.ink,
    borderWidth = 2.5,
    fontSize = 22,
    padX = 26,
    height = 46,
    shadowDx = 4,
    shadowDy = 5,
    shadowColor = C.shadow,
    letterSpacing = 1.5,
    italic = false,
  } = opts;
  g.save();
  g.font = italic ? `italic 600 ${fontSize}px ${SERIF}` : `800 ${fontSize}px ${SANS}`;
  const tw = measureSpaced(g, text, letterSpacing);
  const w = tw + padX * 2;
  const h = height;
  const x = cx - w / 2;
  const y = cy - h / 2;
  if (shadowDx || shadowDy) {
    rr(g, x + shadowDx, y + shadowDy, w, h, h / 2);
    g.fillStyle = shadowColor;
    g.fill();
  }
  rr(g, x, y, w, h, h / 2);
  g.fillStyle = bg;
  g.fill();
  if (borderWidth > 0) {
    g.lineWidth = borderWidth;
    g.strokeStyle = border;
    g.stroke();
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  drawSpacedText(g, text, cx, cy + 1, letterSpacing);
  g.restore();
  return { x, y, w, h };
}

function measureSpaced(g, text, spacing) {
  if (!spacing) return g.measureText(text).width;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += g.measureText(text[i]).width + (i < text.length - 1 ? spacing : 0);
  }
  return w;
}

function drawSpacedText(g, text, cx, cy, spacing) {
  if (!spacing) {
    g.fillText(text, cx, cy);
    return;
  }
  const total = measureSpaced(g, text, spacing);
  let x = cx - total / 2;
  const prevAlign = g.textAlign;
  g.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    g.fillText(text[i], x, cy);
    x += g.measureText(text[i]).width + spacing;
  }
  g.textAlign = prevAlign;
}

// Visual exponent tower ("menara / tangga pangkat")
function drawPowerTower(g, count, cx, baseY, baseSize, opts = {}) {
  const {
    t = 10,
    startTimes = null,
    highlightIdx = -1,
    highlightColor = C.orange,
    color = C.ink,
    showSteps = false,
    stepFill = C.creamDeep,
    stepStroke = C.creamLine,
    groupBracket = null,
    digits = null,
  } = opts;

  const scales = [1.0, 0.72, 0.56, 0.45, 0.37];
  const raw = [];
  let px = 0, py = 0;
  for (let i = 0; i < count; i++) {
    const sc = scales[Math.min(i, scales.length - 1)];
    const sz = baseSize * sc;
    if (i > 0) {
      const prevSz = baseSize * scales[Math.min(i - 1, scales.length - 1)];
      px += prevSz * 0.54;
      py -= prevSz * 0.44;
    }
    raw.push({ x: px, y: py, size: sz, digit: digits ? digits[i] : '2' });
  }
  const minX = raw[0].x - raw[0].size * 0.32;
  const maxX = raw[raw.length - 1].x + raw[raw.length - 1].size * 0.34;
  const shiftX = cx - (minX + maxX) / 2;
  const pts = raw.map(p => ({ ...p, x: p.x + shiftX, y: baseY + p.y }));

  g.save();
  if (showSteps) {
    for (let i = 0; i < pts.length; i++) {
      const st = startTimes ? startTimes[i] : 0;
      const k = outCubic(prog(t, st, st + 0.32));
      if (k <= 0.01) continue;
      const p = pts[i];
      const stepW = p.size * 0.72;
      const stepTop = p.y + p.size * 0.08;
      const stepBot = baseY + baseSize * 0.16;
      const h = Math.max(10, (stepBot - stepTop) * k);
      g.save();
      g.globalAlpha = k;
      rr(g, p.x - stepW / 2, stepBot - h, stepW, h, 10);
      g.fillStyle = i === highlightIdx ? C.orangeSoft : stepFill;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = i === highlightIdx ? highlightColor : stepStroke;
      g.stroke();

      g.font = `800 15px ${SANS}`;
      g.fillStyle = i === highlightIdx ? highlightColor : C.muted;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${i + 1}`, p.x, stepBot - 15);
      g.restore();
    }
  }

  if (groupBracket) {
    const a = pts[groupBracket.from];
    const b = pts[groupBracket.to];
    const gx = Math.min(a.x - a.size * 0.34, b.x - b.size * 0.34) - 5;
    const gy = Math.min(a.y - a.size * 0.78, b.y - b.size * 0.78) - 6;
    const gx2 = Math.max(a.x + a.size * 0.36, b.x + b.size * 0.36) + 8;
    const gy2 = Math.max(a.y + a.size * 0.14, b.y + b.size * 0.14) + 6;
    const gk = outCubic(prog(t, groupBracket.t || 0, (groupBracket.t || 0) + 0.35));
    if (gk > 0.01) {
      g.save();
      g.globalAlpha = gk;
      rr(g, gx, gy, gx2 - gx, gy2 - gy, 14);
      g.fillStyle = groupBracket.bg || C.blueSoft;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = groupBracket.color || C.blue;
      g.stroke();
      g.restore();
    }
  }

  for (let i = 0; i < pts.length; i++) {
    const st = startTimes ? startTimes[i] : 0;
    const k = springPop(prog(t, st, st + 0.42));
    if (k <= 0.01) continue;
    const p = pts[i];
    const isHi = i === highlightIdx;
    g.save();
    g.translate(p.x, p.y - p.size * 0.32 + (1 - clamp(k)) * 22);
    g.scale(k, k);
    g.translate(0, p.size * 0.32);

    if (isHi) {
      g.beginPath();
      g.arc(0, -p.size * 0.34, p.size * 0.54, 0, Math.PI * 2);
      g.fillStyle = highlightColor === C.blue ? C.blueSoft : C.orangeSoft;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = highlightColor;
      g.stroke();
    }

    g.font = `900 ${Math.round(p.size)}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = isHi ? 'rgba(228,87,46,0.22)' : 'rgba(24,22,20,0.10)';
    g.fillText(p.digit, 3, 4);
    g.fillStyle = isHi ? highlightColor : color;
    g.fillText(p.digit, 0, 0);
    g.restore();
  }

  g.restore();
  return pts;
}

// Code-drawn speech bubble with tail
function drawSpeechBubble(g, x, y, w, h, tailSide, line1, line2, t, opts = {}) {
  const { start = 0.3, accent = C.orange, fill = '#FFFFFF' } = opts;
  const k = springPop(prog(t, start, start + 0.38));
  if (k <= 0.01) return;
  const cx = x + w / 2, cy = y + h / 2;
  g.save();
  g.translate(cx, cy);
  g.scale(k, k);
  g.translate(-cx, -cy);

  const r = 24;
  g.save();
  g.translate(5, 7);
  bubblePath(g, x, y, w, h, r, tailSide);
  g.fillStyle = C.shadow;
  g.fill();
  g.restore();

  bubblePath(g, x, y, w, h, r, tailSide);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (line2) {
    g.font = `800 32px ${SANS}`;
    g.fillStyle = accent;
    g.fillText(line1, cx, cy - 16);
    g.font = `italic 600 24px ${SERIF}`;
    g.fillStyle = C.inkSoft;
    g.fillText(line2, cx, cy + 20);
  } else {
    g.font = `800 34px ${SANS}`;
    g.fillStyle = accent;
    g.fillText(line1, cx, cy + 1);
  }
  g.restore();
}

function bubblePath(g, x, y, w, h, r, tailSide) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (tailSide === 'left') {
    const ty = y + h * 0.56;
    g.moveTo(x + 2, ty - 14);
    g.lineTo(x - 24, ty + 8);
    g.lineTo(x + 2, ty + 18);
    g.closePath();
  } else if (tailSide === 'right') {
    const ty = y + h * 0.56;
    g.moveTo(x + w - 2, ty - 14);
    g.lineTo(x + w + 24, ty + 8);
    g.lineTo(x + w - 2, ty + 18);
    g.closePath();
  }
}

// Code-drawn thought bubble with rising dots
function drawThoughtBubble(g, cx, cy, w, h, fromX, fromY, mainText, subText, t, start = 0.4) {
  const k = springPop(prog(t, start, start + 0.45));
  if (k <= 0.01) return;
  g.save();
  for (let i = 0; i < 3; i++) {
    const dk = springPop(prog(t, start + i * 0.08, start + i * 0.08 + 0.25));
    const f = (i + 0.7) / 3.4;
    const dx = lerp(fromX, cx - w * 0.52 - 6, f);
    const dy = lerp(fromY, cy + h * 0.16, f);
    const dr = (6 + i * 3.8) * dk;
    if (dr > 0.5) {
      g.beginPath(); g.arc(dx + 2.5, dy + 3.5, dr, 0, Math.PI * 2); g.fillStyle = C.shadow; g.fill();
      g.beginPath(); g.arc(dx, dy, dr, 0, Math.PI * 2); g.fillStyle = '#FFFFFF'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = C.ink; g.stroke();
    }
  }
  g.translate(cx, cy);
  g.scale(k, k);
  const x = -w / 2, y = -h / 2;
  drawCard(g, x, y, w, h, { r: 36, borderWidth: 3, shadowDx: 6, shadowDy: 8 });
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 54px ${SANS}`;
  g.fillStyle = C.orange;
  g.fillText(mainText, 0, subText ? -18 : 2);
  if (subText) {
    g.font = `italic 600 22px ${SERIF}`;
    g.fillStyle = C.inkSoft;
    g.fillText(subText, 0, 28);
  }
  g.restore();
}

// Animated curved pointing arrow drawn in code
function drawCurvedArrow(g, x1, y1, qx, qy, x2, y2, color, k, width = 6) {
  k = clamp(k);
  if (k <= 0.02) return;
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const steps = 28;
  const maxI = Math.max(1, Math.floor(steps * k));
  let lx = x1, ly = y1, px = x1, py = y1;
  g.beginPath();
  g.moveTo(x1, y1);
  for (let i = 1; i <= maxI; i++) {
    const u = i / steps;
    const inv = 1 - u;
    px = lx; py = ly;
    lx = inv * inv * x1 + 2 * inv * u * qx + u * u * x2;
    ly = inv * inv * y1 + 2 * inv * u * qy + u * u * y2;
    g.lineTo(lx, ly);
  }
  g.stroke();

  const ang = Math.atan2(ly - py, lx - px);
  const head = 17;
  g.beginPath();
  g.moveTo(lx, ly);
  g.lineTo(lx - head * Math.cos(ang - 0.5), ly - head * Math.sin(ang - 0.5));
  g.moveTo(lx, ly);
  g.lineTo(lx - head * Math.cos(ang + 0.5), ly - head * Math.sin(ang + 0.5));
  g.stroke();
  g.restore();
}

// Comic shock lines + exclamation marks around character
function drawShockProps(g, cx, cy, spanW, t, start = 0.25) {
  const k = springPop(prog(t, start, start + 0.35));
  if (k <= 0.01) return;
  const pulse = 1 + 0.07 * Math.sin(t * 10);
  g.save();
  const rays = [
    { x: cx - spanW / 2 - 22, y: cy - 72, ang: -2.65, len: 36, c: C.orange },
    { x: cx - spanW / 2 - 34, y: cy - 22, ang: -3.05, len: 42, c: C.ink },
    { x: cx - spanW / 2 - 26, y: cy + 32, ang: 2.75,  len: 32, c: C.blue },
    { x: cx + spanW / 2 + 22, y: cy - 72, ang: -0.49, len: 36, c: C.orange },
    { x: cx + spanW / 2 + 34, y: cy - 22, ang: -0.09, len: 42, c: C.ink },
    { x: cx + spanW / 2 + 26, y: cy + 32, ang: 0.39,  len: 32, c: C.blue },
  ];
  g.lineCap = 'round';
  for (const r of rays) {
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.ang);
    g.strokeStyle = r.c;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(r.len * k * pulse, 0);
    g.stroke();
    g.restore();
  }

  const badges = [
    { x: cx - spanW / 2 - 78, y: cy - 36, txt: '!', rot: -0.22, bg: C.orange },
    { x: cx + spanW / 2 + 78, y: cy - 30, txt: '!!', rot: 0.18, bg: C.blue },
  ];
  for (const b of badges) {
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.rot);
    g.scale(k * pulse, k * pulse);
    drawCard(g, -34, -36, 68, 72, { r: 20, fill: b.bg, borderWidth: 3, shadowDx: 4, shadowDy: 6 });
    g.font = `900 40px ${SANS}`;
    g.fillStyle = '#FFFFFF';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(b.txt, 0, 2);
    g.restore();
  }
  g.restore();
}

// Deterministic festive confetti (orange, sky-blue, warm gold)
function drawConfetti(g, cx, cy, spreadX, spreadY, t, seed = 1, count = 28) {
  const colors = [C.orange, C.blue, C.gold, C.ink];
  g.save();
  for (let i = 0; i < count; i++) {
    const h1 = hash(seed * 100 + i * 3.1);
    const h2 = hash(seed * 100 + i * 7.3);
    const h3 = hash(seed * 100 + i * 13.7);
    const h4 = hash(seed * 100 + i * 19.9);
    const delay = h1 * 0.45;
    const lt = Math.max(0, t - delay);
    const burst = outExpo(prog(lt, 0, 0.75));
    const driftY = lt * (16 + h2 * 24);
    const swayX = Math.sin(lt * (2.5 + h3 * 2.5) + h4 * 6) * 14;
    const ang = (h1 - 0.5) * Math.PI * 1.4 - Math.PI / 2;
    const dist = (0.45 + h2 * 0.75) * burst;
    const px = cx + Math.cos(ang) * spreadX * dist + swayX;
    const py = cy + Math.sin(ang) * spreadY * dist + driftY * 0.45 - 20 * burst;
    const alpha = clamp(prog(lt, 0, 0.15)) * 0.95;
    if (alpha <= 0.02) continue;

    g.save();
    g.globalAlpha = alpha;
    g.translate(px, py);
    g.rotate(h4 * Math.PI * 2 + lt * (1.8 + h3 * 2.2) * (i % 2 ? 1 : -1));
    g.fillStyle = colors[i % colors.length];
    const kind = i % 3;
    if (kind === 0) {
      g.fillRect(-8, -4, 16, 8);
    } else if (kind === 1) {
      g.beginPath(); g.arc(0, 0, 5.5, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath();
      g.moveTo(0, -8); g.lineTo(5, 0); g.lineTo(0, 8); g.lineTo(-5, 0);
      g.closePath(); g.fill();
    }
    g.restore();
  }
  g.restore();
}

// Indonesian subtitle inside a dark semi-transparent rounded pill at y ~ 1172
function drawSubtitle(g, text, t) {
  if (!text) return;
  const k = outCubic(prog(t, 0.0, 0.2));
  g.save();
  g.globalAlpha = k;
  const fontSize = 23;
  g.font = `700 ${fontSize}px ${SANS}`;
  const maxTextW = 588;

  const words = text.split(' ');
  const fullW = g.measureText(text).width;
  let lines = [text];
  if (fullW > maxTextW) {
    let bestSplit = Math.ceil(words.length / 2);
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = g.measureText(l1).width;
      const w2 = g.measureText(l2).width;
      if (w1 <= maxTextW && w2 <= maxTextW) {
        const diff = Math.abs(w1 - w2);
        if (diff < bestDiff) { bestDiff = diff; bestSplit = i; }
      }
    }
    lines = [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  const lineH = 31;
  const padX = 28;
  const padY = 16;
  const maxLineW = Math.max(...lines.map(l => g.measureText(l).width));
  const boxW = Math.min(652, maxLineW + padX * 2);
  const boxH = lines.length * lineH + padY * 2 - 4;
  const cy = 1172 + (1 - k) * 10;
  const x = (W - boxW) / 2;
  const y = cy - boxH / 2;

  rr(g, x, y, boxW, boxH, 22);
  g.fillStyle = C.subBg;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  g.stroke();

  g.fillStyle = '#FFFFFF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const startY = cy - ((lines.length - 1) * lineH) / 2;
  for (let i = 0; i < lines.length; i++) {
    g.fillText(lines[i], W / 2, startY + i * lineH);
  }
  g.restore();
}

// Register a scene with exact motlab page contract
function makeScene(sceneIndexZeroBased, drawFn, events = []) {
  const meta = SCENE_META[sceneIndexZeroBased];
  window.TOTAL = meta.dur;
  window.EVENTS = events;
  window.renderAt = function renderAt(t) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.globalAlpha = 1;
    drawFn(ctx, t, meta);
    drawSubtitle(ctx, meta.sub, t);
  };
  window.ready = Promise.all([document.fonts.ready.catch(() => {}), assetsReady]).then(() => {
    if (params.has('t') || window.top !== window) {
      window.renderAt(parseFloat(params.get('t') || '0'));
    } else {
      requestAnimationFrame(function loop(ms) {
        window.renderAt((ms / 1000) % meta.dur);
        requestAnimationFrame(loop);
      });
    }
    return true;
  });
}
