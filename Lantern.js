/* ===========================
   Lantern.js
   Square lantern player: charge, jump, land, float.
   =========================== */

const LANTERN_CFG = {
  gravity:    0.22,        // slightly more gravity for crisper arcs
  drag:       0.998,       // nearly no air drag — keeps horizontal speed honest
  jumpMinVx:  3.5,
  jumpMaxVx:  16,
  jumpVyScale: -1.55,      // taller arc: vy = vx * scale  (was -1.05)
  chargeTime:  1000,       // ms to reach max charge (slightly snappier)
  size:        26,
  waterY:      null,
  floatSpeed:  0.3,
  floatAmp:    5,
};

class Lantern {
  constructor(x, y, waterY) {
    this.x   = x;
    this.y   = y;
    this.vx  = 0;
    this.vy  = 0;

    LANTERN_CFG.waterY = waterY;
    this.waterY = waterY;
    this.size   = LANTERN_CFG.size;

    this.onGround  = false;   // on a pad or land
    this.onWater   = false;   // fell in water
    this.charging  = false;
    this.chargeStart = 0;
    this.charge    = 0;       // 0-1

    this.squash   = 1;        // y scale for squash/stretch
    this.stretch  = 1;        // x scale
    this.rotation = 0;        // gentle tilt in air

    this.floatPhase = 0;
    this.glowPulse  = 0;

    // Landing pad reference (for ripple)
    this.lastPad = null;

    // Ember particles
    this.embers = [];
    for (let i = 0; i < 8; i++) this.embers.push(new Ember(this));
  }

  /* ── Input ─────────────────────────────── */
  startCharge() {
    if (this.onGround || this.onWater) {
      this.charging    = true;
      this.chargeStart = millis();
      // Dismiss any lingering fail popup the moment player acts
      if (typeof ui !== 'undefined') ui.dismissFail();
    }
  }

  releaseJump() {
    if (!this.charging) return;
    this.charging = false;
    this.charge   = constrain((millis() - this.chargeStart) / LANTERN_CFG.chargeTime, 0.05, 1);

    let vx = lerp(LANTERN_CFG.jumpMinVx, LANTERN_CFG.jumpMaxVx, this.charge);
    let vy = vx * LANTERN_CFG.jumpVyScale;

    this.vx = vx;
    this.vy = vy;
    this.onGround = false;
    this.onWater  = false;
    this.lastPad  = null;

    // Stretch on launch
    this.squash  = 0.6;
    this.stretch = 1.5;
  }

  /* ── Update ────────────────────────────── */
  update(pads, landX, dt) {
    this.glowPulse += 0.05;

    // Animate squash/stretch back to 1
    this.squash  += (1 - this.squash)  * 0.18;
    this.stretch += (1 - this.stretch) * 0.18;

    if (this.onGround || this.onWater) {
      this._updateGrounded();
      return;
    }

    // Physics
    this.vy += LANTERN_CFG.gravity;
    this.vx *= LANTERN_CFG.drag;
    this.x  += this.vx;
    this.y  += this.vy;

    // Gentle in-air tilt
    this.rotation = map(this.vx, 0, LANTERN_CFG.jumpMaxVx, 0, 0.3);

    // Ember spawn
    for (let e of this.embers) e.update(this.x, this.y);

    // ── Check landing on pads
    let landed = false;
    for (let pad of pads) {
      // Only check while falling (vy > 0)
      // Lantern bottom = this.y + this.size
      // Accept landing if bottom is within a generous band around pad surface
      let bottom = this.y + this.size;
      if (this.vy > 0 &&
          bottom > pad.y - 8 &&
          bottom < pad.y + 20 &&
          pad.contains(this.x, this.y)) {   // use lantern centre for x/y check
        this._landOnPad(pad);
        landed = true;
        break;
      }
    }

    // ── Check landing on land (right shoreline)
    if (!landed && this.x > landX && this.y + this.size >= this.waterY - 40) {
      this._landOnLand();
      landed = true;
    }

    // ── Fell into water
    if (!landed && this.y > this.waterY) {
      this._landOnWater();
    }
  }

