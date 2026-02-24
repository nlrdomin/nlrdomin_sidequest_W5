/* ===========================
   UI.js
   HUD, splash screen, vignette, pause, fail popup, ending screen.
   =========================== */

class UI {
  constructor() {
    // Splash screen
    this.splash      = true;
    this.splashAlpha = 0;       // fades IN first
    this.splashFadingOut = false;
    this.splashOutAlpha  = 255;

    // Hint
    this.hintAlpha    = 255;
    this.hintFadeStart = 4500; // ms after splash closes

    // States
    this.paused  = false;
    this.ended   = false;
    this.endAlpha = 0;

    // Fail popup
    this.failVisible  = false;
    this.failAlpha    = 0;
    this.failFadingIn = false;
    this.failDismiss  = false;
    this.failTimer    = 0;      // auto-dismiss after 1.5s

    this.vignetteStr = 0.68;

    // Splash ripple animation
    this.splashRipples = [];
    this.splashRippleT = 0;
  }

  update(gameState) {
    // ── Splash fade-in ──
    if (this.splash && !this.splashFadingOut) {
      this.splashAlpha = min(255, this.splashAlpha + 3);
      // Spawn decorative ripples on splash
      this.splashRippleT++;
      if (this.splashRippleT % 90 === 0) {
        this.splashRipples.push({ r: 20, alpha: 160 });
      }
    }

    // ── Splash ripple animation ──
    for (let i = this.splashRipples.length - 1; i >= 0; i--) {
      this.splashRipples[i].r     += 1.2;
      this.splashRipples[i].alpha -= 1.5;
      if (this.splashRipples[i].alpha <= 0) this.splashRipples.splice(i, 1);
    }

    // ── Splash fade-out ──
    if (this.splashFadingOut) {
      this.splashOutAlpha -= 4;
      if (this.splashOutAlpha <= 0) {
        this.splash = false;
        this.splashFadingOut = false;
        this.hintFadeStart = millis() + 4000;
      }
    }

    if (this.splash) return; // don't update game UI while splashing

    // ── Hint fade ──
    if (millis() > this.hintFadeStart) {
      this.hintAlpha = max(0, this.hintAlpha - 1.2);
    }

    // ── End screen fade ──
    if (this.ended) {
      this.endAlpha = min(255, this.endAlpha + 1.5);
    }

    // ── Fail popup ──
    if (this.failVisible) {
      if (this.failFadingIn) {
        this.failAlpha = min(255, this.failAlpha + 8);
        if (this.failAlpha >= 255) this.failFadingIn = false;
      }
      this.failTimer++;
      // Auto-dismiss after ~1.5 seconds (90 frames)
      if (this.failTimer > 90 || this.failDismiss) {
        this.failAlpha = max(0, this.failAlpha - 12);
        if (this.failAlpha <= 0) {
          this.failVisible  = false;
          this.failDismiss  = false;
          this.failTimer    = 0;
        }
      }
    }
  }

  /* Called when lantern hits water */
  showFail() {
    if (this.failVisible) return; // don't stack
    this.failVisible  = true;
    this.failFadingIn = true;
    this.failAlpha    = 0;
    this.failDismiss  = false;
    this.failTimer    = 0;
  }

  /* Call when player acts again — instantly starts fade-out */
  dismissFail() {
    if (this.failVisible) this.failDismiss = true;
  }

  /* Draw — all in screen-space */
  draw(screenW, screenH, chargeVal, paused) {
    if (this.splash) {
      this._drawSplash(screenW, screenH);
      return;
    }

    this._drawVignette(screenW, screenH);
    this._drawHint(screenW, screenH);
    this._drawChargeMeter(screenW, screenH, chargeVal);
    if (paused)            this._drawPause(screenW, screenH);
    if (this.failVisible)  this._drawFail(screenW, screenH);
    if (this.ended)        this._drawEndScreen(screenW, screenH);
  }

  /* ── Splash Screen ───────────────────────────── */
  _drawSplash(sw, sh) {
    let a = this.splashFadingOut ? this.splashOutAlpha : this.splashAlpha;

    // Deep night background
    fill(4, 8, 22, a);
    noStroke();
    rect(0, 0, sw, sh);

    // Decorative ripple rings (centred low, like water)
    let cx = sw / 2, cy = sh * 0.62;
    noFill();
    for (let rp of this.splashRipples) {
      stroke(100, 180, 220, rp.alpha * (a / 255));
      strokeWeight(1);
      ellipse(cx, cy, rp.r * 2, rp.r * 0.45);
    }

    // Lantern glow orb — decorative centrepiece
    let glow = 0.85 + sin(millis() * 0.002) * 0.15;
    for (let i = 4; i >= 1; i--) {
      fill(255, 160, 50, (30 * i) * glow * (a / 255));
      noStroke();
      circle(cx, sh * 0.38, 30 + i * 22);
    }
    fill(255, 220, 130, 240 * (a / 255));
    noStroke();
    rect(cx - 18, sh * 0.38 - 18, 36, 36, 8);
    fill(255, 255, 200, 200 * glow * (a / 255));
    noStroke();
    rect(cx - 10, sh * 0.38 - 10, 20, 20, 5);

    // Title
    textAlign(CENTER, CENTER);
    textStyle(NORMAL);

    textSize(52);
    fill(255, 220, 130, a);
    text('Lantern Path', cx, sh * 0.52);

    textSize(15);
    fill(170, 200, 190, a * 0.85);
    textStyle(ITALIC);
    text('a quiet journey across still water', cx, sh * 0.60);

    // Breath / prompt
    let pulse = map(sin(millis() * 0.0018), -1, 1, 160, 240);
    textSize(13);
    fill(200, 210, 200, pulse * (a / 255));
    textStyle(NORMAL);
    text('take a breath  ·  press Space or tap to begin', cx, sh * 0.75);

    // Subtle bottom note
    textSize(11);
    fill(120, 140, 130, 140 * (a / 255));
    text('p / esc  pause   ·   r  restart', cx, sh * 0.88);
  }

