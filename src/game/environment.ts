import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';

const HDRI_PATH = '/hdri/sky.hdr';

const hdrProbeCache = new Map<string, Promise<boolean>>();

/**
 * Checks whether a static URL points to a real binary Radiance HDR file
 * rather than Vite's SPA fallback `index.html`.
 */
function hasRealHdrFile(url: string): Promise<boolean> {
  const existing = hdrProbeCache.get(url);
  if (existing) return existing;

  const probe = (async () => {
    try {
      const res = await fetch(url, {method: 'GET', cache: 'force-cache'});
      if (!res.ok) return false;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 16) return false;
      const header = new TextDecoder('ascii').decode(buf.slice(0, 11));
      return header.startsWith('#?RADIANCE') || header.startsWith('#?RGBE');
    } catch {
      return false;
    }
  })();

  hdrProbeCache.set(url, probe);
  return probe;
}

export interface ShowcaseEnvironmentHandle {
  /** Updates asynchronously if `/hdri/sky.hdr` is present; always starts with a valid RoomEnvironment immediately. */
  dispose: () => void;
}

/**
 * Configures realistic PBR IBL reflections via `PMREMGenerator`:
 * - Immediately initializes a crisp `RoomEnvironment` so first-frame paint reflections look sharp with zero flash.
 * - Asynchronously upgrades to `/hdri/sky.hdr` via `RGBELoader` when a real HDRI file exists in `/public/hdri/`.
 */
export function attachShowcaseEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isDisposed: () => boolean,
): ShowcaseEnvironmentHandle {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const roomEnv = new RoomEnvironment();
  let currentRt = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = currentRt.texture;
  scene.environmentIntensity = 1.0;

  let active = true;
  let hdriTexture: THREE.DataTexture | null = null;

  hasRealHdrFile(HDRI_PATH).then((exists) => {
    if (!exists || !active || isDisposed()) return;
    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(
      HDRI_PATH,
      (tex) => {
        if (!active || isDisposed()) {
          tex.dispose();
          return;
        }
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const nextRt = pmrem.fromEquirectangular(tex);
        const prevRt = currentRt;
        currentRt = nextRt;
        hdriTexture = tex;
        scene.environment = currentRt.texture;
        scene.environmentIntensity = 1.05;
        prevRt.dispose();
        tex.dispose();
        hdriTexture = null;
      },
      undefined,
      () => {
        // Keep RoomEnvironment fallback cleanly
      },
    );
  });

  return {
    dispose: () => {
      active = false;
      hdriTexture?.dispose();
      roomEnv.dispose();
      currentRt.dispose();
      pmrem.dispose();
      if (scene.environment === currentRt.texture) {
        scene.environment = null;
      }
    },
  };
}

/** Soft elliptical ground contact-shadow texture placed tightly beneath vehicles. */
export function createContactShadowTexture(
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft outer ambient drop + tighter dark underbody core
  const outer = ctx.createRadialGradient(128, 128, 22, 128, 128, 120);
  outer.addColorStop(0.0, 'rgba(6, 10, 18, 0.82)');
  outer.addColorStop(0.42, 'rgba(8, 12, 22, 0.56)');
  outer.addColorStop(0.72, 'rgba(10, 14, 24, 0.22)');
  outer.addColorStop(1.0, 'rgba(10, 14, 24, 0.0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 256, 256);

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a grounded soft contact shadow plane that anchors tires to asphalt even on low-end/software WebGL. */
export function buildContactShadowMesh(
  track: <T extends {dispose: () => void}>(item: T) => T,
  width = 2.95,
  length = 5.45,
  opacity = 0.58,
): THREE.Mesh {
  const tex = createContactShadowTexture(track);
  const geo = track(new THREE.PlaneGeometry(width, length));
  const mat = track(
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.renderOrder = 1;
  return mesh;
}
