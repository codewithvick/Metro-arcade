import * as THREE from 'three';

export interface ProceduralTextureSet {
  trackBed: THREE.CanvasTexture;
  platformConcrete: THREE.CanvasTexture;
  barrierStripes: THREE.CanvasTexture;
  trainSideBlue: THREE.CanvasTexture;
  trainSideCrimson: THREE.CanvasTexture;
  trainSideAmber: THREE.CanvasTexture;
  buildingFacadeA: THREE.CanvasTexture;
  buildingFacadeB: THREE.CanvasTexture;
  buildingFacadeC: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTrackBedTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 31) % 512;
    const shade = 48 + (i % 38);
    ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 16})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const laneCenters = [100, 256, 412];
  for (let y = 0; y < 512; y += 64) {
    for (const cx of laneCenters) {
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(cx - 56, y + 10, 112, 22);
      ctx.fillStyle = '#7c5844';
      ctx.fillRect(cx - 54, y + 12, 108, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 38, y + 12, 12, 18);
      ctx.fillRect(cx + 26, y + 12, 12, 18);
    }
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.fillRect(175, 0, 6, 512);
  ctx.fillRect(331, 0, 6, 512);

  return configureColorTexture(canvas, maxAnisotropy, 1, 3);
}

function createPlatformConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 131) % 512;
    const v = 64 + (i % 26);
    ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
    ctx.fillRect(x, y, 2, 2);
  }

  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y, 256, 4);
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 20, 512);
  ctx.fillStyle = '#1e293b';
  for (let y = 8; y < 512; y += 24) {
    ctx.fillRect(4, y, 12, 12);
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 4);
}

function createBarrierStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#f97316';
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 64, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 1);
}

function createTrainSideTexture(
  maxAnisotropy: number,
  bodyColor: string,
  stripeColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 128, 512, 128);

  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 118, 512, 18);

  for (let x = 24; x < 480; x += 116) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(x, 42, 76, 62);
    ctx.fillStyle = '#60a5fa';
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(x + 6, 46);
    ctx.lineTo(x + 34, 46);
    ctx.lineTo(x + 14, 100);
    ctx.lineTo(x + 4, 100);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 88, 30, 3, 214);
  }

  ctx.fillStyle = 'rgba(9, 13, 22, 0.4)';
  ctx.fillRect(0, 232, 512, 24);

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createBuildingFacadeTexture(
  maxAnisotropy: number,
  wallColor: string,
  litColor: string,
  trimColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical architectural mullions
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(0, 0, 10, 512);
  ctx.fillRect(123, 0, 10, 512);
  ctx.fillRect(246, 0, 10, 512);

  // Lit office curtain-wall bays & clean metallic trim
  for (let row = 0; row < 16; row++) {
    if (row % 4 === 0) {
      ctx.fillStyle = trimColor;
      ctx.fillRect(0, row * 32, 256, 3);
    }
    for (let col = 0; col < 6; col++) {
      const seed = (row * 17 + col * 31) % 11;
      ctx.fillStyle = seed < 4 ? litColor : seed < 8 ? '#1e293b' : '#090d16';
      ctx.fillRect(18 + col * 38, 10 + row * 32, 22, 18);
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createRadialTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const trackBed = createTrackBedTexture(maxAnisotropy);
  const platformConcrete = createPlatformConcreteTexture(maxAnisotropy);
  const barrierStripes = createBarrierStripeTexture(maxAnisotropy);
  const trainSideBlue = createTrainSideTexture(maxAnisotropy, '#2563eb', '#f8fafc');
  const trainSideCrimson = createTrainSideTexture(maxAnisotropy, '#dc2626', '#fbbf24');
  const trainSideAmber = createTrainSideTexture(maxAnisotropy, '#059669', '#ffffff');
  const buildingFacadeA = createBuildingFacadeTexture(maxAnisotropy, '#1e293b', '#fde68a', '#38bdf8');
  const buildingFacadeB = createBuildingFacadeTexture(maxAnisotropy, '#273549', '#7dd3fc', '#f59e0b');
  const buildingFacadeC = createBuildingFacadeTexture(maxAnisotropy, '#1f2937', '#6ee7b7', '#60a5fa');
  const contactShadow = createRadialTexture('rgba(0,0,0,0.65)', 'rgba(0,0,0,0)');
  const sparkGlow = createRadialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');

  return {
    trackBed,
    platformConcrete,
    barrierStripes,
    trainSideBlue,
    trainSideCrimson,
    trainSideAmber,
    buildingFacadeA,
    buildingFacadeB,
    buildingFacadeC,
    contactShadow,
    sparkGlow,
    dispose: () => {
      trackBed.dispose();
      platformConcrete.dispose();
      barrierStripes.dispose();
      trainSideBlue.dispose();
      trainSideCrimson.dispose();
      trainSideAmber.dispose();
      buildingFacadeA.dispose();
      buildingFacadeB.dispose();
      buildingFacadeC.dispose();
      contactShadow.dispose();
      sparkGlow.dispose();
    },
  };
}
