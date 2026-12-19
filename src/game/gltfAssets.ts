import * as THREE from 'three';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {buildFireNitroPlume, buildTankCar} from './models';
import {createCustomVehicle, isCustomProceduralCar} from './customVehicles';
import type {CarModelId, CarStyle, SkinDefinition} from './types';

export type RunnerModelId = 'robot' | 'soldier' | 'xbot';
export type TrafficModelId = 'sedan' | 'sports-sedan' | 'suv' | 'taxi' | 'police' | 'truck';
export type RunnerActionPose = 'idle' | 'run' | 'jump' | 'roll' | 'board' | 'jetpack';

export interface GltfCarInstance {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  nitroFlames: THREE.Group;
  dispose: () => void;
}

export interface GltfRunnerInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction | null;
  runAction: THREE.AnimationAction | null;
  jumpAction: THREE.AnimationAction | null;
  activeClip: 'idle' | 'run' | 'jump';
  updatePose: (
    pose: RunnerActionPose,
    delta: number,
    elapsed: number,
    rollProgress: number,
    lateralVel: number,
  ) => void;
  dispose: () => void;
}

const RUNNER_MODEL_PATHS: Record<RunnerModelId, string> = {
  robot: '/models/robot_runner.glb',
  soldier: '/models/soldier_runner.glb',
  xbot: '/models/xbot_runner.glb',
};

const CAR_MODEL_PATHS: Record<
  Exclude<CarModelId, 'lambo' | 'tank' | 'formula' | 'buggy' | 'rally' | 'keke' | 'keke-turbo'> | TrafficModelId,
  string
> = {
  ferrari: '/models/ferrari.glb',
  future: '/models/car_future.gltf',
  police: '/models/car_police.gltf',
  'sports-sedan': '/models/car_sports_sedan.gltf',
  suv: '/models/car_suv.gltf',
  race: '/models/car_race.gltf',
  sedan: '/models/car_sedan.gltf',
  taxi: '/models/car_taxi.gltf',
  truck: '/models/car_truck.gltf',
};

const BUNDLED_EXISTING_MODELS = new Set<string>([
  ...Object.values(RUNNER_MODEL_PATHS),
  ...Object.values(CAR_MODEL_PATHS),
]);

const CUSTOM_MODEL_ALIASES: Record<CarModelId | TrafficModelId, string[]> = {
  lambo: ['/models/lambo.glb'],
  formula: ['/models/formula.glb'],
  ferrari: ['/models/supercar.glb', '/models/ferrari.glb'],
  buggy: ['/models/buggy.glb'],
  rally: ['/models/rally.glb'],
  keke: ['/models/keke.glb'],
  'keke-turbo': ['/models/keke-turbo.glb', '/models/keke.glb'],
  tank: ['/models/tank.glb'],
  future: ['/models/car_future.gltf'],
  police: ['/models/car_police.gltf'],
  'sports-sedan': ['/models/car_sports_sedan.gltf'],
  suv: ['/models/car_suv.gltf'],
  race: ['/models/car_race.gltf'],
  sedan: ['/models/car_sedan.gltf'],
  taxi: ['/models/car_taxi.gltf'],
  truck: ['/models/car_truck.gltf'],
};

const modelProbeCache = new Map<string, Promise<boolean>>();

/**
 * Verifies an optional `/models/*.glb` asset is a real GLB/GLTF file
 * (and not Vite's SPA fallback `index.html`) before passing it to `GLTFLoader`.
 */
function hasRealModelAsset(url: string): Promise<boolean> {
  if (BUNDLED_EXISTING_MODELS.has(url)) {
    return Promise.resolve(true);
  }
  const cached = modelProbeCache.get(url);
  if (cached) return cached;

  const probe = (async () => {
    try {
      const res = await fetch(url, {method: 'GET', cache: 'force-cache'});
      if (!res.ok) return false;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 12) return false;
      const bytes = new Uint8Array(buf, 0, 4);
      // Binary GLB magic header "glTF" (0x67 0x6c 0x54 0x46)
      if (url.toLowerCase().endsWith('.glb')) {
        return bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46;
      }
      const firstChar = String.fromCharCode(bytes[0]).trim();
      return firstChar === '{';
    } catch {
      return false;
    }
  })();

  modelProbeCache.set(url, probe);
  return probe;
}

