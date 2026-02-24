/* ===========================
   Camera.js
   Smooth-following camera with dead-zone and Perlin sway.
   =========================== */

class Camera {
  constructor(cfg) {
    // cfg: { worldW, worldH, deadZone, stiffness, swayAmt }
    this.x = 0;           // current camera left-edge in world space
    this.y = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.worldW = cfg.worldW;
    this.worldH = cfg.worldH;
    this.deadZone = cfg.deadZone  || 80;   // px half-width of dead zone
    this.stiffness = cfg.stiffness || 0.06; // easing factor
    this.swayAmt   = cfg.swayAmt   || 6;   // px of Perlin sway
    this.noiseOff  = 0;                    // noise time offset
  }

  /* Call every frame with the lantern's world-x, world-y */
  follow(targetX, targetY, screenW, screenH) {
    // Dead zone: only pull camera if lantern leaves centre band
    let desiredX = targetX - screenW / 2;
    let desiredY = targetY - screenH / 2;

    // Horizontal dead zone
    let deltaX = desiredX - this.x;
    if (Math.abs(deltaX) < this.deadZone) {
      desiredX = this.x; // don't move
    }

    this.targetX = desiredX;
    this.targetY = desiredY;

    // Ease toward target
    this.x += (this.targetX - this.x) * this.stiffness;
    this.y += (this.targetY - this.y) * this.stiffness;

    // Perlin sway (subtle vertical only)
    this.noiseOff += 0.003;
    let sway = (noise(this.noiseOff) - 0.5) * 2 * this.swayAmt;
    this.y += sway;

    // Clamp so we never show outside the world
    this.x = constrain(this.x, 0, this.worldW - screenW);
    this.y = constrain(this.y, 0, this.worldH - screenH);
  }

  /* Apply camera transform (call before drawing world objects) */
  apply() {
    translate(-this.x, -this.y);
  }
}
