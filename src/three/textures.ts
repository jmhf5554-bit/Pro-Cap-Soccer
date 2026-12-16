import * as THREE from 'three';
import { ArenaId, ArenaSpec, BallStyle, JerseyPattern } from '../types/game';

function setSharpTexture(tex: THREE.CanvasTexture, maxAnisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCapTopTexture(
  pattern: JerseyPattern,
  primary: string,
  secondary: string,
  number: number,
  maxAnisotropy = 8,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base fill
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  if (pattern === 'stripes') {
    ctx.fillStyle = secondary;
    const stripeW = size / 7;
    for (let i = -1; i < 8; i += 2) {
      ctx.fillRect(i * stripeW, 0, stripeW, size);
    }
  } else if (pattern === 'sash') {
    ctx.fillStyle = secondary;
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-size, -size * 0.14, size * 2, size * 0.28);
  } else if (pattern === 'split') {
    ctx.fillStyle = secondary;
    ctx.fillRect(cx, 0, cx, size);
  } else if (pattern === 'chevron') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.lineTo(cx, size * 0.65);
    ctx.lineTo(size, size * 0.35);
    ctx.lineTo(size, size * 0.56);
    ctx.lineTo(cx, size * 0.86);
    ctx.lineTo(0, size * 0.56);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'star') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    const spikes = 5;
    const outerR = size * 0.4;
    const innerR = size * 0.17;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'hoops') {
    ctx.fillStyle = secondary;
    const hoopH = size / 6;
    for (let i = 0; i < 6; i += 2) {
      ctx.fillRect(0, i * hoopH, size, hoopH);
    }
  } else if (pattern === 'lightning') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(cx + 36, 0);
    ctx.lineTo(cx - 58, cy + 16);
    ctx.lineTo(cx - 6, cy + 16);
    ctx.lineTo(cx - 42, size);
    ctx.lineTo(cx + 66, cy - 18);
    ctx.lineTo(cx + 12, cy - 18);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'checkered') {
    ctx.fillStyle = secondary;
    const cell = size / 6;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }
      }
    }
  } else if (pattern === 'halves-diag') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Outer medallion inner trim ring
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle fabric sheen radial vignette
  const sheen = ctx.createRadialGradient(cx * 0.8, cy * 0.7, 20, cx, cy, size * 0.5);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.7, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // Shirt number badge in center (with crisp outline for contrast)
  const numStr = String(Math.max(0, Math.min(99, number)));
  ctx.font = '800 205px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 22;
  ctx.strokeStyle = 'rgba(9, 13, 20, 0.86)';
  ctx.strokeText(numStr, cx, cy + 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(numStr, cx, cy + 10);

  return setSharpTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createBallTexture(style: BallStyle, maxAnisotropy = 8): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (style === 'classic-hex') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#111827';
    // Stylized geodesic patches in equirectangular grid
    const cols = 8;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + (r % 2 === 0 ? cw * 0.5 : 0);
        const py = r * ch + ch * 0.5;
        if ((r + c) % 2 === 0) {
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
            const x = px + Math.cos(a) * 18;
            const y = py + Math.sin(a) * 18;
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + cw * 0.5, py + ch * 0.5);
        ctx.stroke();
      }
    }
  } else if (style === 'futsal-pro') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.5) * (w / 6), h * 0.5, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.35);
    ctx.bezierCurveTo(w * 0.33, h * 0.05, w * 0.66, h * 0.95, w, h * 0.35);
    ctx.stroke();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.7);
    ctx.bezierCurveTo(w * 0.33, h * 0.95, w * 0.66, h * 0.1, w, h * 0.7);
    ctx.stroke();
  } else if (style === 'street-graffiti') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);
    const splashes = ['#f97316', '#22d3ee', '#eab308', '#ec4899'];
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = splashes[i % splashes.length];
      const rx = ((i * 73) % w);
      const ry = ((i * 41) % h);
      ctx.beginPath();
      ctx.arc(rx, ry, 10 + (i % 5) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 32, h);
      ctx.stroke();
    }
  } else if (style === 'gold-champions') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#eab308');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        const cx = c * (w / 6) + (r % 2) * 42;
        const cy = r * (h / 3) + 42;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? 18 : 8;
          const a = (k * Math.PI) / 5;
          const x = cx + Math.cos(a) * rad;
          const y = cy + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (style === 'neon-futsal') {
    ctx.fillStyle = '#0c1b33';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    for (let x = 24; x < w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#facc15';
    for (let x = 56; x < w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, h * 0.25, 10, 0, Math.PI * 2);
      ctx.arc(x, h * 0.75, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'magma-pro') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#18181b');
    grad.addColorStop(0.5, '#27272a');
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 7;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.bezierCurveTo(i * 64 + 32, h * 0.35, i * 64 - 24, h * 0.65, i * 64 + 16, h);
      ctx.stroke();
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, h * 0.46, w, h * 0.08);
  } else {
    // cyber-grid
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 4;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, h * 0.42, w - 16, h * 0.16);
  }

  return setSharpTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createPitchTexture(spec: ArenaSpec, maxAnisotropy = 8): THREE.CanvasTexture {
  const w = 2048;
  const h = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const worldW = spec.halfLength * 2;
  const worldH = spec.halfWidth * 2;
  const toX = (wx: number) => ((wx + spec.halfLength) / worldW) * w;
  const toY = (wz: number) => ((wz + spec.halfWidth) / worldH) * h;
  const scaleX = w / worldW;
  const scaleY = h / worldH;

  if (spec.id === 'futsal') {
    // Pro Blue Futsal Court (dark navy outer apron + vibrant royal blue synthetic surface)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const padX = spec.halfLength * 0.96;
    const padZ = spec.halfWidth * 0.94;
    const innerX = toX(-padX);
    const innerY = toY(-padZ);
    const innerW = toX(padX) - innerX;
    const innerH = toY(padZ) - innerY;

    const courtGrad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
    courtGrad.addColorStop(0, '#1d4ed8');
    courtGrad.addColorStop(0.5, '#2563eb');
    courtGrad.addColorStop(1, '#1e40af');
    ctx.fillStyle = courtGrad;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    // Subtle matte court tile bands
    const bands = 12;
    const bw = innerW / bands;
    for (let i = 0; i < bands; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fillRect(innerX + i * bw, innerY, bw, innerH);
      }
    }

    // Center court emblem in deep cobalt & sky cyan ring
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3.2 * scaleX, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 2.35 * scaleX, 0, Math.PI * 2);
    ctx.stroke();
  } else if (spec.id === 'street') {
    // Dark textured asphalt
    ctx.fillStyle = '#202630';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      const gx = (i * 97) % w;
      const gy = (i * 53) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(gx, gy, 4, 4);
    }
    // Street geometric center paint
    ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3.3 * scaleX, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3.5 * scaleX, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Lush mowed grass stripes (training & stadium)
    const stripes = spec.id === 'stadium' ? 18 : 12;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1f7a3d' : '#258c47';
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
    // Subtle grass grain
    for (let i = 0; i < 3500; i++) {
      const gx = (i * 131) % w;
      const gy = (i * 71) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(gx, gy, 3, 6);
    }
  }

  // Crisp court/pitch lines
  const lineColor = spec.id === 'street' ? 'rgba(248, 250, 252, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = lineColor;
  ctx.lineWidth = spec.id === 'futsal' ? 12 : 10;

  const padX = spec.halfLength * 0.96;
  const padZ = spec.halfWidth * 0.94;

  // Outer boundary
  ctx.strokeRect(toX(-padX), toY(-padZ), toX(padX) - toX(-padX), toY(padZ) - toY(-padZ));

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(w / 2, toY(-padZ));
  ctx.lineTo(w / 2, toY(padZ));
  ctx.stroke();

  // Center circle & spot
  const centerR = spec.id === 'stadium' ? 6.0 : 3.2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, centerR * scaleX, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  const boxLen = spec.id === 'stadium' ? 10.5 : 5.8;
  const boxWid = spec.goalWidth * 1.95;

  if (spec.id === 'futsal') {
    // Futsal D-arcs
    ctx.beginPath();
    ctx.arc(toX(-padX), h / 2, boxLen * scaleX, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(padX), h / 2, boxLen * scaleX, Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
  } else {
    // Rectangular penalty areas
    ctx.strokeRect(toX(-padX), toY(-boxWid / 2), boxLen * scaleX, boxWid * scaleY);
    ctx.strokeRect(toX(padX - boxLen), toY(-boxWid / 2), boxLen * scaleX, boxWid * scaleY);

    // Goal area
    const smallLen = boxLen * 0.42;
    const smallWid = spec.goalWidth * 1.25;
    ctx.strokeRect(toX(-padX), toY(-smallWid / 2), smallLen * scaleX, smallWid * scaleY);
    ctx.strokeRect(toX(padX - smallLen), toY(-smallWid / 2), smallLen * scaleX, smallWid * scaleY);
  }

  // Penalty spots
  const penX = spec.id === 'stadium' ? padX - 7.5 : padX - 4.5;
  ctx.beginPath();
  ctx.arc(toX(-penX), h / 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(toX(penX), h / 2, 11, 0, Math.PI * 2);
  ctx.fill();

  // Corner arcs
  const cornerR = 1.1 * scaleX;
  const corners = [
    { x: toX(-padX), y: toY(-padZ), start: 0, end: Math.PI / 2 },
    { x: toX(padX), y: toY(-padZ), start: Math.PI / 2, end: Math.PI },
    { x: toX(padX), y: toY(padZ), start: Math.PI, end: Math.PI * 1.5 },
    { x: toX(-padX), y: toY(padZ), start: Math.PI * 1.5, end: Math.PI * 2 },
  ];
  corners.forEach((c) => {
    ctx.beginPath();
    ctx.arc(c.x, c.y, cornerR, c.start, c.end);
    ctx.stroke();
  });

  // Extra training zone grid markers
  if (spec.id === 'training') {
    ctx.save();
    ctx.setLineDash([18, 16]);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    for (const gx of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(toX(gx), toY(-padZ));
      ctx.lineTo(toX(gx), toY(padZ));
      ctx.stroke();
    }
    ctx.restore();
  }

  return setSharpTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createTeamNameLabel(text: string, teamColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(9, 13, 20, 0.78)';
  ctx.beginPath();
  ctx.roundRect(8, 10, 240, 44, 8);
  ctx.fill();

  ctx.fillStyle = teamColor;
  ctx.fillRect(14, 16, 8, 32);

  ctx.font = '700 26px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text.slice(0, 14), 134, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
