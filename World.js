/* ===========================
   World.js
   Procedural world: stars, water waves, parallax layers, fireflies.
   =========================== */

class World {
  constructor(cfg) {
    // cfg: { width, height, waterY, landX, seed }
    this.width  = cfg.width  || 10000;
    this.height = cfg.height || 600;
    this.waterY = cfg.waterY || 420;
    this.landX  = cfg.landX  || this.width - 1000;
    this.seed   = cfg.seed   || 42;

    // Stars
    randomSeed(this.seed);
    this.stars = [];
    for (let i = 0; i < 320; i++) {
      this.stars.push({
        x:    random(0, this.width),
        y:    random(0, this.waterY * 0.75),
        r:    random(0.5, 2.2),
        blink: random(0, TWO_PI),
        speed: random(0.01, 0.035),
      });
    }

    // Parallax silhouette tree points (3 layers)
    this.treeLayers = this._buildTrees();

    // Water wave offsets
    this.waveT = 0;

    // Fireflies
    this.fireflies = [];
    for (let i = 0; i < 28; i++) {
      this.fireflies.push(new Firefly(this.width, this.waterY));
    }
  }

  /* ── Build organic mountain silhouettes for parallax ── */
  _buildTrees() {
    randomSeed(this.seed + 1);
    let layers = [];
    // Closer layers scroll faster; further layers are taller and darker
    let speeds = [0.04, 0.12, 0.26];
    let cols   = [
      color(8,  18, 36),
      color(12, 24, 48),
      color(16, 32, 62),
    ];
    // Heights: furthest layer = tallest silhouette (far mountains)
    let heightRanges = [
      [120, 280],  // far (layer 0)
      [70,  180],  // mid
      [40,  110],  // near
    ];

    for (let li = 0; li < 3; li++) {
      // Generate a list of {x, y} ridge points across the world
      // We'll draw the filled shape using curveVertex for smooth hills
      let ridgePts = [];
      let x = -200;
      let [minH, maxH] = heightRanges[li];
      let baseY = this.waterY + 2;

      ridgePts.push({ x: x, y: baseY });

      while (x < this.width + 200) {
        // Each "mountain" is described by a peak and two shoulder points
        let peakW  = random(180, 460);       // width of this mountain
        let peakH  = random(minH, maxH);     // height above waterY

        // Left foot
        ridgePts.push({ x: x, y: baseY });
        // Left shoulder — pulled in and slightly up for a rounded look
        ridgePts.push({ x: x + peakW * 0.22, y: baseY - peakH * 0.38 });
        // Peak (rounded — we use curveVertex so this auto-smooths)
        ridgePts.push({ x: x + peakW * 0.5,  y: baseY - peakH });
        // Right shoulder
        ridgePts.push({ x: x + peakW * 0.78, y: baseY - peakH * 0.38 });
        // Right foot
        ridgePts.push({ x: x + peakW, y: baseY });

        x += peakW + random(-60, 80);
        // Occasionally add a saddle valley between peaks
        if (random() < 0.45) {
          let valW = random(40, 140);
          let valH = random(0, peakH * 0.3);
          ridgePts.push({ x: x + valW * 0.5, y: baseY - valH });
          x += valW;
        }
      }
      ridgePts.push({ x: x + 200, y: baseY });

      layers.push({ pts: ridgePts, speed: speeds[li], col: cols[li] });
    }
    return layers;
  }

  update() {
    this.waveT += 0.022;
    for (let ff of this.fireflies) ff.update();
  }

  /* ── Draw everything (camera already applied) ── */
  draw(camX, screenW, screenH) {
    this._drawSky(screenH);
    this._drawStars(camX, screenW);
    this._drawParallax(camX, screenW, screenH);
    this._drawWater(camX, screenW);
    this._drawLand(screenH);
    for (let ff of this.fireflies) ff.draw(camX, screenW);
  }

  _drawSky(screenH) {
    // Gradient sky using rect bands
    let bands = 12;
    for (let i = 0; i < bands; i++) {
      let t   = i / bands;
      let c   = lerpColor(color(4, 8, 22), color(8, 22, 60), t);
      let bh  = (this.waterY / bands);
      fill(c);
      noStroke();
      rect(0, i * bh, this.width, bh + 1);
    }
  }

  _drawStars(camX, screenW) {
    noStroke();
    for (let s of this.stars) {
      // Only draw stars within viewport (roughly)
      if (s.x < camX - 50 || s.x > camX + screenW + 50) continue;
      let t = millis() * s.speed + s.blink;
      let a = map(sin(t), -1, 1, 80, 220);
      fill(220, 235, 255, a);
      circle(s.x, s.y, s.r * 2);
    }
  }

