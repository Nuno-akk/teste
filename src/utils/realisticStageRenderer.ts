import beamPhotoUrl from '../assets/images/beam_real_sprite_1798108861442.jpg';
import hazePhotoUrl from '../assets/images/concert_haze_cloud_1798108681926.jpg';
import stagePhotoUrl from '../assets/images/concert_stage_dark_1798108681692.jpg';
import goboPoolPhotoUrl from '../assets/images/gobo_pool_real_1798108861388.jpg';
import type {Fixture, FixtureComputedOutput} from '../types/dmx';

export interface PhotorealAmbient {
  r: number;
  g: number;
  b: number;
  intensity: number;
  leftR: number;
  leftG: number;
  leftB: number;
  leftIntensity: number;
  rightR: number;
  rightG: number;
  rightB: number;
  rightIntensity: number;
}

// Lazy singleton HTMLImageElements so the 60fps canvas loop never re-decodes photos
let stageImg: HTMLImageElement | null = null;
let stageImgReady = false;
let hazeImg: HTMLImageElement | null = null;
let hazeImgReady = false;
let beamImg: HTMLImageElement | null = null;
let beamImgReady = false;
let goboPoolImg: HTMLImageElement | null = null;
let goboPoolImgReady = false;

function ensurePhotorealAssets() {
  if (typeof window === 'undefined') return;
  if (!stageImg) {
    stageImg = new Image();
    stageImg.decoding = 'async';
    stageImg.onload = () => {
      stageImgReady = true;
    };
    stageImg.src = stagePhotoUrl;
    if (stageImg.complete && stageImg.naturalWidth > 0) {
      stageImgReady = true;
    }
  }
  if (!hazeImg) {
    hazeImg = new Image();
    hazeImg.decoding = 'async';
    hazeImg.onload = () => {
      hazeImgReady = true;
    };
    hazeImg.src = hazePhotoUrl;
    if (hazeImg.complete && hazeImg.naturalWidth > 0) {
      hazeImgReady = true;
    }
  }
  if (!beamImg) {
    beamImg = new Image();
    beamImg.decoding = 'async';
    beamImg.onload = () => {
      beamImgReady = true;
    };
    beamImg.src = beamPhotoUrl;
    if (beamImg.complete && beamImg.naturalWidth > 0) {
      beamImgReady = true;
    }
  }
  if (!goboPoolImg) {
    goboPoolImg = new Image();
    goboPoolImg.decoding = 'async';
    goboPoolImg.onload = () => {
      goboPoolImgReady = true;
    };
    goboPoolImg.src = goboPoolPhotoUrl;
    if (goboPoolImg.complete && goboPoolImg.naturalWidth > 0) {
      goboPoolImgReady = true;
    }
  }
}

// Offscreen scratch buffer to photographically tint the real white beam sprite to any DMX RGB color
let beamTintCanvas: HTMLCanvasElement | null = null;
let beamTintCtx: CanvasRenderingContext2D | null = null;