function getCarGltfCandidates(carStyle: CarStyle): string[] {
  const modelId: CarModelId = carStyle.modelId || 'ferrari';
  const raw = [`/models/${carStyle.id}.glb`, ...(CUSTOM_MODEL_ALIASES[modelId] || [])];
  return Array.from(new Set(raw));
}

export interface NormalizeGltfOptions {
  targetWidth?: number;
  targetMaxLength?: number;
  groundY?: number;
}

/**
 * Auto-centers X/Z, auto-scales proportionally to fit realistic automotive bounds,
 * and seats `box.min.y` flush on `groundY` (default `0`) so wheels touch the asphalt.
 */
export function normalizeAndGroundGltf(
  object: THREE.Object3D,
  options: NormalizeGltfOptions = {},
): {scaleFactor: number; size: THREE.Vector3} {
  const targetWidth = options.targetWidth ?? 2.02;
  const targetMaxLength = options.targetMaxLength ?? 4.95;
  const groundY = options.groundY ?? 0;

  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let scaleFactor = 1;
  if (size.x > 0.01 && size.z > 0.01) {
    const widthScale = targetWidth / size.x;
    const lengthScale = targetMaxLength / size.z;
    scaleFactor = Math.min(widthScale, lengthScale);
  } else if (size.x > 0.01) {
    scaleFactor = targetWidth / size.x;
  }

  object.scale.multiplyScalar(scaleFactor);
  object.position.set(
    -center.x * scaleFactor,
    groundY - box.min.y * scaleFactor,
    -center.z * scaleFactor,
  );
  object.updateMatrixWorld(true);

  const groundedSize = size.clone().multiplyScalar(scaleFactor);
  return {scaleFactor, size: groundedSize};
}

let sharedLoader: GLTFLoader | null = null;
const gltfCache = new Map<string, Promise<GLTF>>();

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    draco.preload();

    sharedLoader = new GLTFLoader();
    sharedLoader.setDRACOLoader(draco);
  }
  return sharedLoader;
}

export function loadCachedGLTF(url: string): Promise<GLTF> {
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const promise = new Promise<GLTF>((resolve, reject) => {
    getLoader().load(url, resolve, undefined, (err) => {
      gltfCache.delete(url);
      reject(err);
    });
  });
  gltfCache.set(url, promise);
  return promise;
}

export function getSkinModelId(skinId: string): RunnerModelId {
  if (skinId === 'vikt-automaton' || skinId === 'mel-sovereign') return 'robot';
  if (skinId === 'vex-brawler' || skinId === 'cait-enforcer') return 'soldier';
  return 'xbot';
}

export function preloadOfflineModels(): void {
  const urls = new Set<string>([
    ...Object.values(RUNNER_MODEL_PATHS),
    ...Object.values(CAR_MODEL_PATHS),
  ]);
  urls.forEach((url) => {
    loadCachedGLTF(url).catch(() => {
      // Procedural fallback handles any transient failure gracefully
    });
  });
}

function recenterGltfWheel(wheelMesh: THREE.Mesh, disposables: Array<{dispose: () => void}>): void {
  if (!wheelMesh.geometry) return;
  const clonedGeo = wheelMesh.geometry.clone();
  disposables.push(clonedGeo);
  clonedGeo.computeBoundingBox();
  if (clonedGeo.boundingBox) {
    const center = new THREE.Vector3();
    clonedGeo.boundingBox.getCenter(center);
    clonedGeo.translate(-center.x, -center.y, -center.z);
    wheelMesh.position.add(center);
  }
  wheelMesh.geometry = clonedGeo;
}

