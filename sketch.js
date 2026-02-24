/* ===========================
   sketch.js
   Main p5.js sketch: setup, draw loop, input handlers.
   =========================== */

// ── Config (easy to tweak) ───────────────────────────────────────────────────
const CONFIG = {
  world: {
    width:    10400,
    height:   620,
    waterY:   420,
    landX:    9400,
    seed:     7331,
    padSpacing: { min: 160, max: 340 },
    padRadii:   { min: 30,  max: 52  },
  },
  camera: {
    deadZone:  70,
    stiffness: 0.055,
    swayAmt:   5,
  },
  // Physics lives in Lantern.js LANTERN_CFG constant
};

// ── Globals ───────────────────────────────────────────────────────────────────
let world, pads, lantern, cam, ui;
let gameState = 'splash'; // 'splash' | 'playing' | 'paused' | 'ended'
let lanternWasOnWater = false; // track state to trigger fail popup once

// ── Setup ─────────────────────────────────────────────────────────────────────
function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont('Georgia');
  smooth();

  _initGame();
}

function _initGame() {
  gameState = 'splash';
  lanternWasOnWater = false;

  // World
  world = new World({
    width:  CONFIG.world.width,
    height: CONFIG.world.height,
    waterY: CONFIG.world.waterY,
    landX:  CONFIG.world.landX,
    seed:   CONFIG.world.seed,
  });

  // Lily pads (procedural, seeded)
  pads = _buildPads();

  // Starting pad — place lantern on first pad
  let startPad = pads[0];
  lantern = new Lantern(startPad.x, startPad.y - 30, CONFIG.world.waterY);
  // Land it on the first pad properly
  lantern.onGround = true;
  lantern.lastPad  = startPad;
  lantern.y        = startPad.y - lantern.size;

  // Camera
  cam = new Camera({
    worldW:    CONFIG.world.width,
    worldH:    CONFIG.world.height,
    deadZone:  CONFIG.camera.deadZone,
    stiffness: CONFIG.camera.stiffness,
    swayAmt:   CONFIG.camera.swayAmt,
  });

  // UI (starts in splash mode)
  ui = new UI();
}

function _buildPads() {
  randomSeed(CONFIG.world.seed);
  let result = [];
  let x = 180;
  let waterY = CONFIG.world.waterY;
  let landX  = CONFIG.world.landX;

  while (x < landX - 100) {
    let gap = random(CONFIG.world.padSpacing.min, CONFIG.world.padSpacing.max);
    x += gap;
    let r    = random(CONFIG.world.padRadii.min, CONFIG.world.padRadii.max);
    let yOff = random(-12, 12);
    result.push(new LilyPad(x, waterY + yOff, r));
  }
  return result;
}

// ── Draw loop ─────────────────────────────────────────────────────────────────
function draw() {
  background(4, 8, 22);

  // Update world regardless of state (keeps water/fireflies alive on splash)
  world.update();

  if (gameState === 'splash') {
    // Draw world behind splash for atmosphere
    push();
    cam.apply();
    world.draw(cam.x, width, height);
    for (let pad of pads) { pad.update(); pad.draw(); }
    _drawWaterReflection();
    lantern.draw();
    pop();

    ui.update(gameState);
    ui.draw(width, height, 0, false);
    return;
  }

  if (gameState !== 'paused') {
    // Update game objects
    lantern.update(pads, CONFIG.world.landX, deltaTime);
    cam.follow(lantern.x, lantern.y, width, height);

    // Detect fresh water landing → show fail popup
    if (lantern.onWater && !lanternWasOnWater) {
      ui.showFail();
    }
    lanternWasOnWater = lantern.onWater;

    // Win condition
    if (!ui.ended && lantern.hasReachedLand(CONFIG.world.landX)) {
      ui.triggerEnd();
      gameState = 'ended';
    }
  }

  ui.update(gameState);

  // ── World-space rendering ─────────────────────
  push();
  cam.apply();

  world.draw(cam.x, width, height);

  for (let pad of pads) {
    pad.update();
    pad.draw();
  }

  _drawWaterReflection();
  lantern.draw();

  pop();
  // ── End world-space ───────────────────────────

  // UI overlay (screen-space)
  ui.draw(width, height, lantern.charging ? lantern.charge : 0, gameState === 'paused');
}

function _drawWaterReflection() {
  let wy = CONFIG.world.waterY;
  if (lantern.y > wy - 220) {
    let alpha = map(lantern.y, wy - 220, wy, 0, 55);
    fill(255, 160, 60, alpha);
    noStroke();
    ellipse(lantern.x, wy + 8, 65, 12);
  }
}

// ── Input ─────────────────────────────────────────────────────────────────────
function keyPressed() {
  if (key === ' ' || keyCode === 32) {
    if (gameState === 'splash') {
      ui.dismissSplash();
      gameState = 'playing';
    } else if (gameState === 'playing') {
      lantern.startCharge();
    }
    return false; // prevent page scroll
  }
  if (key === 'r' || key === 'R') {
    _initGame();
    return;
  }
  if (key === 'p' || key === 'P' || keyCode === ESCAPE) {
    if (gameState === 'playing')  { gameState = 'paused'; ui.paused = true; }
    else if (gameState === 'paused') { gameState = 'playing'; ui.paused = false; }
  }
}

function keyReleased() {
  if (key === ' ' || keyCode === 32) {
    if (gameState === 'playing') lantern.releaseJump();
    return false;
  }
}

// Mouse / touch
function mousePressed() {
  if (gameState === 'splash') { ui.dismissSplash(); gameState = 'playing'; }
  else if (gameState === 'playing') lantern.startCharge();
}
function mouseReleased() {
  if (gameState === 'playing') lantern.releaseJump();
}
function touchStarted() {
  if (gameState === 'splash') { ui.dismissSplash(); gameState = 'playing'; }
  else if (gameState === 'playing') lantern.startCharge();
  return false;
}
function touchEnded() {
  if (gameState === 'playing') lantern.releaseJump();
  return false;
}

// ── Resize ────────────────────────────────────────────────────────────────────
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

