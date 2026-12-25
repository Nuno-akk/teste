import {GoboGlyphShape, PrismGlyphShape} from '../engine/goboPrismProfiles';

// Reusable offscreen scratch buffer for soft feathered optical gobo floor projections
let goboScratchCanvas: HTMLCanvasElement | null = null;
let goboScratchCtx: CanvasRenderingContext2D | null = null;

function ensureGoboScratch(): {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D} | null {
  if (typeof document === 'undefined') return null;
  if (!goboScratchCanvas) {
    goboScratchCanvas = document.createElement('canvas');
    goboScratchCanvas.width = 256;
    goboScratchCanvas.height = 256;
    goboScratchCtx = goboScratchCanvas.getContext('2d');
  }
  if (!goboScratchCtx || !goboScratchCanvas) return null;
  return {canvas: goboScratchCanvas, ctx: goboScratchCtx};
}

/**
 * Draws the projected geometric gobo drawing onto the stage floor ellipse
 * centered at (cx, cy) with horizontal radius `radius`, soft radial feathering,
 * optical bloom, and perspective squash so it blends smoothly into the floor.
 */
export function drawGoboProjection(
  ctx: CanvasRenderingContext2D,
  shape: GoboGlyphShape,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
  dpr: number,
  squashY = 0.34,
) {
  if (shape === 'open' || radius < 2 || alpha <= 0.02) return;

  const scratch = ensureGoboScratch();
  if (!scratch) return;

  const s = scratch.canvas.width;
  const half = s * 0.5;
  const patR = s * 0.34;
  const sCtx = scratch.ctx;

  const cr = Math.min(255, r + 110);
  const cg = Math.min(255, g + 110);
  const cb = Math.min(255, b + 100);
  const lw = Math.max(4, patR * 0.14);

  sCtx.save();
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.clearRect(0, 0, s, s);
  sCtx.translate(half, half);
  sCtx.rotate(angle);

  // Soft wide under-glow inside the gobo optics (simulates haze scatter on floor)
  const bloomGrad = sCtx.createRadialGradient(0, 0, patR * 0.05, 0, 0, patR * 1.38);
  bloomGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.55)`);
  bloomGrad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, 0.3)`);
  bloomGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  sCtx.fillStyle = bloomGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, patR * 1.38, 0, Math.PI * 2);
  sCtx.fill();

  const solid = `rgba(${cr}, ${cg}, ${cb}, 0.92)`;
  sCtx.fillStyle = solid;
  sCtx.strokeStyle = solid;
  sCtx.lineWidth = lw;
  sCtx.lineCap = 'round';
  sCtx.lineJoin = 'round';
  sCtx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.85)`;
  sCtx.shadowBlur = Math.max(6, patR * 0.22);

  // Inner pattern draws at normalized `radius = patR` centered at (0, 0)
  const origRadius = radius;
  radius = patR;
  const origCtx = ctx;
  ctx = sCtx;
  const _savedOuterAlpha = alpha;
  const _savedDpr = dpr;
  void origCtx;
  void _savedDpr;

  switch (shape) {
    case 'dot_small': {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ring': {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.2, radius * 0.2);
      ctx.stroke();
      break;
    }

    case 'double_ring': {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, radius * 0.13);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'dots_circle': {
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI * 2) / 8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radius * 0.64, Math.sin(a) * radius * 0.64, radius * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.17, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'quad_dots': {
      const d = radius * 0.44;
      const dr = radius * 0.22;
      for (const [ox, oy] of [
        [-d, -d],
        [d, -d],
        [-d, d],
        [d, d],
      ]) {
        ctx.beginPath();
        ctx.arc(ox, oy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? radius * 0.86 : radius * 0.36;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'flower': {
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI * 2) / 6;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(radius * 0.48, 0, radius * 0.3, radius * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'triangle': {
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * radius * 0.82;
        const py = Math.sin(a) * radius * 0.82;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = Math.max(1.2, radius * 0.16);
      ctx.stroke();

      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * radius * 0.4;
        const py = Math.sin(a) * radius * 0.4;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'spiral': {
      ctx.beginPath();
      const turns = 2.4;
      const steps = 42;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const a = t * Math.PI * 2 * turns;
        const rad = t * radius * 0.82;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineWidth = Math.max(1.2, radius * 0.14);
      ctx.stroke();
      break;
    }

    case 'turbine': {
      for (let i = 0; i < 5; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.moveTo(radius * 0.16, 0);
        ctx.lineTo(radius * 0.78, -radius * 0.24);
        ctx.quadraticCurveTo(radius * 0.88, radius * 0.08, radius * 0.62, radius * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'cross_break': {
      const armW = radius * 0.24;
      const inner = radius * 0.22;
      const len = radius * 0.58;
      ctx.fillRect(-armW / 2, -inner - len, armW, len);
      ctx.fillRect(-armW / 2, inner, armW, len);
      ctx.fillRect(-inner - len, -armW / 2, len, armW);
      ctx.fillRect(inner, -armW / 2, len, armW);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wave_bars': {
      ctx.lineWidth = Math.max(1.1, radius * 0.15);
      for (const offset of [-0.42, 0, 0.42]) {
        const y = offset * radius;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.72, y);
        ctx.quadraticCurveTo(-radius * 0.36, y - radius * 0.26, 0, y);
        ctx.quadraticCurveTo(radius * 0.36, y + radius * 0.26, radius * 0.72, y);
        ctx.stroke();
      }
      break;
    }

    case 'sunburst': {
      ctx.lineWidth = Math.max(1, radius * 0.12);
      for (let i = 0; i < 10; i += 1) {
        const a = (i * Math.PI * 2) / 10;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
        ctx.lineTo(Math.cos(a) * radius * 0.86, Math.sin(a) * radius * 0.86);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'grid': {
      ctx.lineWidth = Math.max(0.9, radius * 0.1);
      for (const pos of [-0.45, 0, 0.45]) {
        const c = pos * radius;
        const half = Math.sqrt(Math.max(0.1, 0.82 * 0.82 - pos * pos)) * radius;
        ctx.beginPath();
        ctx.moveTo(c, -half);
        ctx.lineTo(c, half);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-half, c);
        ctx.lineTo(half, c);
        ctx.stroke();
      }
      break;
    }

    case 'spin_slow':
    case 'spin_fast': {
      const segs = shape === 'spin_fast' ? 8 : 6;
      const step = (Math.PI * 2) / segs;
      ctx.lineWidth = Math.max(1.2, radius * 0.16);
      for (let i = 0; i < segs; i += 1) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.68, i * step, i * step + step * 0.56);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  sCtx.shadowBlur = 0;
  sCtx.restore();

  // Soft radial edge feather mask so the entire gobo melts naturally into the dark floor
  sCtx.save();
  sCtx.globalCompositeOperation = 'destination-in';
  const fadeMask = sCtx.createRadialGradient(half, half, patR * 0.18, half, half, half * 0.96);
  fadeMask.addColorStop(0, 'rgba(255,255,255,1)');
  fadeMask.addColorStop(0.58, 'rgba(255,255,255,0.88)');
  fadeMask.addColorStop(0.84, 'rgba(255,255,255,0.34)');
  fadeMask.addColorStop(1, 'rgba(255,255,255,0)');
  sCtx.fillStyle = fadeMask;
  sCtx.fillRect(0, 0, s, s);
  sCtx.restore();

  // Composite flat in perspective onto the stage floor using screen/lighter blend
  const drawSize = origRadius * 2.95;
  origCtx.save();
  origCtx.globalCompositeOperation = 'screen';
  origCtx.translate(cx, cy);
  origCtx.scale(1, squashY);

  // Soft outer floor bounce glow
  origCtx.globalAlpha = Math.min(0.62, _savedOuterAlpha * 0.55);
  origCtx.drawImage(
    scratch.canvas,
    -drawSize * 0.62,
    -drawSize * 0.62,
    drawSize * 1.24,
    drawSize * 1.24,
  );

  // Crisp feathered gobo pattern core melting into the wood grain
  origCtx.globalAlpha = Math.min(0.92, _savedOuterAlpha * 0.82);
  origCtx.drawImage(
    scratch.canvas,
    -drawSize * 0.5,
    -drawSize * 0.5,
    drawSize,
    drawSize,
  );

  origCtx.restore();

  // Subtle mirror reflection stretched slightly forward along the glossy floor
  origCtx.save();
  origCtx.globalCompositeOperation = 'screen';
  origCtx.translate(cx, cy + origRadius * squashY * 0.72);
  origCtx.scale(1, squashY * 0.95);
  origCtx.globalAlpha = Math.min(0.28, _savedOuterAlpha * 0.24);
  origCtx.drawImage(
    scratch.canvas,
    -drawSize * 0.46,
    -drawSize * 0.46,
    drawSize * 0.92,
    drawSize * 0.92,
  );
  origCtx.restore();
}

export interface PrismRayOffset {
  angleOffset: number;
  distFactor: number;
  spreadFactor: number;
}

/**
 * Computes angular ray offsets for volumetric prism beams based on the selected prism shape.
 */
export function getPrismRayLayout(
  shape: PrismGlyphShape | null,
  prismAngle: number,
): PrismRayOffset[] {
  if (!shape || shape === 'off') {
    return [{angleOffset: 0, distFactor: 1, spreadFactor: 1}];
  }

  const sway = Math.sin(prismAngle);

  switch (shape) {
    case 'prism_3':
      return [-0.11, 0, 0.11].map((base) => ({
        angleOffset: base,
        distFactor: 1,
        spreadFactor: 0.64,
      }));
    case 'prism_3_spin':
      return [0, 1, 2].map((i) => ({
        angleOffset: Math.sin(prismAngle + (i * Math.PI * 2) / 3) * 0.14,
        distFactor: 0.94 + Math.cos(prismAngle + (i * Math.PI * 2) / 3) * 0.08,
        spreadFactor: 0.6,
      }));
    case 'prism_6':
      return Array.from({length: 6}, (_, i) => {
        const a = prismAngle + (i * Math.PI * 2) / 6;
        return {
          angleOffset: Math.cos(a) * 0.16,
          distFactor: 0.92 + Math.sin(a) * 0.09,
          spreadFactor: 0.46,
        };
      });
    case 'prism_6_12':
    case 'prism_6_12_spin': {
      const innerRays = Array.from({length: 6}, (_, i) => {
        const a = prismAngle - Math.PI / 6 + (i * Math.PI * 2) / 6;
        return {
          angleOffset: Math.cos(a) * 0.11,
          distFactor: 0.96 + Math.sin(a) * 0.06,
          spreadFactor: 0.28,
        };
      });
      const outerRays = Array.from({length: 12}, (_, i) => {
        const a = prismAngle + (i * Math.PI * 2) / 12;
        return {
          angleOffset: Math.cos(a) * 0.21 + sway * 0.01,
          distFactor: 0.89 + Math.sin(a) * 0.1,
          spreadFactor: 0.26,
        };
      });
      return [...innerRays, ...outerRays];
    }
    case 'prism_8':
    case 'prism_8_spin':
    case 'prism_rev':
      return Array.from({length: 8}, (_, i) => {
        const a = prismAngle + (i * Math.PI * 2) / 8;
        return {
          angleOffset: Math.cos(a) * 0.19,
          distFactor: 0.91 + Math.sin(a) * 0.11,
          spreadFactor: 0.38,
        };
      });
    case 'prism_16':
      return Array.from({length: 10}, (_, i) => {
        const a = prismAngle + (i * Math.PI * 2) / 10;
        const inner = i % 2 === 1;
        return {
          angleOffset: Math.cos(a) * (inner ? 0.11 : 0.21) + sway * 0.015,
          distFactor: (inner ? 0.96 : 0.89) + Math.sin(a) * 0.09,
          spreadFactor: inner ? 0.3 : 0.34,
        };
      });
    default:
      return [{angleOffset: 0, distFactor: 1, spreadFactor: 1}];
  }
}

/**
 * Draws soft optical prism facet light pools and a diffused halo ring that blend
 * seamlessly into the stage floor (zero hard flat dots or sharp wireframe rings).
 */
export function drawPrismFloorRing(
  ctx: CanvasRenderingContext2D,
  shape: PrismGlyphShape,
  cx: number,
  cy: number,
  ringRadius: number,
  prismAngle: number,
  r: number,
  g: number,
  b: number,
  dim: number,
  squashY = 0.32,
) {
  if (shape === 'off' || ringRadius < 3 || dim <= 0.02) return;

  const cr = Math.min(255, r + 115);
  const cg = Math.min(255, g + 110);
  const cb = Math.min(255, b + 100);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(cx, cy);
  ctx.scale(1, squashY);

  // Soft diffused ambient floor wash beneath the entire prism spread
  const washR = ringRadius * 1.65;
  const washGrad = ctx.createRadialGradient(0, 0, ringRadius * 0.05, 0, 0, washR);
  washGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.32, dim * 0.26)})`);
  washGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${Math.min(0.22, dim * 0.16)})`);
  washGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = washGrad;
  ctx.beginPath();
  ctx.arc(0, 0, washR, 0, Math.PI * 2);
  ctx.fill();

  // Soft glowing band ring (replaces sharp thin vector stroke)
  const bandGrad = ctx.createRadialGradient(
    0,
    0,
    ringRadius * 0.62,
    0,
    0,
    ringRadius * 1.32,
  );
  bandGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
  bandGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${Math.min(0.3, dim * 0.24)})`);
  bandGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius * 1.32, 0, Math.PI * 2);
  ctx.fill();

  // Feathered radial optical light spot for each prism facet
  const drawSoftSpots = (count: number, rad: number, spotR: number, phase: number) => {
    for (let i = 0; i < count; i += 1) {
      const a = phase + (i * Math.PI * 2) / count;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      const bloomR = spotR * 2.55;
      const sg = ctx.createRadialGradient(px, py, 0.5, px, py, bloomR);
      sg.addColorStop(0, `rgba(255, 252, 244, ${Math.min(0.92, dim * 0.85)})`);
      sg.addColorStop(0.2, `rgba(${cr}, ${cg}, ${cb}, ${Math.min(0.75, dim * 0.68)})`);
      sg.addColorStop(0.52, `rgba(${r}, ${g}, ${b}, ${Math.min(0.42, dim * 0.34)})`);
      sg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(px, py, bloomR, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (shape === 'prism_3' || shape === 'prism_3_spin') {
    drawSoftSpots(3, ringRadius, Math.max(2.5, ringRadius * 0.24), prismAngle - Math.PI / 2);
  } else if (shape === 'prism_6') {
    drawSoftSpots(6, ringRadius, Math.max(2.2, ringRadius * 0.19), prismAngle);
    drawSoftSpots(1, 0, Math.max(2, ringRadius * 0.18), 0);
  } else if (shape === 'prism_6_12' || shape === 'prism_6_12_spin') {
    drawSoftSpots(12, ringRadius * 1.06, Math.max(1.5, ringRadius * 0.12), prismAngle);
    drawSoftSpots(6, ringRadius * 0.54, Math.max(1.6, ringRadius * 0.13), prismAngle - Math.PI / 6);
    drawSoftSpots(1, 0, Math.max(1.5, ringRadius * 0.12), 0);
  } else if (shape === 'prism_8' || shape === 'prism_8_spin' || shape === 'prism_rev') {
    drawSoftSpots(8, ringRadius, Math.max(2, ringRadius * 0.16), prismAngle);
    drawSoftSpots(1, 0, Math.max(1.8, ringRadius * 0.15), 0);
  } else if (shape === 'prism_16') {
    drawSoftSpots(10, ringRadius, Math.max(1.7, ringRadius * 0.13), prismAngle);
    drawSoftSpots(6, ringRadius * 0.56, Math.max(1.5, ringRadius * 0.12), -prismAngle * 0.7);
  }

  ctx.restore();
}