function buildVehicleFromGltf(
  gltf: GLTF,
  modelId: CarModelId | TrafficModelId,
  bodyColorHex: string | null,
  accentColorHex: string | null,
  glowColorHex: string | null,
  withNitro: boolean,
): GltfCarInstance {
  const carScene = gltf.scene.clone(true);
  const disposables: Array<{dispose: () => void}> = [];
  const track = <T extends {dispose: () => void}>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isFerrari = modelId === 'ferrari';
  const targetWidth = modelId === 'truck' ? 2.22 : modelId === 'suv' ? 2.12 : 2.02;

  const paintMat = bodyColorHex
    ? track(
        new THREE.MeshPhysicalMaterial({
          color: bodyColorHex,
          metalness: 0.82,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.25,
        }),
      )
    : null;

  const trimAccentMat = accentColorHex
    ? track(
        new THREE.MeshStandardMaterial({
          color: accentColorHex,
          metalness: 0.88,
          roughness: 0.2,
          envMapIntensity: 1.2,
        }),
      )
    : null;

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x070d18,
      metalness: 0.28,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.78,
    }),
  );

  const headLightMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));
  const tailLightMat = track(new THREE.MeshBasicMaterial({color: 0xef4444}));

  const wheels: THREE.Object3D[] = [];

  carScene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const childName = (child.name || '').toLowerCase();
    if (!isFerrari && childName.startsWith('wheel_')) {
      recenterGltfWheel(child, disposables);
      wheels.push(child);
    }

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const cloned = mats.map((m) => {
      if (!m) return m;
      const matName = (m.name || '').toLowerCase();

      if (matName.includes('lightfront')) return headLightMat;
      if (matName.includes('lightback') || matName.includes('taillight')) return tailLightMat;
      if (matName.includes('light')) return headLightMat;

      if (
        (matName.includes('glass') || matName.includes('window')) &&
        !matName.includes('taillight')
      ) {
        return glassMat;
      }

      if (isFerrari) {
        if (paintMat && (matName.includes('body_color') || childName === 'body')) {
          return paintMat;
        }
        if (
          trimAccentMat &&
          (matName.includes('ferrari_yellow') ||
            matName.includes('dodgerblue') ||
            childName.includes('yellow_trim'))
        ) {
          return trimAccentMat;
        }
      } else {
        if (
          paintMat &&
          (matName.startsWith('paintred') ||
            matName.startsWith('paintblue') ||
            matName.startsWith('paintyellow') ||
            matName.startsWith('paintgreen') ||
            (matName.startsWith('paintwhite') && modelId !== 'police'))
        ) {
          return paintMat;
        }
      }

      const next = m.clone();
      if (next instanceof THREE.MeshStandardMaterial) {
        if (modelId === 'lambo' && !m.name.toLowerCase().includes('tire') && !m.name.toLowerCase().includes('rubber')) {
          const phys = new THREE.MeshPhysicalMaterial({
            color: next.color,
            map: next.map,
            normalMap: next.normalMap,
            roughnessMap: next.roughnessMap,
            metalnessMap: next.metalnessMap,
            metalness: Math.max(next.metalness, 0.55),
            roughness: Math.min(next.roughness, 0.2),
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.35,
          });
          next.dispose();
          disposables.push(phys);
          return phys;
        }
        next.roughness = Math.min(next.roughness, 0.42);
        next.metalness = Math.max(next.metalness, 0.28);
        next.envMapIntensity = 1.25;
      }
      disposables.push(next);
      return next;
    });
    child.material = Array.isArray(child.material) ? cloned : cloned[0];
  });

  if (isFerrari) {
    for (const wName of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const w = carScene.getObjectByName(wName);
      if (w) wheels.push(w);
    }
  } else if (
    modelId === 'future' ||
    modelId === 'police' ||
    modelId === 'sports-sedan' ||
    modelId === 'suv' ||
    modelId === 'race' ||
    modelId === 'sedan' ||
    modelId === 'taxi' ||
    modelId === 'truck'
  ) {
    // Kenney / market-assets vehicles face +Z; rotate 180 deg so nose faces -Z
    carScene.rotation.y = Math.PI;
  }

  const maxLength =
    modelId === 'truck' ? 5.9 : modelId === 'tank' ? 5.8 : modelId === 'keke' || modelId === 'keke-turbo' ? 3.8 : 4.95;
  const {size: scaledSize} = normalizeAndGroundGltf(carScene, {
    targetWidth,
    targetMaxLength: maxLength,
    groundY: 0,
  });

  const root = new THREE.Group();
  root.add(carScene);

  const nitroFlames = withNitro
    ? buildFireNitroPlume(
        [
          [-0.42, 0.36, scaledSize.z / 2 + 0.04],
          [0.42, 0.36, scaledSize.z / 2 + 0.04],
        ],
        1.25,
        track,
      )
    : new THREE.Group();

  if (withNitro) {
    const glowHex = glowColorHex || '#38bdf8';
    root.add(nitroFlames);

    const underglow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(scaledSize.x * 0.85, scaledSize.z * 0.85)),
      track(
        new THREE.MeshBasicMaterial({
          color: glowHex,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }),
      ),
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.04;
    root.add(underglow);
  }

  return {
    root,
    wheels,
    nitroFlames,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function buildProceduralCarFallback(carStyle: CarStyle): GltfCarInstance {
  const modelId: CarModelId = carStyle.modelId || 'ferrari';
  if (modelId === 'tank') {
    const disposables: Array<{dispose: () => void}> = [];
    const rig = buildTankCar(carStyle, (item) => {
      disposables.push(item);
      return item;
    });
    return {
      root: rig.root,
      wheels: rig.wheels,
      nitroFlames: rig.nitroFlames,
      dispose: () => {
        disposables.forEach((d) => d.dispose());
      },
    };
  }
  const inst = createCustomVehicle(carStyle);
  const flamesGroup = new THREE.Group();
  inst.nitroFlames.forEach((f) => {
    f.parent?.remove(f);
    flamesGroup.add(f);
  });
  inst.root.add(flamesGroup);
  return {
    root: inst.root,
    wheels: inst.wheels,
    nitroFlames: flamesGroup,
    dispose: inst.dispose,
  };
}

/**
 * Loads a vehicle from `/models/{carId}.glb` (or modelId alias) via `GLTFLoader`,
 * auto-centering & grounding its wheels flush on `y = 0`.
 * Falls back cleanly to the procedural 3D model ONLY if no real `.glb`/`.gltf` exists or fails to load.
 */
export async function createGltfCarInstance(carStyle: CarStyle): Promise<GltfCarInstance> {
  const modelId: CarModelId = carStyle.modelId || 'ferrari';
  const candidates = getCarGltfCandidates(carStyle);

  for (const url of candidates) {
    const exists = await hasRealModelAsset(url);
    if (!exists) continue;
    try {
      const gltf = await loadCachedGLTF(url);
      const isCustomDropIn = !BUNDLED_EXISTING_MODELS.has(url);
      return buildVehicleFromGltf(
        gltf,
        modelId,
        isCustomDropIn ? null : carStyle.bodyColor,
        isCustomDropIn ? null : carStyle.accentColor,
        carStyle.glowColor,
        true,
      );
    } catch {
      // Try next candidate or fall back to procedural model
    }
  }

  if (modelId === 'tank' || isCustomProceduralCar(modelId)) {
    return buildProceduralCarFallback(carStyle);
  }

  const gltf = await loadCachedGLTF(CAR_MODEL_PATHS[modelId]);
  return buildVehicleFromGltf(
    gltf,
    modelId,
    carStyle.bodyColor,
    carStyle.accentColor,
    carStyle.glowColor,
    true,
  );
}

export async function createTrafficVehicleInstance(
  trafficKind: TrafficModelId,
  paintColorHex: string | null,
): Promise<GltfCarInstance> {
  const gltf = await loadCachedGLTF(CAR_MODEL_PATHS[trafficKind]);
  return buildVehicleFromGltf(gltf, trafficKind, paintColorHex, null, null, false);
}

export async function createGltfRunnerInstance(
  skin: SkinDefinition,
): Promise<GltfRunnerInstance> {
  const modelId = getSkinModelId(skin.id);
  const gltf = await loadCachedGLTF(RUNNER_MODEL_PATHS[modelId]);
  const clonedScene = SkeletonUtils.clone(gltf.scene);

  const disposables: Array<{dispose: () => void}> = [];
  const primaryColor = new THREE.Color(skin.primaryColor);
  const secondaryColor = new THREE.Color(skin.secondaryColor);
  const emissiveColor = new THREE.Color(skin.emissiveAccent);
  const accentColor = new THREE.Color(skin.accentColor);

  clonedScene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const nextMats = mats.map((origMat) => {
      if (!origMat) return origMat;
      const mat = origMat.clone();
      disposables.push(mat);

      if (mat instanceof THREE.MeshStandardMaterial) {
        const mName = (mat.name || '').toLowerCase();
        if (modelId === 'robot') {
          if (mName.includes('main')) {
            mat.color.copy(primaryColor);
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            mat.roughness = 0.38;
            mat.metalness = 0.25;
          } else if (mName.includes('grey')) {
            mat.color.copy(secondaryColor);
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            mat.roughness = 0.4;
            mat.metalness = 0.35;
          } else {
            mat.color.setHex(0x111827);
            mat.emissive.copy(emissiveColor);
            mat.emissiveIntensity = 0.45;
            mat.roughness = 0.2;
            mat.metalness = 0.4;
          }
          mat.needsUpdate = true;
        } else if (modelId === 'soldier') {
          // Preserve the original multi-color Soldier GLTF textures and materials
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
          if (!mat.map) {
            mat.roughness = Math.min(mat.roughness, 0.45);
          }
          mat.metalness = Math.min(mat.metalness, 0.35);
          mat.needsUpdate = true;
        } else {
          if (mName.includes('joints')) {
            mat.color.copy(secondaryColor);
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            mat.roughness = 0.35;
            mat.metalness = 0.38;
          } else {
            mat.color.copy(primaryColor);
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            mat.roughness = 0.38;
            mat.metalness = 0.24;
          }
          mat.needsUpdate = true;
        }
      }
      return mat;
    });
    child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
  });

  if (modelId === 'robot' || modelId === 'xbot') {
    clonedScene.rotation.y = Math.PI;
  }

  clonedScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clonedScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const targetHeight = 1.88;
  const scaleFactor = size.y > 0.01 ? targetHeight / size.y : 1;

  // Roll pivot around center-of-mass (~0.62m height) enables crisp 360-deg forward parkour rolls!
  const root = new THREE.Group();
  const rollPivot = new THREE.Group();
  rollPivot.position.y = 0.62;
  root.add(rollPivot);

  const characterHolder = new THREE.Group();
  characterHolder.position.y = -0.62;
  rollPivot.add(characterHolder);

  clonedScene.scale.multiplyScalar(scaleFactor);
  clonedScene.position.set(
    -center.x * scaleFactor,
    -box.min.y * scaleFactor,
    -center.z * scaleFactor,
  );
  characterHolder.add(clonedScene);

  // Locate skeletal bones for crisp post-mixer Jump / Roll / Board articulation
  const findBone = (candidates: string[]): THREE.Object3D | undefined => {
    for (const c of candidates) {
      const found = clonedScene.getObjectByName(c);
      if (found) return found;
    }
    return undefined;
  };

  const spineBone = findBone(['mixamorig:Spine', 'Abdomen']);
  const spine1Bone = findBone(['mixamorig:Spine1', 'Torso']);
  const leftUpLeg = findBone(['mixamorig:LeftUpLeg', 'UpperLeg.L']);
  const leftLeg = findBone(['mixamorig:LeftLeg', 'LowerLeg.L']);
  const rightUpLeg = findBone(['mixamorig:RightUpLeg', 'UpperLeg.R']);
  const rightLeg = findBone(['mixamorig:RightLeg', 'LowerLeg.R']);
  const leftArm = findBone(['mixamorig:LeftArm', 'UpperArm.L']);
  const rightArm = findBone(['mixamorig:RightArm', 'UpperArm.R']);

  const mixer = new THREE.AnimationMixer(clonedScene);
  const clips = gltf.animations;

  const findClip = (names: string[]) => {
    for (const n of names) {
      const exact = THREE.AnimationClip.findByName(clips, n);
      if (exact) return exact;
      const lower = clips.find((c) => c.name.toLowerCase() === n.toLowerCase());
      if (lower) return lower;
    }
    return clips[0] || null;
  };

  const idleClip = findClip(['Idle', 'idle', 'Standing']);
  const runClip = findClip(['Running', 'Run', 'run', 'Walking', 'walk']);
  const jumpClip = findClip(['Jump', 'WalkJump']);

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const runAction = runClip ? mixer.clipAction(runClip) : null;
  const jumpAction = jumpClip ? mixer.clipAction(jumpClip) : null;

  if (jumpAction) {
    jumpAction.setLoop(THREE.LoopOnce, 1);
    jumpAction.clampWhenFinished = true;
  }

  idleAction?.play();

  const instance: GltfRunnerInstance = {
    root,
    mixer,
    idleAction,
    runAction,
    jumpAction,
    activeClip: 'idle',
    updatePose: (pose, delta, elapsed, rollProgress, lateralVel) => {
      const desiredClip: 'idle' | 'run' | 'jump' =
        pose === 'run'
          ? 'run'
          : pose === 'jump' && jumpAction
            ? 'jump'
            : 'idle';

      if (instance.activeClip !== desiredClip) {
        const prevAct =
          instance.activeClip === 'idle'
            ? idleAction
            : instance.activeClip === 'run'
              ? runAction
              : jumpAction || idleAction;
        const nextAct =
          desiredClip === 'idle'
            ? idleAction
            : desiredClip === 'run'
              ? runAction
              : jumpAction || idleAction;

        instance.activeClip = desiredClip;
        if (nextAct && nextAct !== prevAct) {
          nextAct.reset();
          nextAct.setEffectiveTimeScale(desiredClip === 'run' ? 1.32 : 1);
          nextAct.setEffectiveWeight(1);
          nextAct.play();
          if (prevAct) prevAct.crossFadeTo(nextAct, 0.12, true);
        }
      }

      mixer.update(delta);

      // Reset outer roll & stance transforms first
      rollPivot.position.y = 0.62;
      rollPivot.rotation.set(0, 0, 0);
      characterHolder.rotation.set(0, 0, 0);
      characterHolder.scale.set(1, 1, 1);

      const leanZ = THREE.MathUtils.clamp(-lateralVel * 0.036, -0.35, 0.35);

      if (pose === 'roll') {
        // Real forward parkour somersault + tucked ball so character visibly flips under high barriers
        const spinAngle = -rollProgress * Math.PI * 2;
        rollPivot.position.y = 0.44;
        rollPivot.rotation.x = spinAngle;
        rollPivot.rotation.z = leanZ * 0.45;
        characterHolder.scale.set(1.02, 0.78, 1.02);

        if (spineBone) spineBone.rotation.x += 0.68;
        if (spine1Bone) spine1Bone.rotation.x += 0.58;
        if (leftUpLeg) leftUpLeg.rotation.x -= 1.25;
        if (rightUpLeg) rightUpLeg.rotation.x -= 1.25;
        if (leftLeg) leftLeg.rotation.x += 1.72;
        if (rightLeg) rightLeg.rotation.x += 1.72;
        if (leftArm) leftArm.rotation.x -= 0.95;
        if (rightArm) rightArm.rotation.x -= 0.95;
      } else if (pose === 'jump') {
        // Dynamic mid-air athletic hurdle tuck with clearly bent knees
        rollPivot.rotation.z = leanZ;
        characterHolder.rotation.x = -0.14;
        if (!jumpAction) {
          if (spineBone) spineBone.rotation.x += 0.28;
          if (spine1Bone) spine1Bone.rotation.x += 0.16;
          if (leftUpLeg) leftUpLeg.rotation.x -= 1.05;
          if (rightUpLeg) rightUpLeg.rotation.x -= 0.38;
          if (leftLeg) leftLeg.rotation.x += 1.42;
          if (rightLeg) rightLeg.rotation.x += 0.95;
          if (leftArm) {
            leftArm.rotation.x -= 1.15;
            leftArm.rotation.z -= 0.22;
          }
          if (rightArm) {
            rightArm.rotation.x -= 0.72;
            rightArm.rotation.z += 0.22;
          }
        }
      } else if (pose === 'board') {
        // Sideways snowboard/hoverboard carving stance with bent knees & balance arms
        rollPivot.position.y = 0.71 + Math.sin(elapsed * 7.5) * 0.035;
        rollPivot.rotation.z = leanZ;
        characterHolder.rotation.y = 0.92;
        characterHolder.rotation.x = 0.05;

        if (spineBone) spineBone.rotation.x += 0.26;
        if (spine1Bone) spine1Bone.rotation.x += 0.18;
        if (leftUpLeg) leftUpLeg.rotation.x -= 0.48;
        if (rightUpLeg) rightUpLeg.rotation.x -= 0.42;
        if (leftLeg) leftLeg.rotation.x += 0.88;
        if (rightLeg) rightLeg.rotation.x += 0.82;
        if (leftArm) {
          leftArm.rotation.z -= 0.52;
          leftArm.rotation.x -= 0.22;
        }
        if (rightArm) {
          rightArm.rotation.z += 0.52;
          rightArm.rotation.x += 0.18;
        }
      } else if (pose === 'jetpack') {
        rollPivot.rotation.z = leanZ;
        characterHolder.rotation.x = -0.32;
        if (leftUpLeg) leftUpLeg.rotation.x -= 0.22;
        if (rightUpLeg) rightUpLeg.rotation.x -= 0.48;
        if (rightLeg) rightLeg.rotation.x += 0.82;
        if (leftArm) {
          leftArm.rotation.x += 0.36;
          leftArm.rotation.z -= 0.28;
        }
        if (rightArm) {
          rightArm.rotation.x += 0.36;
          rightArm.rotation.z += 0.28;
        }
      } else if (pose === 'run') {
        rollPivot.rotation.z = leanZ;
        characterHolder.rotation.x = -0.09;
      }
    },
    dispose: () => {
      mixer.stopAllAction();
      disposables.forEach((d) => d.dispose());
    },
  };

  return instance;
}