  _drawParallax(camX, screenW, screenH) {
    for (let li = 0; li < this.treeLayers.length; li++) {
      let layer = this.treeLayers[li];
      // Parallax: layer moves slower than the camera
      let px = -camX * layer.speed;

      fill(layer.col);
      noStroke();

      beginShape();
      // Bottom-left anchor
      vertex(-400 + px, this.waterY + 4);
      // Smooth ridge via curveVertex (Catmull-Rom spline — auto-rounds peaks)
      for (let p of layer.pts) {
        curveVertex(p.x + px, p.y);
      }
      // Bottom-right anchor
      vertex(this.width + 400 + px, this.waterY + 4);
      endShape(CLOSE);
    }
  }

  _drawWater(camX, screenW) {
    let wY  = this.waterY;
    let wH  = this.height - wY;
    let t   = this.waveT;

    // ── Filled wave body: sample the surface then fill down ──
    // Primary swell
    let step = 8;
    let pts  = [];
    for (let wx = camX - 20; wx <= camX + screenW + 20; wx += step) {
      let y = wY
        + sin(wx * 0.018 + t)          * 5.5
        + sin(wx * 0.009 + t * 0.7)    * 3.5
        + sin(wx * 0.032 + t * 1.4)    * 1.8;
      pts.push({ x: wx, y });
    }

    // Deep water fill (below wave surface)
    for (let i = 0; i < 6; i++) {
      let frac = i / 6;
      let c = lerpColor(color(10, 35, 80, 240), color(3, 10, 28, 255), frac);
      fill(c);
      noStroke();
      beginShape();
      for (let p of pts) vertex(p.x, p.y + frac * (wH / 6));
      vertex(camX + screenW + 20, wY + wH);
      vertex(camX - 20,           wY + wH);
      endShape(CLOSE);
    }

    // ── Wave surface highlight — top luminous band ──
    noFill();
    // Bright crest
    stroke(140, 210, 255, 55);
    strokeWeight(2);
    beginShape();
    for (let p of pts) curveVertex(p.x, p.y);
    endShape();

    // Secondary fine ripples (shallower, faster)
    stroke(180, 230, 255, 22);
    strokeWeight(1);
    for (let row = 1; row <= 3; row++) {
      beginShape();
      for (let wx = camX - 10; wx <= camX + screenW + 10; wx += 10) {
        let y = wY + row * 12
          + sin(wx * 0.04 + t * 1.8 + row * 2.1) * 2
          + sin(wx * 0.022 + t * 0.9)             * 1.5;
        curveVertex(wx, y);
      }
      endShape();
    }

    // ── Moonlight shimmer streak ──
    let shimX = camX + screenW * 0.6;
    stroke(220, 240, 255, 28);
    strokeWeight(1.2);
    for (let i = -3; i <= 3; i++) {
      let sx = shimX + i * 6 + sin(t * 0.8 + i) * 4;
      line(sx, wY + 4, sx + sin(t + i) * 10, wY + 50);
    }
  }

  _drawLand(screenH) {
    let lx = this.landX;
    let wY = this.waterY;

    // Land mass – dark earthy colour
    fill(18, 42, 22);
    noStroke();
    rect(lx, wY - 44, this.width - lx, screenH);

    // Shoreline bank
    fill(28, 60, 34);
    beginShape();
    vertex(lx, wY);
    vertex(lx + 60, wY - 22);
    vertex(lx + 200, wY - 40);
    vertex(lx + 400, wY - 44);
    vertex(this.width, wY - 44);
    vertex(this.width, wY + 10);
    vertex(lx, wY + 10);
    endShape(CLOSE);

    // Distant dark tree line on land
    fill(12, 28, 18);
    for (let tx = lx + 30; tx < this.width - 50; tx += random(40, 90)) {
      let th = random(60, 160);
      triangle(tx, wY - 44, tx + 18, wY - 44 - th, tx + 36, wY - 44);
    }
  }
}

/* ── Firefly ─────────────────────────────── */
class Firefly {
  constructor(worldW, waterY) {
    this.worldW = worldW;
    this.waterY = waterY;
    this._reset();
  }

  _reset() {
    this.x   = random(0, this.worldW);
    this.y   = random(this.waterY * 0.3, this.waterY * 0.9);
    this.vx  = random(-0.25, 0.25);
    this.vy  = random(-0.15, 0.15);
    this.life = random(0.5, 1);
    this.maxLife = this.life;
    this.blinkT  = random(TWO_PI);
    this.blinkSpd= random(0.02, 0.06);
    this.r   = random(2, 4);
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.blinkT += this.blinkSpd;
    this.life -= 0.002;
    if (this.life <= 0) this._reset();
  }

  draw(camX, screenW) {
    if (this.x < camX - 20 || this.x > camX + screenW + 20) return;
    let a = map(sin(this.blinkT), -1, 1, 0, 160) * (this.life / this.maxLife);
    fill(180, 255, 140, a);
    noStroke();
    circle(this.x, this.y, this.r * 2);
    // Soft halo
    fill(180, 255, 140, a * 0.3);
    circle(this.x, this.y, this.r * 5);
  }
}