  /* Called by sketch when player presses Space on splash */
  dismissSplash() {
    if (!this.splash) return;
    this.splashFadingOut = true;
    this.splashOutAlpha  = this.splashAlpha;
  }

  /* ── Fail popup ──────────────────────────────── */
  _drawFail(sw, sh) {
    let a = this.failAlpha;
    let cx = sw / 2, cy = sh / 2;
    let bw = 320, bh = 130;

    // Backdrop panel
    fill(6, 14, 34, a * 0.88);
    noStroke();
    rect(cx - bw / 2, cy - bh / 2, bw, bh, 14);

    // Soft border
    stroke(80, 140, 180, a * 0.5);
    strokeWeight(1);
    noFill();
    rect(cx - bw / 2 + 3, cy - bh / 2 + 3, bw - 6, bh - 6, 12);

    // Icon — small ripple
    noFill();
    stroke(100, 180, 220, a * 0.6);
    strokeWeight(1.2);
    ellipse(cx, cy - 30, 28, 10);
    ellipse(cx, cy - 30, 46, 18);

    textAlign(CENTER, CENTER);
    textStyle(NORMAL);

    textSize(18);
    fill(200, 220, 230, a);
    noStroke();
    text('The lantern touched the water.', cx, cy + 2);

    textSize(12);
    fill(140, 165, 160, a * 0.85);
    textStyle(ITALIC);
    text('Hold Space to charge, release to leap again.', cx, cy + 28);
  }

  /* ── Vignette ────────────────────────────────── */
  _drawVignette(sw, sh) {
    let g = drawingContext.createRadialGradient(sw / 2, sh / 2, sh * 0.22, sw / 2, sh / 2, sw * 0.70);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${this.vignetteStr})`);
    drawingContext.fillStyle = g;
    drawingContext.fillRect(0, 0, sw, sh);
  }

  /* ── Hint ────────────────────────────────────── */
  _drawHint(sw, sh) {
    if (this.hintAlpha <= 0) return;
    push();
    textAlign(CENTER, CENTER);
    textSize(14);
    textStyle(ITALIC);
    fill(210, 200, 175, this.hintAlpha);
    noStroke();
    text('Hold Space to charge · release to jump', sw / 2, sh - 50);
    pop();
  }

  /* ── Charge meter ────────────────────────────── */
  _drawChargeMeter(sw, sh, charge) {
    if (charge <= 0) return;
    let bw = 130, bh = 7;
    let bx = sw / 2 - bw / 2, by = sh - 30;
    fill(35, 45, 65, 190);
    noStroke();
    rect(bx, by, bw, bh, 3);
    let fc = lerpColor(color(90, 210, 255), color(255, 115, 25), charge);
    fill(fc);
    rect(bx, by, bw * charge, bh, 3);
    textAlign(CENTER, CENTER);
    textSize(10);
    fill(190, 190, 170, 190);
    noStroke();
    text('C H A R G E', sw / 2, by - 11);
  }

  /* ── Pause ───────────────────────────────────── */
  _drawPause(sw, sh) {
    fill(4, 10, 26, 165);
    noStroke();
    rect(0, 0, sw, sh);
    textAlign(CENTER, CENTER);
    textSize(38);
    fill(220, 210, 185);
    noStroke();
    text('PAUSED', sw / 2, sh / 2 - 22);
    textSize(13);
    fill(150, 155, 138);
    text('Press P or Esc to resume', sw / 2, sh / 2 + 26);
  }

  /* ── End screen ──────────────────────────────── */
  _drawEndScreen(sw, sh) {
    fill(4, 10, 26, this.endAlpha * 0.88);
    noStroke();
    rect(0, 0, sw, sh);

    let a = this.endAlpha;
    textAlign(CENTER, CENTER);
    textStyle(NORMAL);

    textSize(44);
    fill(255, 220, 120, a);
    text('You found the light.', sw / 2, sh / 2 - 52);

    textSize(15);
    fill(175, 200, 180, a);
    textStyle(ITALIC);
    text('The lantern rests on the far shore.', sw / 2, sh / 2 + 6);

    textSize(13);
    fill(130, 155, 135, a);
    textStyle(NORMAL);
    text('Press R to begin again', sw / 2, sh / 2 + 52);
  }

  triggerEnd() {
    this.ended = true;
  }

  togglePause() {
    this.paused = !this.paused;
  }
}

