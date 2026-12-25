import {StagePropKind} from '../types/stageProps';

export interface RimLightSample {
  r: number;
  g: number;
  b: number;
  intensity: number; // 0..1
}

/**
 * Draws a realistic concert-stage backwall, glossy floor deck, vertical truss towers,
 * and overhead aluminum box truss with metallic bevels.
 */
export function drawRealisticStageEnvironment(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  compactScale: number,
  ambientR: number,
  ambientG: number,
  ambientB: number,
  ambientIntensity: number,
) {
  const horizonY = h * 0.7;

  // 1. Deep architectural concert backdrop with subtle vertical acoustic curtain pleats
  const bgGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  bgGrad.addColorStop(0, '#04060A');
  bgGrad.addColorStop(0.65, '#070B13');
  bgGrad.addColorStop(1, '#0C121E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Subtle ambient wash hitting the backdrop curtain
  if (ambientIntensity > 0.02) {
    const washGrad = ctx.createRadialGradient(
      w * 0.5,
      horizonY * 0.45,
      w * 0.04,
      w * 0.5,
      horizonY * 0.65,
      w * 0.55,
    );
    washGrad.addColorStop(
      0,
      `rgba(${ambientR}, ${ambientG}, ${ambientB}, ${Math.min(0.22, ambientIntensity * 0.18)})`,
    );
    washGrad.addColorStop(1, `rgba(${ambientR}, ${ambientG}, ${ambientB}, 0)`);
    ctx.fillStyle = washGrad;
    ctx.fillRect(0, 0, w, horizonY + 2);
  }

  // Faint vertical curtain folds
  const folds = 32;
  ctx.save();
  for (let i = 0; i < folds; i += 1) {
    const x = (i / folds) * w;
    const fw = w / folds;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, 0, fw * 0.55, horizonY);
  }
  ctx.restore();

  // 2. Raised glossy black marley/wooden stage deck
  const deckTopY = horizonY;
  const deckLipH = Math.max(3 * dpr, h * 0.028);
  const deckGrad = ctx.createLinearGradient(0, deckTopY, 0, h);
  deckGrad.addColorStop(0, '#0C1018');
  deckGrad.addColorStop(0.22, '#0E131D');
  deckGrad.addColorStop(0.75, '#090C14');
  deckGrad.addColorStop(1, '#05070B');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, deckTopY, w, h - deckTopY);

  // Subtle stage floor reflection tinted by overhead lights
  if (ambientIntensity > 0.02) {
    const refGrad = ctx.createRadialGradient(
      w * 0.5,
      deckTopY + (h - deckTopY) * 0.25,
      w * 0.02,
      w * 0.5,
      deckTopY + (h - deckTopY) * 0.55,
      w * 0.56,
    );
    refGrad.addColorStop(
      0,
      `rgba(${ambientR}, ${ambientG}, ${ambientB}, ${Math.min(0.2, ambientIntensity * 0.16)})`,
    );
    refGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = refGrad;
    ctx.fillRect(0, deckTopY, w, h - deckTopY);
  }

  // Stage back riser edge highlight
  const edgeGrad = ctx.createLinearGradient(0, deckTopY, w, deckTopY);
  edgeGrad.addColorStop(0, 'rgba(148,163,184,0.04)');
  edgeGrad.addColorStop(0.5, 'rgba(203,213,225,0.2)');
  edgeGrad.addColorStop(1, 'rgba(148,163,184,0.04)');
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = Math.max(1, dpr * 0.9);
  ctx.beginPath();
  ctx.moveTo(0, deckTopY);
  ctx.lineTo(w, deckTopY);
  ctx.stroke();

  // Perspective stage panel seams (subtle marley/deck boards)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
  ctx.lineWidth = Math.max(0.7, dpr * 0.65);
  for (let i = -7; i <= 7; i += 1) {
    const topX = w * 0.5 + i * (w * 0.062);
    const botX = w * 0.5 + i * (w * 0.155);
    ctx.beginPath();
    ctx.moveTo(topX, deckTopY);
    ctx.lineTo(botX, h);
    ctx.stroke();
  }
  for (let r = 1; r <= 4; r += 1) {
    const tVal = r / 4;
    const y = deckTopY + tVal * tVal * (h - deckTopY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Stage front apron shadow bar (slight depth edge at bottom)
  const frontGrad = ctx.createLinearGradient(0, h - deckLipH, 0, h);
  frontGrad.addColorStop(0, 'rgba(148,163,184,0.08)');
  frontGrad.addColorStop(1, 'rgba(2,4,8,0.85)');
  ctx.fillStyle = frontGrad;
  ctx.fillRect(0, h - deckLipH, w, deckLipH);

  // 3. Left & Right Vertical Aluminum Truss Towers
  const towerW = Math.max(6 * dpr, w * 0.018);
  const trussY = h * 0.135;
  const trussH = Math.max(5 * dpr, h * 0.044);
  const trussX1 = w * 0.032;
  const trussX2 = w * 0.968;

  const drawVerticalTower = (tx: number) => {
    const tTop = trussY - trussH * 0.5;
    const tBot = deckTopY + h * 0.04;
    const towerGrad = ctx.createLinearGradient(tx - towerW * 0.5, 0, tx + towerW * 0.5, 0);
    towerGrad.addColorStop(0, 'rgba(71,85,105,0.22)');
    towerGrad.addColorStop(0.5, 'rgba(148,163,184,0.34)');
    towerGrad.addColorStop(1, 'rgba(51,65,85,0.2)');
    ctx.strokeStyle = towerGrad;
    ctx.lineWidth = Math.max(1, dpr * compactScale);

    ctx.beginPath();
    ctx.moveTo(tx - towerW * 0.5, tTop);
    ctx.lineTo(tx - towerW * 0.5, tBot);
    ctx.moveTo(tx + towerW * 0.5, tTop);
    ctx.lineTo(tx + towerW * 0.5, tBot);

    const vSegs = 10;
    const vStep = (tBot - tTop) / vSegs;
    for (let s = 0; s < vSegs; s += 1) {
      const sy = tTop + s * vStep;
      ctx.moveTo(tx - towerW * 0.5, sy);
      ctx.lineTo(tx + towerW * 0.5, sy + vStep * 0.5);
      ctx.lineTo(tx - towerW * 0.5, sy + vStep);
    }
    ctx.stroke();

    // Base plate
    ctx.fillStyle = '#0B1018';
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.fillRect(tx - towerW * 0.95, tBot - 2, towerW * 1.9, Math.max(3, 4 * dpr * compactScale));
    ctx.strokeRect(tx - towerW * 0.95, tBot - 2, towerW * 1.9, Math.max(3, 4 * dpr * compactScale));
  };

  drawVerticalTower(trussX1 + towerW * 0.5);
  drawVerticalTower(trussX2 - towerW * 0.5);

  // 4. Overhead Box Aluminum Truss with metallic highlight
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.75)';
  ctx.lineWidth = Math.max(2.5, trussH * 0.95);
  ctx.beginPath();
  ctx.moveTo(trussX1, trussY);
  ctx.lineTo(trussX2, trussY);
  ctx.stroke();

  const barGrad = ctx.createLinearGradient(0, trussY - trussH * 0.5, 0, trussY + trussH * 0.5);
  barGrad.addColorStop(0, 'rgba(226,232,240,0.48)');
  barGrad.addColorStop(0.5, 'rgba(148,163,184,0.3)');
  barGrad.addColorStop(1, 'rgba(71,85,105,0.42)');
  ctx.strokeStyle = barGrad;
  ctx.lineWidth = Math.max(1, 1.35 * dpr * compactScale);
  ctx.beginPath();
  ctx.moveTo(trussX1, trussY - trussH * 0.5);
  ctx.lineTo(trussX2, trussY - trussH * 0.5);
  ctx.moveTo(trussX1, trussY + trussH * 0.5);
  ctx.lineTo(trussX2, trussY + trussH * 0.5);
  const segs = 28;
  const segW = (trussX2 - trussX1) / segs;
  for (let s = 0; s < segs; s += 1) {
    const sx = trussX1 + s * segW;
    ctx.moveTo(sx, trussY - trussH * 0.5);
    ctx.lineTo(sx + segW * 0.5, trussY + trussH * 0.5);
    ctx.lineTo(sx + segW, trussY - trussH * 0.5);
  }
  ctx.stroke();

  // Top metallic specular edge
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(0.6, 0.7 * dpr);
  ctx.beginPath();
  ctx.moveTo(trussX1, trussY - trussH * 0.5);
  ctx.lineTo(trussX2, trussY - trussH * 0.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a single realistic stage prop (musician, instrument, or stage gear) anchored
 * at floor center `(anchorX, anchorY)` with dynamic rim-lighting and soft floor contact shadow.
 */
export function drawStageProp(
  ctx: CanvasRenderingContext2D,
  kind: StagePropKind,
  anchorX: number,
  anchorY: number,
  unitH: number,
  flipX: boolean,
  selected: boolean,
  rim: RimLightSample,
  dpr: number,
) {
  const s = Math.max(14 * dpr, unitH);
  const bodyDark = '#0D1119';
  const bodyMid = '#1A2232';
  const metal = '#94A3B8';
  const metalBright = '#CBD5E1';
  const wood = '#8A5A36';
  const woodDark = '#5C3820';
  const woodLight = '#B97E4D';
  const accentGold = '#D6A95C';

  const rimAlpha = Math.min(0.95, 0.25 + rim.intensity * 0.75);
  const rimCol = `rgba(${Math.min(255, rim.r + 55)}, ${Math.min(255, rim.g + 55)}, ${Math.min(255, rim.b + 55)}, ${rimAlpha})`;
  const rimSoft = `rgba(${rim.r}, ${rim.g}, ${rim.b}, ${Math.min(0.55, rim.intensity * 0.45)})`;

  // Ground contact shadow + light reflection under prop
  ctx.save();
  const shadowW =
    kind === 'drums' || kind === 'drummer' || kind === 'dj_booth'
      ? s * 0.72
      : kind === 'keyboard' || kind === 'keyboardist'
        ? s * 0.52
        : kind === 'stage_monitor'
          ? s * 0.36
          : s * 0.34;
  const shadowH = Math.max(2.5, s * 0.085);
  const shGrad = ctx.createRadialGradient(
    anchorX,
    anchorY,
    shadowW * 0.1,
    anchorX,
    anchorY,
    shadowW,
  );
  shGrad.addColorStop(0, 'rgba(0,0,0,0.72)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(anchorX, anchorY, shadowW, shadowH, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle colored bounce halo on floor
  if (rim.intensity > 0.06) {
    const bounceGrad = ctx.createRadialGradient(
      anchorX,
      anchorY - s * 0.02,
      1,
      anchorX,
      anchorY,
      shadowW * 1.15,
    );
    bounceGrad.addColorStop(0, rimSoft);
    bounceGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bounceGrad;
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY, shadowW * 1.15, shadowH * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Helper to stroke clean rim outline
  const applyBodyStyle = (lw = 0.02) => {
    ctx.fillStyle = bodyDark;
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = Math.max(0.8, s * lw);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  // Transform into normalized local space where (0, 0) is bottom-center on floor
  // and -1.0 is top of a standard human figure height `s`.
  ctx.save();
  ctx.translate(anchorX, anchorY);
  if (flipX) ctx.scale(-1, 1);

  const drawHumanBase = (opts?: {wideStance?: boolean; seated?: boolean}) => {
    applyBodyStyle(0.022);
    const seated = opts?.seated;
    const wide = opts?.wideStance;
    // Legs
    if (!seated) {
      ctx.beginPath();
      if (wide) {
        ctx.moveTo(-0.1, -0.44);
        ctx.lineTo(-0.2, -0.02);
        ctx.moveTo(0.1, -0.44);
        ctx.lineTo(0.2, -0.02);
      } else {
        ctx.moveTo(-0.08, -0.44);
        ctx.lineTo(-0.11, -0.02);
        ctx.moveTo(0.08, -0.44);
        ctx.lineTo(0.11, -0.02);
      }
      ctx.lineWidth = 0.115;
      ctx.strokeStyle = bodyDark;
      ctx.stroke();
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = rimCol;
      ctx.stroke();
      // Boots
      ctx.fillStyle = '#090C12';
      ctx.beginPath();
      ctx.ellipse(wide ? -0.22 : -0.12, -0.01, 0.08, 0.032, 0, 0, Math.PI * 2);
      ctx.ellipse(wide ? 0.22 : 0.12, -0.01, 0.08, 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Torso
    const tY = seated ? -0.34 : -0.44;
    ctx.fillStyle = bodyMid;
    ctx.beginPath();
    ctx.moveTo(-0.15, tY);
    ctx.lineTo(-0.19, tY - 0.34);
    ctx.quadraticCurveTo(0, tY - 0.4, 0.19, tY - 0.34);
    ctx.lineTo(0.15, tY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.022;
    ctx.stroke();

    // Head + subtle rim
    const headY = tY - 0.48;
    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.arc(0, headY, 0.105, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.022;
    ctx.stroke();
  };

  const drawDrumKitLocal = (withDrummer: boolean) => {
    if (withDrummer) {
      ctx.save();
      ctx.scale(0.88, 0.88);
      ctx.translate(0, -0.16);
      drawHumanBase({seated: true});
      // Drumsticks raised
      ctx.strokeStyle = woodLight;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.moveTo(-0.16, -0.56);
      ctx.lineTo(-0.29, -0.78);
      ctx.moveTo(0.16, -0.56);
      ctx.lineTo(0.28, -0.8);
      ctx.stroke();
      ctx.restore();
    }

    // Cymbal stands
    ctx.strokeStyle = metal;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(-0.46, 0);
    ctx.lineTo(-0.46, -0.66);
    ctx.moveTo(0.45, 0);
    ctx.lineTo(0.45, -0.62);
    ctx.moveTo(-0.34, 0);
    ctx.lineTo(-0.34, -0.44);
    ctx.stroke();

    // Brass cymbals
    ctx.fillStyle = accentGold;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 0.015;
    // Crash left
    ctx.beginPath();
    ctx.ellipse(-0.46, -0.67, 0.17, 0.036, -0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ride right
    ctx.beginPath();
    ctx.ellipse(0.45, -0.63, 0.19, 0.04, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hi-hat
    ctx.beginPath();
    ctx.ellipse(-0.34, -0.44, 0.11, 0.022, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rack Toms
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.018;
    ctx.fillRect(-0.21, -0.5, 0.17, 0.14);
    ctx.strokeRect(-0.21, -0.5, 0.17, 0.14);
    ctx.fillRect(0.04, -0.5, 0.17, 0.14);
    ctx.strokeRect(0.04, -0.5, 0.17, 0.14);

    // Floor tom & Snare
    ctx.fillStyle = '#162032';
    ctx.fillRect(0.24, -0.34, 0.19, 0.24);
    ctx.strokeRect(0.24, -0.34, 0.19, 0.24);
    ctx.fillRect(-0.34, -0.31, 0.16, 0.11);
    ctx.strokeRect(-0.34, -0.31, 0.16, 0.11);

    // Kick Drum (center focal point)
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.arc(0, -0.22, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = metalBright;
    ctx.lineWidth = 0.032;
    ctx.stroke();
    // Front resonant head subtle emblem ring
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.arc(0, -0.22, 0.17, 0, Math.PI * 2);
    ctx.stroke();
    // Kick port hole
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.arc(0.07, -0.17, 0.042, 0, Math.PI * 2);
    ctx.fill();
    // Spurs
    ctx.strokeStyle = metal;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(-0.18, -0.1);
    ctx.lineTo(-0.27, 0);
    ctx.moveTo(0.18, -0.1);
    ctx.lineTo(0.27, 0);
    ctx.stroke();
  };

  const drawGuitarShape = (type: 'electric' | 'acoustic' | 'bass') => {
    const scaleY = type === 'bass' ? 1.12 : 1;
    ctx.save();
    ctx.scale(1, scaleY);
    // Neck & headstock
    ctx.fillStyle = wood;
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.016;
    ctx.fillRect(-0.026, -0.62, 0.052, 0.44);
    ctx.strokeRect(-0.026, -0.62, 0.052, 0.44);
    ctx.fillStyle = type === 'acoustic' ? woodDark : bodyMid;
    ctx.beginPath();
    ctx.roundRect(-0.048, -0.74, 0.096, 0.13, 0.02);
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle =
      type === 'acoustic' ? wood : type === 'bass' ? '#7F1D1D' : '#1E3A5F';
    ctx.beginPath();
    if (type === 'acoustic') {
      ctx.ellipse(0, -0.14, 0.17, 0.19, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(0, -0.34);
      ctx.bezierCurveTo(0.14, -0.34, 0.14, -0.19, 0.09, -0.15);
      ctx.bezierCurveTo(0.18, -0.12, 0.19, 0.02, 0, 0.02);
      ctx.bezierCurveTo(-0.19, 0.02, -0.18, -0.12, -0.09, -0.15);
      ctx.bezierCurveTo(-0.14, -0.19, -0.14, -0.34, 0, -0.34);
    }
    ctx.fill();
    ctx.stroke();

    if (type === 'acoustic') {
      ctx.fillStyle = '#090C12';
      ctx.beginPath();
      ctx.arc(0, -0.19, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accentGold;
      ctx.lineWidth = 0.012;
      ctx.stroke();
    } else {
      // Pickups & pickguard highlight
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-0.055, -0.22, 0.11, 0.032);
      ctx.fillRect(-0.055, -0.14, 0.11, 0.032);
    }
    ctx.restore();
  };

  const drawConcertinaLocal = (scaleFactor: number) => {
    ctx.save();
    ctx.scale(scaleFactor, scaleFactor);
    // Bellows pleated center
    ctx.fillStyle = '#B91C1C';
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.roundRect(-0.16, -0.13, 0.32, 0.26, 0.02);
    ctx.fill();
    ctx.stroke();

    // Pleat lines
    ctx.strokeStyle = '#FEE2E2';
    ctx.lineWidth = 0.016;
    for (let i = -3; i <= 3; i += 1) {
      const px = i * 0.04;
      ctx.beginPath();
      ctx.moveTo(px, -0.125);
      ctx.lineTo(px, 0.125);
      ctx.stroke();
    }

    // Left & Right wooden/gold end caps
    ctx.fillStyle = woodDark;
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 0.022;
    ctx.beginPath();
    ctx.roundRect(-0.27, -0.16, 0.12, 0.32, 0.035);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(0.15, -0.16, 0.12, 0.32, 0.035);
    ctx.fill();
    ctx.stroke();

    // Pearl buttons
    ctx.fillStyle = '#F8FAFC';
    for (const bx of [-0.21, 0.21]) {
      for (const by of [-0.08, 0, 0.08]) {
        ctx.beginPath();
        ctx.arc(bx, by, 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  const drawKeyboardRigLocal = () => {
    // X-stand legs
    ctx.strokeStyle = metal;
    ctx.lineWidth = 0.028;
    ctx.beginPath();
    ctx.moveTo(-0.34, 0);
    ctx.lineTo(0.28, -0.44);
    ctx.moveTo(0.34, 0);
    ctx.lineTo(-0.28, -0.44);
    ctx.stroke();
    // Main keyboard body
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.roundRect(-0.42, -0.52, 0.84, 0.11, 0.02);
    ctx.fill();
    ctx.stroke();
    // White & black keys strip
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-0.38, -0.465, 0.76, 0.042);
    ctx.fillStyle = '#090D16';
    for (let i = -7; i <= 7; i += 1) {
      if (i % 3 === 0) continue;
      ctx.fillRect(i * 0.048, -0.468, 0.024, 0.025);
    }
    // Upper tier synth
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-0.32, -0.62, 0.64, 0.075, 0.015);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-0.28, -0.585, 0.56, 0.024);
  };

  ctx.scale(s, s);

  switch (kind) {
    case 'vocalist': {
      drawHumanBase();
      // Arms holding mic
      ctx.strokeStyle = bodyMid;
      ctx.lineWidth = 0.085;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.16, -0.74);
      ctx.lineTo(-0.1, -0.58);
      ctx.moveTo(0.16, -0.74);
      ctx.lineTo(0.08, -0.76);
      ctx.stroke();
      // Mic stand beside vocalist
      ctx.strokeStyle = metalBright;
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.moveTo(0.15, -0.02);
      ctx.lineTo(0.15, -0.82);
      ctx.moveTo(0.04, 0);
      ctx.lineTo(0.26, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.15, -0.81);
      ctx.lineTo(0.03, -0.85);
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(0.02, -0.85, 0.034, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'guitarist':
    case 'bassist': {
      drawHumanBase({wideStance: true});
      ctx.save();
      ctx.translate(-0.04, -0.52);
      ctx.rotate(-0.98);
      ctx.scale(0.95, 0.95);
      drawGuitarShape(kind === 'bassist' ? 'bass' : 'electric');
      ctx.restore();
      break;
    }

    case 'drummer': {
      drawDrumKitLocal(true);
      break;
    }

    case 'keyboardist': {
      ctx.save();
      ctx.translate(0, -0.1);
      drawHumanBase();
      ctx.restore();
      drawKeyboardRigLocal();
      break;
    }

    case 'concertina_player': {
      drawHumanBase({wideStance: false});
      ctx.save();
      ctx.translate(0, -0.62);
      drawConcertinaLocal(0.88);
      ctx.restore();
      break;
    }

    case 'guitar_electric':
    case 'guitar_acoustic':
    case 'bass': {
      // Floor stand cradle
      ctx.strokeStyle = metal;
      ctx.lineWidth = 0.024;
      ctx.beginPath();
      ctx.moveTo(-0.14, 0);
      ctx.lineTo(0, -0.22);
      ctx.lineTo(0.14, 0);
      ctx.stroke();
      ctx.save();
      ctx.translate(0, -0.05);
      drawGuitarShape(
        kind === 'guitar_acoustic'
          ? 'acoustic'
          : kind === 'bass'
            ? 'bass'
            : 'electric',
      );
      ctx.restore();
      break;
    }

    case 'drums': {
      drawDrumKitLocal(false);
      break;
    }

    case 'keyboard': {
      drawKeyboardRigLocal();
      break;
    }

    case 'concertina': {
      ctx.save();
      ctx.translate(0, -0.24);
      drawConcertinaLocal(1.25);
      ctx.restore();
      break;
    }

    case 'mic_stand': {
      ctx.strokeStyle = metalBright;
      ctx.lineWidth = 0.026;
      // Tripod legs
      ctx.beginPath();
      ctx.moveTo(0, -0.18);
      ctx.lineTo(-0.18, 0);
      ctx.moveTo(0, -0.18);
      ctx.lineTo(0.18, 0);
      ctx.moveTo(0, -0.18);
      ctx.lineTo(0, 0.02);
      // Pole
      ctx.moveTo(0, -0.18);
      ctx.lineTo(0, -0.82);
      ctx.stroke();
      // Boom arm
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.74);
      ctx.lineTo(0.18, -0.89);
      ctx.stroke();
      // Mic capsule
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.015;
      ctx.beginPath();
      ctx.ellipse(0.2, -0.9, 0.055, 0.036, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = metalBright;
      ctx.beginPath();
      ctx.arc(0.22, -0.91, 0.028, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mic_wireless': {
      ctx.save();
      ctx.translate(0, -0.3);
      ctx.rotate(-0.45);
      // Handle
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.roundRect(-0.048, -0.12, 0.096, 0.34, 0.028);
      ctx.fill();
      ctx.stroke();
      // Mute switch glow
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-0.018, 0.04, 0.036, 0.07);
      // Grille mesh
      ctx.fillStyle = metalBright;
      ctx.beginPath();
      ctx.arc(0, -0.18, 0.088, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.015;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'guitar_stand': {
      ctx.strokeStyle = metalBright;
      ctx.lineWidth = 0.03;
      // A-frame tripod
      ctx.beginPath();
      ctx.moveTo(-0.18, 0);
      ctx.lineTo(0, -0.44);
      ctx.lineTo(0.18, 0);
      ctx.moveTo(-0.12, -0.12);
      ctx.lineTo(0.12, -0.12);
      ctx.moveTo(0, -0.44);
      ctx.lineTo(0, -0.58);
      ctx.stroke();
      // U-neck cradle
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 0.028;
      ctx.beginPath();
      ctx.arc(0, -0.61, 0.06, 0.25, Math.PI - 0.25);
      ctx.stroke();
      break;
    }

    case 'stage_monitor': {
      ctx.fillStyle = '#0B0F17';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.moveTo(-0.28, 0);
      ctx.lineTo(0.28, 0);
      ctx.lineTo(0.2, -0.22);
      ctx.lineTo(-0.2, -0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Woofer grille
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(-0.08, -0.11, 0.095, 0.068, 0, 0, Math.PI * 2);
      ctx.ellipse(0.1, -0.11, 0.065, 0.048, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'dj_booth': {
      // Facade cabinet with glowing backlit LED panel strip
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.roundRect(-0.56, -0.46, 1.12, 0.46, 0.03);
      ctx.fill();
      ctx.stroke();
      // Front luminous geometric strip
      ctx.fillStyle = rimSoft;
      ctx.fillRect(-0.49, -0.39, 0.98, 0.32);
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.012;
      ctx.strokeRect(-0.49, -0.39, 0.98, 0.32);
      // Turntables & mixer silhouette on top
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-0.44, -0.52, 0.24, 0.06);
      ctx.fillRect(-0.14, -0.54, 0.28, 0.08);
      ctx.fillRect(0.2, -0.52, 0.24, 0.06);
      // DJ headphones silhouette behind booth
      ctx.fillStyle = bodyDark;
      ctx.beginPath();
      ctx.arc(0, -0.68, 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.018;
      ctx.stroke();
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.roundRect(-0.16, -0.6, 0.32, 0.08, 0.02);
      ctx.fill();
      break;
    }

    case 'pa_speaker': {
      // Heavy tripod base
      ctx.strokeStyle = metal;
      ctx.lineWidth = 0.028;
      ctx.beginPath();
      ctx.moveTo(0, -0.32);
      ctx.lineTo(-0.22, 0);
      ctx.moveTo(0, -0.32);
      ctx.lineTo(0.22, 0);
      ctx.moveTo(0, -0.32);
      ctx.lineTo(0, -0.44);
      ctx.stroke();
      // Speaker cabinet
      ctx.fillStyle = '#0A0E17';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.roundRect(-0.17, -0.96, 0.34, 0.54, 0.035);
      ctx.fill();
      ctx.stroke();
      // Woofer & horn
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, -0.61, 0.115, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 0.012;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-0.085, -0.89, 0.17, 0.1);
      // Tiny power LED
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(0.11, -0.91, 0.016, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();

  // Selection frame around the prop when clicked on stage
  if (selected) {
    const bw =
      kind === 'drums' || kind === 'drummer' || kind === 'dj_booth'
        ? s * 1.18
        : kind === 'keyboard' || kind === 'keyboardist'
          ? s * 0.94
          : kind === 'concertina'
            ? s * 0.72
            : s * 0.62;
    const bh =
      kind === 'stage_monitor'
        ? s * 0.34
        : kind === 'concertina'
          ? s * 0.56
          : kind === 'dj_booth'
            ? s * 0.84
            : s * 1.06;

    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(1.2, 1.5 * dpr);
    ctx.setLineDash([4 * dpr, 3 * dpr]);
    ctx.strokeRect(anchorX - bw / 2, anchorY - bh, bw, bh);
    ctx.setLineDash([]);
    ctx.restore();
  }
}
