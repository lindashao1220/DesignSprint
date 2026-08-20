const W = 660, H = 660, SPACING = 20, STEP = 4;
const ANIM_MS = 700;

const DEFAULT_CONFIG = {
  impactRadius: 120,
  impactForce: 0.9,
  autoCascade: true,
  maxCascadeDepth: 2,
  cascadeBurstMin: 2,
  cascadeBurstMax: 4,
};

let config = { ...DEFAULT_CONFIG };
let attractors = [];
let radiusSlider;
let forceSlider;
let cascadeToggle;
let radiusValue;
let forceValue;
let resetButton;

function setup() {
  createCanvas(W, H);

  radiusSlider = document.getElementById('radiusSlider');
  forceSlider = document.getElementById('forceSlider');
  cascadeToggle = document.getElementById('cascadeToggle');
  radiusValue = document.getElementById('radiusValue');
  forceValue = document.getElementById('forceValue');
  resetButton = document.getElementById('resetButton');

  if (radiusSlider) {
    radiusSlider.addEventListener('input', () => {
      config.impactRadius = Number(radiusSlider.value);
      updateControlLabels();
    });
  }

  if (forceSlider) {
    forceSlider.addEventListener('input', () => {
      config.impactForce = Number(forceSlider.value);
      updateControlLabels();
    });
  }

  if (cascadeToggle) {
    cascadeToggle.addEventListener('change', () => {
      config.autoCascade = cascadeToggle.checked;
    });
  }

  if (resetButton) {
    resetButton.addEventListener('click', () => {
      attractors = [];
    });
  }

  updateControlLabels();
}

function updateControlLabels() {
  if (radiusSlider) radiusSlider.value = String(config.impactRadius);
  if (forceSlider) forceSlider.value = String(config.impactForce);
  if (cascadeToggle) cascadeToggle.checked = config.autoCascade;
  if (radiusValue) radiusValue.textContent = config.impactRadius.toFixed(0);
  if (forceValue) forceValue.textContent = config.impactForce.toFixed(2);
}

function draw() {
  updateAttractors();

  background(253, 253, 251);
  stroke(178, 34, 34, 140);
  strokeWeight(1);
  noFill();

  // vertical grid lines
  for (let gx = 0; gx <= W; gx += SPACING) {
    beginShape();
    for (let y = 0; y <= H; y += STEP) {
      const p = warp(gx, y);
      vertex(p.x, p.y);
    }
    endShape();
  }

  // horizontal grid lines
  for (let gy = 0; gy <= H; gy += SPACING) {
    beginShape();
    for (let x = 0; x <= W; x += STEP) {
      const p = warp(x, gy);
      vertex(p.x, p.y);
    }
    endShape();
  }

  // attractor markers (x marks)
  stroke(120, 0, 0);
  strokeWeight(2);
  const s = 7;
  for (const a of attractors) {
    line(a.x - s, a.y - s, a.x + s, a.y + s);
    line(a.x - s, a.y + s, a.x + s, a.y - s);
  }

  noStroke();
  fill(80, 30, 30, 190);
  textSize(12);
  text(
    `Radius ${config.impactRadius.toFixed(0)}   Force ${config.impactForce.toFixed(2)}   Cascade ${config.autoCascade ? 'ON' : 'OFF'}`,
    18,
    H - 18
  );
}

function updateAttractors() {
  const now = millis();
  for (const a of attractors) {
    if (!config.autoCascade || a.cascadeLevel >= config.maxCascadeDepth || a.hasCascaded) continue;
    if (now - a.startTime > a.cascadeDelay) {
      a.hasCascaded = true;
      cascadeAttractor(a);
    }
  }
}

function spawnAttractor(x, y, options = {}) {
  const newAttractor = {
    x,
    y,
    targetR: options.radius ?? config.impactRadius + random(-20, 18),
    strength: options.force ?? config.impactForce,
    startTime: millis(),
    cascadeLevel: options.cascadeLevel ?? 0,
    cascadeDelay: options.cascadeDelay ?? random(160, 280),
    hasCascaded: false,
  };

  attractors.push(newAttractor);
  return newAttractor;
}

function cascadeAttractor(parent) {
  const burst = floor(random(config.cascadeBurstMin, config.cascadeBurstMax + 1));

  for (let i = 0; i < burst; i++) {
    const angle = random(TWO_PI);
    const distance = random(parent.targetR * 0.7, parent.targetR * 1.6);
    const childX = constrain(parent.x + cos(angle) * distance, 0, W);
    const childY = constrain(parent.y + sin(angle) * distance, 0, H);

    spawnAttractor(childX, childY, {
      radius: parent.targetR * random(0.55, 0.85),
      force: constrain(parent.strength * random(0.8, 1.2), 0.2, 2.5),
      cascadeLevel: parent.cascadeLevel + 1,
    });
  }
}

// Warp a point by composing the influence of every attractor.
// Each attractor pulls nearby points toward its boundary radius using
// a root power-law remap, which creates the closed-loop "blob" look
// with a crisp edge where undistorted grid meets the distorted region.
function warp(x, y) {
  let p = { x, y };
  const now = millis();

  for (const a of attractors) {
    const t = easeOutCubic(constrain((now - a.startTime) / ANIM_MS, 0, 1));
    const R = a.targetR * t;
    if (R <= 0.001) continue;

    const dx = p.x - a.x;
    const dy = p.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);

    if (d < R && d > 0.0001) {
      const falloff = constrain(0.35 + (a.strength - 0.9) * 0.18, 0.2, 0.8);
      const nd = R * Math.pow(d / R, falloff);
      const baseScale = nd / d;
      const forceScale = 1 + (baseScale - 1) * a.strength;
      p = { x: a.x + dx * forceScale, y: a.y + dy * forceScale };
    }
  }

  return p;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function mousePressed() {
  if (mouseX < 0 || mouseX > W || mouseY < 0 || mouseY > H) return;
  spawnAttractor(mouseX, mouseY, {
    radius: config.impactRadius + random(-18, 20),
    force: config.impactForce,
  });
}

function keyPressed() {
  if (key === 'r' || key === 'R') {
    attractors = [];
  } else if (key === 'a' || key === 'A') {
    config.impactRadius = constrain(config.impactRadius - 10, 30, 220);
  } else if (key === 's' || key === 'S') {
    config.impactRadius = constrain(config.impactRadius + 10, 30, 220);
  } else if (key === 'd' || key === 'D') {
    config.impactForce = constrain(config.impactForce + 0.1, 0.2, 2.0);
  } else if (key === 'f' || key === 'F') {
    config.impactForce = constrain(config.impactForce - 0.1, 0.2, 2.0);
  } else if (key === 'c' || key === 'C') {
    config.autoCascade = !config.autoCascade;
  }
}