  _landOnPad(pad) {
    this.y        = pad.y - this.size;
    this.vy       = 0;
    this.vx       = 0;
    this.onGround = true;
    this.lastPad  = pad;
    this.squash   = 1.35;
    this.stretch  = 0.75;
    this.rotation = 0;
    pad.triggerRipple();
  }

  _landOnLand() {
    this.y        = this.waterY - 40 - this.size;
    this.vy       = 0;
    this.vx       = 0;
    this.onGround = true;
    this.squash   = 1.35;
    this.stretch  = 0.75;
    this.rotation = 0;
  }

  _landOnWater() {
    this.y        = this.waterY - this.size * 0.5;
    this.vy       = 0;
    this.vx       = 0;
    this.onWater  = true;
    this.squash   = 1.5;
    this.stretch  = 0.6;
    this.rotation = 0;
  }

  _updateGrounded() {
    if (this.onWater) {
      this.floatPhase += 0.03;
      this.y = this.waterY - this.size * 0.5 + sin(this.floatPhase) * LANTERN_CFG.floatAmp;
    } else if (this.lastPad) {
      // Sit on the still pad (pads don't bob)
      this.y = this.lastPad.y - this.size;
    }

    // Build up charge value while held
    if (this.charging) {
      this.charge = constrain((millis() - this.chargeStart) / LANTERN_CFG.chargeTime, 0, 1);
    }
  }

  /* ── Draw ─────────────────────────────── */
  draw() {
    // Draw embers first (behind lantern)
    for (let e of this.embers) e.draw();

    push();
    translate(this.x, this.y);
    rotate(this.rotation);
    scale(this.stretch, this.squash);

    let s = this.size;
    let glow = 0.8 + sin(this.glowPulse) * 0.2;

    // Outer halo
    drawingContext.shadowBlur = 0;
    for (let i = 3; i >= 1; i--) {
      let alpha = map(i, 1, 3, 80, 20) * glow;
      fill(255, 180, 60, alpha);
      noStroke();
      rect(-s * (1 + i * 0.35), -s * (1 + i * 0.35),
           s * (2 + i * 0.7), s * (2 + i * 0.7), s * 0.4);
    }

    // Body
    fill(255, 210, 100);
    stroke(255, 240, 160, 180);
    strokeWeight(1.5);
    rect(-s, -s, s * 2, s * 2, s * 0.35);

    // Inner warm glow
    noStroke();
    fill(255, 255, 200, 200 * glow);
    rect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1, s * 0.25);

    // Charge arc around lantern
    if (this.charging && this.charge > 0) {
      noFill();
      stroke(255, 240, 100, 180);
      strokeWeight(2.5);
      let arcEnd = -HALF_PI + TWO_PI * this.charge;
      arc(0, 0, s * 2.6, s * 2.6, -HALF_PI, arcEnd);
    }

    pop();
  }

  /* Is the lantern on land (reached goal)? */
  hasReachedLand(landX) {
    return this.onGround && this.x > landX;
  }
}

/* ── Ember particle ───────────────────────── */
class Ember {
  constructor(lantern) {
    this.lantern = lantern;
    this._reset();
  }

  _reset() {
    this.ox = random(-6, 6);
    this.oy = random(-6, 6);
    this.vx = random(-0.4, 0.4);
    this.vy = random(-1.2, -0.3);
    this.life = random(0.6, 1);
    this.maxLife = this.life;
    this.r = random(1.5, 3.5);
  }

  update(lx, ly) {
    this.ox += this.vx;
    this.oy += this.vy;
    this.life -= 0.015;
    if (this.life <= 0) this._reset();
  }

  draw() {
    let alpha = map(this.life, 0, this.maxLife, 0, 180);
    fill(255, 200, 80, alpha);
    noStroke();
    let lx = this.lantern.x;
    let ly = this.lantern.y;
    circle(lx + this.ox, ly + this.oy, this.r);
  }
}