function getTintedRealBeamCanvas(
  r: number,
  g: number,
  b: number,
  flipX: boolean,
): HTMLCanvasElement | null {
  ensurePhotorealAssets();
  if (!beamImg || !beamImgReady) return null;

  const mw = 300;
  const mh = 420;
  if (!beamTintCanvas) {
    beamTintCanvas = document.createElement('canvas');
    beamTintCanvas.width = mw;
    beamTintCanvas.height = mh;
    beamTintCtx = beamTintCanvas.getContext('2d');
  }
  if (!beamTintCtx || !beamTintCanvas) return null;

  const ctx = beamTintCtx;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, mw, mh);

  // Draw the real photographed spotlight beam (cropped tight right at the bright lens emitter top)
  const iw = beamImg.naturalWidth;
  const ih = beamImg.naturalHeight;
  // Slightly trim top 1.5% dead black margin so lens nozzle sits exactly at y=0
  const sy = ih * 0.012;
  const sh = ih * 0.988;

  ctx.save();
  if (flipX) {
    ctx.translate(mw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(beamImg, 0, sy, iw, sh, 0, 0, mw, mh);
  ctx.restore();

  // True photographic tinting: preserve pure incandescent white core right inside the lens,
  // transitioning naturally into rich luminous fixture RGB down through the haze rays.
  ctx.globalCompositeOperation = 'multiply';
  const grad = ctx.createLinearGradient(0, 0, 0, mh);
  grad.addColorStop(0, 'rgb(255, 252, 245)');
  grad.addColorStop(0.08, `rgb(${Math.min(255, r + 135)}, ${Math.min(255, g + 125)}, ${Math.min(255, b + 110)})`);
  grad.addColorStop(0.24, `rgb(${Math.min(255, r + 52)}, ${Math.min(255, g + 50)}, ${Math.min(255, b + 46)})`);
  grad.addColorStop(0.55, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1, `rgb(${Math.max(0, Math.round(r * 0.92))}, ${Math.max(0, Math.round(g * 0.92))}, ${Math.max(0, Math.round(b * 0.92))})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, mw, mh);

  // Subtle vertical & horizontal fade so beam melts invisibly into its floor pool and sides
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, mh);
  maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(0.72, 'rgba(255,255,255,0.96)');
  maskGrad.addColorStop(0.95, 'rgba(255,255,255,0.42)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, mw, mh);

  const hMaskGrad = ctx.createLinearGradient(0, 0, mw, 0);
  hMaskGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hMaskGrad.addColorStop(0.06, 'rgba(255,255,255,1)');
  hMaskGrad.addColorStop(0.94, 'rgba(255,255,255,1)');
  hMaskGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hMaskGrad;
  ctx.fillRect(0, 0, mw, mh);

  ctx.globalCompositeOperation = 'source-over';
  return beamTintCanvas;
}

// Offscreen scratch buffer for cleanly tinted & circular-masked photographic gobo rosette pool
let goboRawCanvas: HTMLCanvasElement | null = null;
let goboTintCanvas: HTMLCanvasElement | null = null;
let goboTintCtx: CanvasRenderingContext2D | null = null;

function ensureRawGoboRosette(): HTMLCanvasElement | null {
  if (!goboPoolImg || !goboPoolImgReady || typeof document === 'undefined') return null;
  if (goboRawCanvas) return goboRawCanvas;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const iw = goboPoolImg.naturalWidth;
  const ih = goboPoolImg.naturalHeight;
  // Crop dead-center around the rosette (x: 0.17..0.83, y: 0.21..0.87) with solid black backing
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(goboPoolImg, iw * 0.17, ih * 0.21, iw * 0.66, ih * 0.66, 0, 0, size, size);

  goboRawCanvas = c;
  goboTintCanvas = document.createElement('canvas');
  goboTintCanvas.width = size;
  goboTintCanvas.height = size;
  goboTintCtx = goboTintCanvas.getContext('2d');
  return goboRawCanvas;
}

function getTintedRealGoboRosette(r: number, g: number, b: number): HTMLCanvasElement | null {
  const raw = ensureRawGoboRosette();
  if (!raw || !goboTintCanvas || !goboTintCtx) return null;

  const s = goboTintCanvas.width;
  goboTintCtx.globalCompositeOperation = 'source-over';
  goboTintCtx.clearRect(0, 0, s, s);
  goboTintCtx.drawImage(raw, 0, 0);

  // 1. Tint opaque black-backed photo FIRST so black stays pure (0,0,0) with no square bleed
  goboTintCtx.globalCompositeOperation = 'multiply';
  const gGrad = goboTintCtx.createRadialGradient(s * 0.5, s * 0.5, s * 0.04, s * 0.5, s * 0.5, s * 0.48);
  gGrad.addColorStop(0, 'rgb(255, 255, 250)');
  gGrad.addColorStop(0.35, `rgb(${Math.min(255, r + 90)}, ${Math.min(255, g + 90)}, ${Math.min(255, b + 80)})`);
  gGrad.addColorStop(1, `rgb(${r}, ${g}, ${b})`);
  goboTintCtx.fillStyle = gGrad;
  goboTintCtx.fillRect(0, 0, s, s);

  // 2. Apply circular radial alpha mask LAST so corners are guaranteed 100% transparent
  goboTintCtx.globalCompositeOperation = 'destination-in';
  const rGrad = goboTintCtx.createRadialGradient(
    s * 0.5,
    s * 0.5,
    s * 0.08,
    s * 0.5,
    s * 0.5,
    s * 0.48,
  );
  rGrad.addColorStop(0, 'rgba(255,255,255,1)');
  rGrad.addColorStop(0.68, 'rgba(255,255,255,0.95)');
  rGrad.addColorStop(0.92, 'rgba(255,255,255,0.28)');
  rGrad.addColorStop(1, 'rgba(255,255,255,0)');
  goboTintCtx.fillStyle = rGrad;
  goboTintCtx.fillRect(0, 0, s, s);

  goboTintCtx.globalCompositeOperation = 'source-over';
  return goboTintCanvas;
}

/**
 * Offscreen tinted haze fog buffer for real photographic drifting concert smoke.
 */
let hazeTintCanvas: HTMLCanvasElement | null = null;
let hazeTintCtx: CanvasRenderingContext2D | null = null;

function getTintedHazeCanvas(r: number, g: number, b: number): HTMLCanvasElement | null {
  if (!hazeImg || !hazeImgReady) return null;
  if (!hazeTintCanvas) {
    hazeTintCanvas = document.createElement('canvas');
    hazeTintCanvas.width = 480;
    hazeTintCanvas.height = 270;
    hazeTintCtx = hazeTintCanvas.getContext('2d');
  }
  if (!hazeTintCtx || !hazeTintCanvas) return null;

  const tw = hazeTintCanvas.width;
  const th = hazeTintCanvas.height;
  hazeTintCtx.globalCompositeOperation = 'source-over';
  hazeTintCtx.clearRect(0, 0, tw, th);
  hazeTintCtx.drawImage(hazeImg, 0, 0, tw, th);
  hazeTintCtx.globalCompositeOperation = 'multiply';
  hazeTintCtx.fillStyle = `rgb(${Math.min(255, r + 60)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 60)})`;
  hazeTintCtx.fillRect(0, 0, tw, th);
  hazeTintCtx.globalCompositeOperation = 'source-over';
  return hazeTintCanvas;
}

/**
 * Samples overall, left-wing, and right-wing ambient colors from active DMX outputs
 * so the real concert stage photograph reacts naturally to live lighting.
 */
export function computePhotorealAmbient(
  fixtures: Fixture[],
  outputs: FixtureComputedOutput[],
  blackout: boolean,
): PhotorealAmbient {
  let ambR = 0;
  let ambG = 0;
  let ambB = 0;
  let ambW = 0;
  let maxDim = 0;

  let lR = 0;
  let lG = 0;
  let lB = 0;
  let lW = 0;
  let lMax = 0;

  let rR = 0;
  let rG = 0;
  let rB = 0;
  let rW = 0;
  let rMax = 0;

  for (let i = 0; i < fixtures.length; i += 1) {
    const o = outputs[i];
    const f = fixtures[i];
    if (!o || o.dimmer <= 0.02) continue;
    ambR += o.r * o.dimmer;
    ambG += o.g * o.dimmer;
    ambB += o.b * o.dimmer;
    ambW += o.dimmer;
    if (o.dimmer > maxDim) maxDim = o.dimmer;

    const leftBias = Math.max(0, 1 - f.xPos * 1.45);
    const rightBias = Math.max(0, (f.xPos - 0.31) * 1.45);
    if (leftBias > 0.05) {
      const lw = o.dimmer * leftBias;
      lR += o.r * lw;
      lG += o.g * lw;
      lB += o.b * lw;
      lW += lw;
      if (lw > lMax) lMax = lw;
    }
    if (rightBias > 0.05) {
      const rw = o.dimmer * rightBias;
      rR += o.r * rw;
      rG += o.g * rw;
      rB += o.b * rw;
      rW += rw;
      if (rw > rMax) rMax = rw;
    }
  }

  return {
    r: ambW > 0.01 ? Math.round(ambR / ambW) : 95,
    g: ambW > 0.01 ? Math.round(ambG / ambW) : 115,
    b: ambW > 0.01 ? Math.round(ambB / ambW) : 205,
    intensity: blackout ? 0 : Math.min(1, maxDim),
    leftR: lW > 0.01 ? Math.round(lR / lW) : 120,
    leftG: lW > 0.01 ? Math.round(lG / lW) : 50,
    leftB: lW > 0.01 ? Math.round(lB / lW) : 220,
    leftIntensity: blackout ? 0 : Math.min(1, lMax),
    rightR: rW > 0.01 ? Math.round(rR / rW) : 120,
    rightG: rW > 0.01 ? Math.round(rG / rW) : 50,
    rightB: rW > 0.01 ? Math.round(rB / rW) : 220,
    rightIntensity: blackout ? 0 : Math.min(1, rMax),
  };
}

/**
 * Draws the real concert stage photograph using seamless 3-band vertical framing so the
 * real aluminum box truss stays crisp near the top AND the real glossy wood floor +
 * base plates + flight cases stay fully visible at the bottom at ANY viewport height.
 */
function drawStagePhoto3Band(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (iw <= 0 || ih <= 0) return;

  const sTopEnd = ih * 0.21;
  const sBotStart = ih * 0.78;
  const sMidH = sBotStart - sTopEnd;
  const sBotH = ih - sBotStart;

  const dTopH = Math.round(h * 0.22);
  const dBotH = Math.round(h * 0.27);
  const dMidH = Math.max(1, h - dTopH - dBotH);

  ctx.drawImage(img, 0, 0, iw, sTopEnd, 0, 0, w, dTopH + 1);
  ctx.drawImage(img, 0, sTopEnd, iw, sMidH, 0, dTopH, w, dMidH + 1);
  ctx.drawImage(img, 0, sBotStart, iw, sBotH, 0, dTopH + dMidH, w, dBotH + 1);
}

/**
 * Draws the photorealistic live concert stage backdrop (Option 2):
 * genuine concert stage photograph + dynamic live DMX screen washes onto the
 * real velvet curtain, brushed aluminum truss, flight cases, and glossy wooden floor.
 */
export function drawPhotorealStageEnvironment(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _dpr: number,
  ambient: PhotorealAmbient,
  fixtures: Fixture[],
  outputs: FixtureComputedOutput[],
  blackout: boolean,
) {
  ensurePhotorealAssets();

  ctx.fillStyle = '#040508';
  ctx.fillRect(0, 0, w, h);

  if (stageImg && stageImgReady) {
    ctx.save();
    drawStagePhoto3Band(ctx, stageImg, w, h);
    ctx.restore();

    // Rich dark contrast so the real photographed light beams pop off the velvet curtain
    const darkness = blackout ? 0.56 : 0.34 - ambient.intensity * 0.14;
    if (darkness > 0.02) {
      ctx.fillStyle = `rgba(3, 4, 8, ${darkness})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Real-time interactive light bounce onto the velvet curtain, aluminum truss towers & glossy floor
  if (!blackout && ambient.intensity > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    if (ambient.leftIntensity > 0.03) {
      const lg = ctx.createRadialGradient(
        w * 0.13,
        h * 0.56,
        w * 0.01,
        w * 0.14,
        h * 0.54,
        w * 0.34,
      );
      lg.addColorStop(
        0,
        `rgba(${ambient.leftR}, ${ambient.leftG}, ${ambient.leftB}, ${Math.min(0.52, ambient.leftIntensity * 0.44)})`,
      );
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w * 0.55, h);
    }

    if (ambient.rightIntensity > 0.03) {
      const rg = ctx.createRadialGradient(
        w * 0.87,
        h * 0.56,
        w * 0.01,
        w * 0.86,
        h * 0.54,
        w * 0.34,
      );
      rg.addColorStop(
        0,
        `rgba(${ambient.rightR}, ${ambient.rightG}, ${ambient.rightB}, ${Math.min(0.52, ambient.rightIntensity * 0.44)})`,
      );
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(w * 0.45, 0, w * 0.55, h);
    }

    // Per-fixture overhead aluminum truss bounce light directly behind each lit fixture
    for (let i = 0; i < fixtures.length; i += 1) {
      const f = fixtures[i];
      const o = outputs[i];
      if (!o || o.dimmer <= 0.05 || f.yPos > 0.4) continue;
      const fx = f.xPos * w;
      const fy = f.yPos * h;
      const rGlow = Math.max(w * 0.085, h * 0.38);
      const g = ctx.createRadialGradient(fx, fy, rGlow * 0.04, fx, fy + rGlow * 0.16, rGlow);
      g.addColorStop(0, `rgba(${o.r}, ${o.g}, ${o.b}, ${Math.min(0.36, o.dimmer * 0.3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(fx - rGlow, 0, rGlow * 2, h * 0.65);
    }

    // Glossy wood floor ambient tint reflecting the active stage palette
    const floorGlow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.84,
      w * 0.04,
      w * 0.5,
      h * 0.88,
      w * 0.56,
    );
    floorGlow.addColorStop(
      0,
      `rgba(${ambient.r}, ${ambient.g}, ${ambient.b}, ${Math.min(0.36, ambient.intensity * 0.3)})`,
    );
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    ctx.restore();
  }
}

/**
 * Draws slowly drifting real photographic concert haze / smoke wisps composited over
 * the lit stage beams using screen blend mode (responds dynamically to smokeActive).
 */
export function drawPhotorealHazeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ambient: PhotorealAmbient,
  hazeDensity: number,
  blackout: boolean,
) {
  if (blackout || ambient.intensity <= 0.02) return;
  const tintedHaze = getTintedHazeCanvas(ambient.r, ambient.g, ambient.b);
  if (!tintedHaze) return;

  const t = performance.now() * 0.000018;
  const alpha = Math.min(0.34, (0.05 + hazeDensity * 0.22) * (0.3 + ambient.intensity * 0.7));

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const drift1 = (t * w) % w;
  ctx.globalAlpha = alpha;
  ctx.drawImage(tintedHaze, -drift1, h * 0.14, w, h * 0.86);
  ctx.drawImage(tintedHaze, w - drift1, h * 0.14, w, h * 0.86);

  const drift2 = (t * 0.62 * w) % w;
  ctx.globalAlpha = alpha * 0.58;
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(tintedHaze, -drift2, h * 0.22, w, h * 0.78);
  ctx.drawImage(tintedHaze, w - drift2, h * 0.22, w, h * 0.78);
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a real photographed concert spotlight beam (with authentic haze ray striations,
 * dusty bokeh specks, and blazing incandescent nozzle) tinted live to ANY DMX RGB color
 * and projected along the exact live pan/tilt angle.
 */
export function drawPhotorealVolumetricBeam(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  rx: number,
  ry: number,
  _originHalf: number,
  spreadHalf: number,
  r: number,
  g: number,
  b: number,
  dim: number,
  haze: number,
  rayAlphaScale: number,
  hasGoboPattern: boolean,
  whiteBlend: number,
  floorBottomY: number,
  variantIndex = 0,
  goboAngle = 0,
) {
  const dx = rx - fx;
  const dy = ry - fy;
  const dist = Math.max(16, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const colStr = `${r}, ${g}, ${b}`;
  const hotR = Math.min(255, r + 115);
  const hotG = Math.min(255, g + 105);
  const hotB = Math.min(255, b + 90);

  // Alternate horizontal flip on neighboring beams so adjacent shafts never look cloned
  const flipX = variantIndex % 2 === 1;
  const sprite = getTintedRealBeamCanvas(r, g, b, flipX);

  if (sprite) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(fx, fy);
    // Align photographed vertical beam straight down the exact DMX pan/tilt ray
    ctx.rotate(angle - Math.PI / 2);
    // Map cone sprite width faithfully to live beamWidth / zoom
    const coneW = Math.max(24, spreadHalf * 3.05);
    const beamLen = dist * 1.07;

    // Pass 1: Full crisp real photographic volumetric haze rays
    ctx.globalAlpha = Math.min(1, dim * (0.72 + haze * 0.42) * rayAlphaScale);
    ctx.drawImage(sprite, -coneW * 0.5, -beamLen * 0.015, coneW, beamLen);

    // Pass 2: Additive bright discharge lamp core punch
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.85, dim * (0.34 + haze * 0.25) * rayAlphaScale);
    ctx.drawImage(sprite, -coneW * 0.36, -beamLen * 0.015, coneW * 0.72, beamLen * 0.96);

    ctx.restore();
  }

  // Luminous perspective floor pool where the real light beam hits the glossy wooden stage deck
  const spotRadius = spreadHalf * 1.42;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // If no specific vector gobo overrides it, project the subtle crisp optical lens pool (matching photo quality)
  if (!hasGoboPattern && goboPoolImgReady && ry > floorBottomY * 0.65) {
    const rosette = getTintedRealGoboRosette(r, g, b);
    if (rosette) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(1, 0.28);
      ctx.rotate(goboAngle * 0.5 + variantIndex * 0.45);
      const rosSize = spotRadius * 1.55;
      ctx.globalAlpha = Math.min(0.95, dim * 0.88 * rayAlphaScale);
      ctx.drawImage(rosette, -rosSize * 0.5, -rosSize * 0.5, rosSize, rosSize);
      ctx.restore();
    }
  }

  // Hot luminous bounce pool directly under impact point
  const poolGrad = ctx.createRadialGradient(rx, ry, 1, rx, ry, spotRadius * 1.15);
  poolGrad.addColorStop(
    0,
    `rgba(255, 252, 244, ${Math.min(0.92, dim * (0.58 + whiteBlend) * (hasGoboPattern ? 0.48 : 0.85) * rayAlphaScale)})`,
  );
  poolGrad.addColorStop(0.28, `rgba(${hotR}, ${hotG}, ${hotB}, ${dim * 0.58 * rayAlphaScale})`);
  poolGrad.addColorStop(0.62, `rgba(${colStr}, ${dim * 0.3 * rayAlphaScale})`);
  poolGrad.addColorStop(1, `rgba(${colStr}, 0)`);
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(rx, ry, spotRadius * 1.15, spotRadius * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mirror reflection streak stretching down across the real polished dark wood planks
  const refStretch = Math.max(spotRadius * 0.55, (floorBottomY - ry) * 0.92);
  const refGrad = ctx.createRadialGradient(
    rx,
    ry + refStretch * 0.24,
    spotRadius * 0.08,
    rx,
    ry + refStretch * 0.58,
    Math.max(spotRadius * 0.9, refStretch * 0.7),
  );
  refGrad.addColorStop(0, `rgba(${colStr}, ${dim * 0.34 * rayAlphaScale})`);
  refGrad.addColorStop(1, `rgba(${colStr}, 0)`);
  ctx.fillStyle = refGrad;
  ctx.beginPath();
  ctx.ellipse(rx, ry + refStretch * 0.44, spotRadius * 0.88, refStretch * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a crisp tight incandescent lamp emitter core & delicate lens bloom right inside
 * each hanging fixture barrel (no oversized cartoonish glow blobs).
 */
export function drawPhotorealTrussClampAndGlow(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  r: number,
  g: number,
  b: number,
  dim: number,
  dpr: number,
  compactScale: number,
) {
  if (dim <= 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Tight incandescent discharge bulb core
  const coreR = Math.max(5.5 * dpr, 11 * dpr * compactScale) * (0.7 + dim * 0.45);
  const cGrad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, coreR);
  cGrad.addColorStop(0, `rgba(255, 255, 252, ${Math.min(1, dim * 1.0)})`);
  cGrad.addColorStop(0.35, `rgba(${Math.min(255, r + 140)}, ${Math.min(255, g + 130)}, ${Math.min(255, b + 110)}, ${dim * 0.78})`);
  cGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cGrad;
  ctx.beginPath();
  ctx.arc(fx, fy, coreR, 0, Math.PI * 2);
  ctx.fill();

  // Soft wide atmospheric halo around the hot emitter lens
  const haloR = coreR * 3.1;
  const hGrad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, haloR);
  hGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${dim * 0.38})`);
  hGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${dim * 0.14})`);
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.arc(fx, fy, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
