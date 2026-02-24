/* ===========================
   LilyPad.js
   Still lily pad — serene, no bobbing.
   Only movement: gentle concentric ripple rings on landing.
   =========================== */

class LilyPad {
  constructor(x, y, r) {
    this.x = x;      // world centre x
    this.y = y;      // world centre y — stays perfectly still
    this.r = r || 38;
    this.ripples = [];  // active ripple rings
  }

  triggerRipple() {
    // Two staggered rings for a natural water-drop effect
    this.ripples.push({ r: this.r * 0.4, alpha: 210, delay: 0 });
    this.ripples.push({ r: this.r * 0.2, alpha: 150, delay: 10 });
  }

  update() {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      let rp = this.ripples[i];
      if (rp.delay > 0) { rp.delay--; continue; }
      rp.r     += 1.5;
      rp.alpha -= 3.2;
      if (rp.alpha <= 0) this.ripples.splice(i, 1);
    }
  }

  draw() {
    push();
    translate(this.x, this.y);

    // Ripple rings (drawn first, behind pad)
    noFill();
    for (let rp of this.ripples) {
      stroke(120, 210, 160, rp.alpha);
      strokeWeight(1.1);
      ellipse(0, 0, rp.r * 2, rp.r * 0.5);
    }

    // Soft drop-shadow
    noStroke();
    fill(8, 30, 18, 65);
    ellipse(3, 6, this.r * 2.2, this.r * 0.5);

    // Main pad disc
    fill(30, 92, 50);
    ellipse(0, 0, this.r * 2, this.r * 0.5);

    // Lighter highlight crescent (top half)
    fill(52, 136, 72, 100);
    arc(0, -this.r * 0.04, this.r * 1.5, this.r * 0.28, PI, TWO_PI);

    // Centre vein
    stroke(15, 58, 28, 150);
    strokeWeight(1);
    line(0, -this.r * 0.25, 0, 0);

    // Radial veins — subtle
    let angles = [PI * 0.3, PI * 0.55, PI * 0.78, PI];
    for (let a of angles) {
      let ex = cos(a) * this.r * 0.78;
      let ey = sin(a) * this.r * 0.2;
      stroke(15, 58, 28, 75);
      strokeWeight(0.6);
      line(0, 0, ex, ey);
      line(0, 0, -ex, ey);
    }

    pop();
  }

  /* Elliptical hit test — generous vertical radius for fair landings */
  contains(wx, wy) {
    let dx = wx - this.x;
    // Use a flat ellipse for X check, but a more forgiving vertical band
    return abs(dx) < this.r * 1.05;  // simple horizontal band — if you're above the pad, it counts
  }
}
