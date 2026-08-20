// Ruled paper that turns clicks into ridgeline "chord" mountains.

const BG = [229, 227, 221];
const ROW_SPACING = 34;
const TOP_MARGIN = 90;
const BOTTOM_MARGIN = 20;

const PALETTE = [
  [244, 196, 48],  // yellow
  [76, 175, 108],  // green
  [244, 168, 200], // pink
  [79, 111, 242],  // blue
  [242, 96, 60],   // orange/red
];

const GROW_DURATION = 700;
const RIPPLE_DELAY = 320;

let rows = [];
let mountains = [];
let ripples = [];
let pendingTriggers = [];
let paletteIndex = 0;
let muted = false;
let radiusSlider, radiusValueSpan;

function setup() {
  createControls();
  const w = Math.min(windowWidth, 720);
  const h = Math.min(windowHeight, 840);
  createCanvas(w, h);
  computeRows();
}

function createControls() {
  const panel = createDiv('');
  panel.id('controls');

  const label = createSpan('Ripple trigger radius');
  label.parent(panel);

  radiusSlider = createSlider(40, 400, 160, 1);
  radiusSlider.parent(panel);

  radiusValueSpan = createSpan('160px');
  radiusValueSpan.parent(panel);
  radiusSlider.input(() => radiusValueSpan.html(`${radiusSlider.value()}px`));
}

function windowResized() {
  const w = Math.min(windowWidth, 720);
  const h = Math.min(windowHeight, 840);
  resizeCanvas(w, h);
  computeRows();
}

function computeRows() {
  rows = [];
  for (let y = TOP_MARGIN; y <= height - BOTTOM_MARGIN; y += ROW_SPACING) {
    rows.push(y);
  }
}

function draw() {
  background(BG[0], BG[1], BG[2]);

  noFill();
  stroke(50, 50, 50, 130);
  strokeWeight(1);
  for (const y of rows) {
    line(0, y, width, y);
  }

  const sorted = [...mountains].sort((a, b) => a.baseline - b.baseline);
  for (const m of sorted) {
    if (m.progress < 1) {
      m.progress = Math.min(1, m.progress + deltaTime / GROW_DURATION);
    }
    drawMountain(m, easeOutCubic(m.progress));
  }

  updateRipples();
  drawUI();
}

function updateRipples() {
  const now = millis();

  noFill();
  for (const rip of ripples) {
    const t = constrain((now - rip.born) / RIPPLE_DELAY, 0, 1);
    const r = lerp(6, rip.radius, easeOutCubic(t));
    stroke(60, 60, 60, 160 * (1 - t));
    strokeWeight(1.5);
    circle(rip.x, rip.y, r * 2);
  }
  ripples = ripples.filter(rip => now - rip.born < RIPPLE_DELAY);

  for (const trig of pendingTriggers) {
    if (now >= trig.fireAt) {
      spawnMountain(trig.x, trig.rowY);
    }
  }
  pendingTriggers = pendingTriggers.filter(trig => now < trig.fireAt);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function bumpHeight(m, x, amp) {
  let h = gaussian(x, m.peakX, m.sigma, amp);
  for (const s of m.secondary) {
    h = Math.max(h, gaussian(x, m.peakX + s.dx, s.sigma, amp * s.scale));
  }
  return h;
}

function gaussian(x, mu, sigma, amp) {
  const d = (x - mu) / sigma;
  return amp * Math.exp(-0.5 * d * d);
}

function drawMountain(m, eased) {
  const ctx = drawingContext;
  const step = 4;
  const bodyDepth = ROW_SPACING * 3;
  const amp = m.amplitude * eased;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, m.baseline);
  for (let x = 0; x <= width; x += step) {
    ctx.lineTo(x, m.baseline - bumpHeight(m, x, amp));
  }
  ctx.lineTo(width, m.baseline + bodyDepth);
  ctx.lineTo(0, m.baseline + bodyDepth);
  ctx.closePath();
  ctx.clip();

  const [r, g, b] = m.color;
  const grad = ctx.createLinearGradient(0, m.baseline - amp, 0, m.baseline + bodyDepth);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.4, `rgba(${r},${g},${b},0.45)`);
  grad.addColorStop(0.75, `rgba(${r},${g},${b},0.08)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, m.baseline - amp - 20, width, amp + bodyDepth + 40);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(35,35,35,0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, m.baseline - bumpHeight(m, 0, amp));
  for (let x = 0; x <= width; x += step) {
    ctx.lineTo(x, m.baseline - bumpHeight(m, x, amp));
  }
  ctx.stroke();
  ctx.restore();
}

function drawUI() {
  noStroke();
  fill(90, 90, 90, 220);
  const badgeW = 60, badgeH = 32;
  rect(width - badgeW - 20, 20, badgeW, badgeH, badgeH / 2);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(14);
  text('1/4', width - badgeW / 2 - 20, 20 + badgeH / 2 + 1);

  const mx = width - 20 - 22, my = height - 20 - 22;
  fill(70, 70, 70, 220);
  circle(mx, my, 44);
  stroke(255);
  strokeWeight(2);
  noFill();
  line(mx - 10, my - 6, mx - 10, my + 6);
  line(mx - 10, my - 6, mx - 2, my - 6);
  line(mx - 10, my + 6, mx - 2, my + 6);
  line(mx - 2, my - 10, mx - 2, my + 10);
  if (muted) {
    line(mx - 14, my - 14, mx + 8, my + 14);
  } else {
    noFill();
    arc(mx + 2, my, 16, 20, -PI / 3, PI / 3);
  }
}

function nearestRow(y) {
  let nearest = rows[0];
  let best = Infinity;
  for (const r of rows) {
    const d = Math.abs(r - y);
    if (d < best) { best = d; nearest = r; }
  }
  return nearest;
}

function spawnMountain(x, rowY) {
  const color = PALETTE[paletteIndex % PALETTE.length];
  paletteIndex++;

  mountains.push({
    baseline: rowY,
    peakX: x,
    amplitude: random(ROW_SPACING * 1.2, ROW_SPACING * 6),
    sigma: random(70, 130),
    color,
    progress: 0,
    secondary: [
      { dx: random(60, 160) * (random() < 0.5 ? -1 : 1), sigma: random(40, 90), scale: random(0.3, 0.7) },
    ],
  });
}

function mousePressed() {
  if (mouseX < 0 || mouseY < 0 || mouseX > width || mouseY > height) return;

  const mx = width - 20 - 22, my = height - 20 - 22;
  if (dist(mouseX, mouseY, mx, my) < 22) {
    muted = !muted;
    return;
  }

  const clickRow = nearestRow(mouseY);
  spawnMountain(mouseX, clickRow);

  const radius = radiusSlider.value();
  const angle = random(TWO_PI);
  const dist_ = random(radius * 0.3, radius);
  const rippleX = constrain(mouseX + cos(angle) * dist_, 0, width);
  const rippleY = constrain(mouseY + sin(angle) * dist_, rows[0], rows[rows.length - 1]);
  const rippleRow = nearestRow(rippleY);

  ripples.push({ x: mouseX, y: mouseY, born: millis(), radius });
  pendingTriggers.push({ x: rippleX, rowY: rippleRow, fireAt: millis() + RIPPLE_DELAY });
}

function keyPressed() {
  if (key === 'r' || key === 'R') {
    mountains = [];
    ripples = [];
    pendingTriggers = [];
  }
}
