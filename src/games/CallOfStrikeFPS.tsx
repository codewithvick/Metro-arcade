import {
  ArrowLeft,
  Coins,
  Crosshair,
  Heart,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Target,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {WEAPON_DEFINITIONS} from '../game/skins';
import {soundFX} from '../game/sound';
import type {GameSettings, WeaponDefinition, WeaponId} from '../game/types';

interface CallOfStrikeFPSProps {
  bestScore: number;
  coins: number;
  selectedWeaponId: WeaponId;
  weaponUpgrades: Record<WeaponId, number>;
  settings: GameSettings;
  onSelectWeapon: (id: WeaponId) => void;
  onOpenSettings: () => void;
  onFinishRun: (score: number, coinsEarned: number, eliminations: number) => void;
  onExit: () => void;
}

interface ArenaObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

interface EnemyBot {
  id: number;
  group: THREE.Group;
  bodyHitbox: THREE.Mesh;
  headHitbox: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  hitFlash: number;
  dead: boolean;
}

interface TracerBolt {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  fromEnemy: boolean;
  damage: number;
}

function createCompoundSignTexture(line1: string, line2: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 256, 82);
  ctx.fillStyle = '#60a5fa';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(line2, 256, 136);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildWeaponViewModel(
  weaponId: WeaponId,
  track: <T extends {dispose: () => void}>(item: T) => T,
): {
  root: THREE.Group;
  magMesh: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
} {
  const root = new THREE.Group();

  const gunMetalMat = track(
    new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.32, metalness: 0.88}),
  );
  const bodyAccentMat = track(
    new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.25, metalness: 0.55}),
  );
  const blueGlowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
  const opticGlassMat = track(
    new THREE.MeshBasicMaterial({color: 0x60a5fa, transparent: true, opacity: 0.45}),
  );

  const isSmg = weaponId === 'vx9-smg';
  const isRail = weaponId === 'lr50-rail';

  const recLen = isSmg ? 0.34 : isRail ? 0.52 : 0.44;
  const barrelLen = isSmg ? 0.18 : isRail ? 0.56 : 0.36;

  // Receiver & white tactical shroud
  const receiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.095, recLen)), gunMetalMat);
  root.add(receiver);

  const topRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.022, recLen * 0.92)),
    bodyAccentMat,
  );
  topRail.position.set(0, 0.058, -0.02);
  root.add(topRail);

  // Barrel & cobalt accent core
  const barrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(isRail ? 0.018 : 0.014, isRail ? 0.02 : 0.015, barrelLen, 10)),
    gunMetalMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.015, -recLen / 2 - barrelLen / 2 + 0.03);
  root.add(barrel);

  const coilStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.056, 0.014, barrelLen * 0.65)),
    blueGlowMat,
  );
  coilStrip.position.set(0, 0.026, -recLen / 2 - barrelLen * 0.35);
  root.add(coilStrip);

  // Grip
  const grip = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.11, 0.052)), gunMetalMat);
  grip.position.set(0, -0.085, 0.1);
  grip.rotation.x = 0.25;
  root.add(grip);

  // Detachable Magazine (animates smoothly on Reload!)
  const magH = isSmg ? 0.17 : isRail ? 0.1 : 0.14;
  const magMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.038, magH, isSmg ? 0.04 : 0.065)),
    bodyAccentMat,
  );
  magMesh.position.set(0, -0.095, -0.04);
  magMesh.rotation.x = isSmg ? 0 : -0.15;
  root.add(magMesh);

  // Holographic Optic / Scope
  const opticHousing = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.046, 0.048, isRail ? 0.16 : 0.075)),
    gunMetalMat,
  );
  opticHousing.position.set(0, 0.092, 0.02);
  root.add(opticHousing);

  const reticleLens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.034, 0.03)), opticGlassMat);
  reticleLens.position.set(0, 0.094, 0.06);
  root.add(reticleLens);

  const muzzleFlash = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.055, 0)),
    track(new THREE.MeshBasicMaterial({color: 0x93c5fd})),
  );
  muzzleFlash.position.set(0, 0.015, -recLen / 2 - barrelLen - 0.04);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  return {root, magMesh, muzzleFlash};
}

export function CallOfStrikeFPS({
  bestScore,
  coins,
  selectedWeaponId,
  weaponUpgrades,
  settings,
  onSelectWeapon,
  onOpenSettings,
  onFinishRun,
  onExit,
}: CallOfStrikeFPSProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [hitMarker, setHitMarker] = useState<'none' | 'hit' | 'headshot'>('none');
  const [killFeed, setKillFeed] = useState<string>('');
  const [activeWeapon, setActiveWeapon] = useState<WeaponId>(selectedWeaponId);

  const weaponLevel = weaponUpgrades[activeWeapon] || 0;
  const activeWeaponDef: WeaponDefinition =
    WEAPON_DEFINITIONS.find((w) => w.id === activeWeapon) || WEAPON_DEFINITIONS[0];

  const [hud, setHud] = useState({
    hp: 100,
    armor: 50,
    ammo: activeWeaponDef.magSize,
    maxAmmo: activeWeaponDef.magSize,
    reserve: activeWeaponDef.magSize * 4,
    reloading: false,
    reloadPct: 0,
    ads: false,
    wave: 1,
    enemiesLeft: 0,
    elims: 0,
    score: 0,
    runCoins: 0,
  });

  const phaseRef = useRef(phase);
  const settingsRef = useRef(settings);
  const weaponRef = useRef<WeaponId>(activeWeapon);
  const weaponUpgradesRef = useRef(weaponUpgrades);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    weaponRef.current = activeWeapon;
    onSelectWeapon(activeWeapon);
  }, [activeWeapon, onSelectWeapon]);

  useEffect(() => {
    weaponUpgradesRef.current = weaponUpgrades;
  }, [weaponUpgrades]);

  const inputRef = useRef({
    forward: false,
    back: false,
    left: false,
    right: false,
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    ads: false,
    reloadRequested: false,
    switchWeapon: null as WeaponId | null,
    lookDx: 0,
    lookDy: 0,
  });

  const startTriggerRef = useRef<(() => void) | null>(null);
  const touchLookRef = useRef<{id: number; lastX: number; lastY: number} | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060912);
    scene.fog = new THREE.FogExp2(0x060912, 0.018);

    const camera = new THREE.PerspectiveCamera(settingsRef.current.fov || 75, width / height, 0.05, 140);
    const yawPivot = new THREE.Group();
    const pitchPivot = new THREE.Group();
    yawPivot.add(pitchPivot);
    pitchPivot.add(camera);
    scene.add(yawPivot);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.85));
    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.8);
    keyLight.position.set(18, 32, 16);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);
    const blueFill = new THREE.DirectionalLight(0x2563eb, 1.1);
    blueFill.position.set(-20, 12, -18);
    scene.add(blueFill);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 3D Tactical Arena (White / Black / Cobalt Blue Compound)
    const floorMat = track(
      new THREE.MeshStandardMaterial({color: 0x0b101b, roughness: 0.72, metalness: 0.2}),
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(52, 52)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(50, 25, 0x2563eb, 0x172033);
    grid.position.y = 0.02;
    scene.add(grid);

    const wallMat = track(
      new THREE.MeshStandardMaterial({color: 0x111827, roughness: 0.65, metalness: 0.35}),
    );
    const whiteCrateMat = track(
      new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.4, metalness: 0.25}),
    );
    const blueCrateMat = track(
      new THREE.MeshStandardMaterial({color: 0x1d4ed8, roughness: 0.35, metalness: 0.55}),
    );
    const glowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));

    const obstacles: ArenaObstacle[] = [];
    const addBlock = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
    ) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      obstacles.push({
        minX: x - w / 2 - 0.45,
        maxX: x + w / 2 + 0.45,
        minZ: z - d / 2 - 0.45,
        maxZ: z + d / 2 + 0.45,
        topY: y + h,
      });
      return m;
    };

    // Perimeter Fortified Walls
    addBlock(0, 0, -25, 52, 6, 1.5, wallMat);
    addBlock(0, 0, 25, 52, 6, 1.5, wallMat);
    addBlock(-25, 0, 0, 1.5, 6, 52, wallMat);
    addBlock(25, 0, 0, 1.5, 6, 52, wallMat);

    // Tactical Containers & Cover Stands
    addBlock(-10, 0, -9, 5.2, 2.7, 2.4, blueCrateMat);
    addBlock(10, 0, -9, 5.2, 2.7, 2.4, whiteCrateMat);
    addBlock(-11, 0, 9, 4.8, 2.6, 2.4, whiteCrateMat);
    addBlock(11, 0, 9, 4.8, 2.6, 2.4, blueCrateMat);
    addBlock(0, 0, 0, 4.2, 1.55, 4.2, wallMat); // Central bunker stand
    addBlock(-4.8, 0, 0, 1.6, 1.15, 2.6, whiteCrateMat);
    addBlock(4.8, 0, 0, 1.6, 1.15, 2.6, whiteCrateMat);
    addBlock(0, 0, -14.5, 3.6, 1.2, 1.1, blueCrateMat);
    addBlock(0, 0, 14.5, 3.6, 1.2, 1.1, blueCrateMat);

    // 3D Tactical Arena Signs & Supply Stands
    const signTexA = track(createCompoundSignTexture('SECTOR 9 COMPOUND', 'CLEAR HOSTILE UNITS'));
    const signBoard = new THREE.Mesh(
      track(new THREE.PlaneGeometry(7.2, 2.6)),
      track(new THREE.MeshBasicMaterial({map: signTexA})),
    );
    signBoard.position.set(0, 3.8, -24.1);
    scene.add(signBoard);

    const supplyCoords: Array<[number, number]> = [
      [-16, 0],
      [16, 0],
    ];
    for (const [sx, sz] of supplyCoords) {
      const stand = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.9, 1.4)), whiteCrateMat);
      stand.position.set(sx, 0.45, sz);
      scene.add(stand);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.9, 0.05, 8, 24)), glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(sx, 0.1, sz);
      scene.add(ring);
    }

    // Weapon ViewModels mapped per WeaponId
    const viewModelHolders = new Map<
      WeaponId,
      {root: THREE.Group; magMesh: THREE.Mesh; muzzleFlash: THREE.Mesh}
    >();
    const weaponRigRoot = new THREE.Group();
    camera.add(weaponRigRoot);
    for (const wDef of WEAPON_DEFINITIONS) {
      const built = buildWeaponViewModel(wDef.id, track);
      built.root.visible = wDef.id === weaponRef.current;
      weaponRigRoot.add(built.root);
      viewModelHolders.set(wDef.id, built);
    }

    // Arena AI Bots & Tracers
    let enemies: EnemyBot[] = [];
    let tracers: TracerBolt[] = [];
    const targetHitMeshes: THREE.Object3D[] = [];
    let botIdSeq = 1;

    const botArmorMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.45, metalness: 0.65}),
    );
    const botTrimMat = track(
      new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.3, metalness: 0.4}),
    );
    const botVisorMat = track(new THREE.MeshBasicMaterial({color: 0xef4444}));

    const rebuildTargetMeshes = () => {
      targetHitMeshes.length = 0;
      for (const e of enemies) {
        if (!e.dead) {
          targetHitMeshes.push(e.bodyHitbox, e.headHitbox);
        }
      }
    };

    const spawnBot = (waveNum: number) => {
      const spawns: Array<[number, number]> = [
        [-19, -19],
        [19, -19],
        [-19, 19],
        [19, 19],
        [0, -20],
        [-20, 0],
        [20, 0],
      ];
      const [bx, bz] = spawns[Math.floor(Math.random() * spawns.length)];
      const group = new THREE.Group();
      group.position.set(bx, 0, bz);

      const id = botIdSeq++;
      const bodyHitbox = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.68, 0.86, 0.42)),
        botArmorMat,
      );
      bodyHitbox.position.y = 1.08;
      bodyHitbox.castShadow = true;
      bodyHitbox.userData = {botId: id, part: 'body'};
      group.add(bodyHitbox);

      const chestPlate = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.72, 0.34, 0.46)),
        botTrimMat,
      );
      chestPlate.position.y = 1.24;
      group.add(chestPlate);

      const headHitbox = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.38, 0.38, 0.38)),
        botTrimMat,
      );
      headHitbox.position.y = 1.72;
      headHitbox.castShadow = true;
      headHitbox.userData = {botId: id, part: 'head'};
      group.add(headHitbox);

      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.1, 0.06)), botVisorMat);
      visor.position.set(0, 1.74, 0.19);
      group.add(visor);

      const legGeo = track(new THREE.BoxGeometry(0.24, 0.65, 0.26));
      const leftLeg = new THREE.Mesh(legGeo, botArmorMat);
      leftLeg.position.set(-0.18, 0.33, 0);
      group.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, botArmorMat);
      rightLeg.position.set(0.18, 0.33, 0);
      group.add(rightLeg);

      const gun = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.14, 0.6)), botArmorMat);
      gun.position.set(0.36, 1.15, 0.3);
      group.add(gun);

      scene.add(group);
      const maxHp = 75 + waveNum * 18;
      enemies.push({
        id,
        group,
        bodyHitbox,
        headHitbox,
        leftLeg,
        rightLeg,
        hp: maxHp,
        maxHp,
        speed: 3.1 + Math.min(2.2, waveNum * 0.25),
        fireCooldown: 0.9 + Math.random() * 1.4,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1.5,
        hitFlash: 0,
        dead: false,
      });
    };

    const spawnWave = (waveNum: number) => {
      const count = 3 + waveNum * 2;
      for (let i = 0; i < count; i++) {
        spawnBot(waveNum);
      }
      rebuildTargetMeshes();
    };

    // Player runtime state
    let px = 0;
    let py = 0;
    let pz = 17;
    let vy = 0;
    let yaw = 0;
    let pitch = 0;
    let hp = 100;
    let armor = 50;
    let wave = 1;
    let elims = 0;
    let score = 0;
    let runCoins = 0;
    let walkPhase = 0;
    let recoilOffset = 0;
    let muzzleTimer = 0;
    let lastShotMs = 0;
    let triggerReleasedSinceLastShot = true;

    const ammoMap: Record<WeaponId, {mag: number; reserve: number}> = {
      'm4-vanguard': {mag: 30, reserve: 150},
      'vx9-smg': {mag: 36, reserve: 180},
      'lr50-rail': {mag: 8, reserve: 40},
    };
    let reloadTimer = 0;
    let reloadDuration = 1.5;
    let hitMarkerTimer = 0;
    let killFeedTimer = 0;
    let supplyCooldown = 0;
    let hudSyncTimer = 0;

    const getWeaponStats = (wId: WeaponId) => {
      const base = WEAPON_DEFINITIONS.find((w) => w.id === wId) || WEAPON_DEFINITIONS[0];
      const lvl = weaponUpgradesRef.current[wId] || 0;
      return {
        ...base,
        damage: Math.round(base.damage * (1 + lvl * 0.12)),
        reloadSec: Math.max(0.75, base.reloadSec * (1 - lvl * 0.08)),
        magSize: base.magSize + lvl * (wId === 'lr50-rail' ? 1 : 4),
      };
    };

    const clearEntities = () => {
      enemies.forEach((e) => scene.remove(e.group));
      tracers.forEach((t) => scene.remove(t.mesh));
      enemies = [];
      tracers = [];
      targetHitMeshes.length = 0;
    };

    const startMission = () => {
      clearEntities();
      px = 0;
      py = 0;
      pz = 17.5;
      vy = 0;
      yaw = 0;
      pitch = 0;
      hp = 100;
      armor = 50;
      wave = 1;
      elims = 0;
      score = 0;
      runCoins = 0;
      reloadTimer = 0;
      recoilOffset = 0;
      muzzleTimer = 0;

      for (const w of WEAPON_DEFINITIONS) {
        const st = getWeaponStats(w.id);
        ammoMap[w.id] = {mag: st.magSize, reserve: st.magSize * 4};
      }

      spawnWave(1);
      setPhase('playing');
      phaseRef.current = 'playing';
      renderer.domElement.requestPointerLock?.();
    };
    startTriggerRef.current = startMission;

    const raycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);

    const spawnTracer = (
      from: THREE.Vector3,
      dir: THREE.Vector3,
      speed: number,
      fromEnemy: boolean,
      damage: number,
    ) => {
      const bolt = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, 0.06, 0.65)),
        track(new THREE.MeshBasicMaterial({color: fromEnemy ? 0xef4444 : 0x38bdf8})),
      );
      bolt.position.copy(from);
      bolt.lookAt(from.clone().add(dir));
      scene.add(bolt);
      tracers.push({
        mesh: bolt,
        vel: dir.clone().multiplyScalar(speed),
        life: 0.75,
        fromEnemy,
        damage,
      });
    };

    const resolveCollision = (nx: number, nz: number, curY: number): [number, number] => {
      let rx = THREE.MathUtils.clamp(nx, -23.6, 23.6);
      let rz = THREE.MathUtils.clamp(nz, -23.6, 23.6);
      for (const obs of obstacles) {
        if (curY >= obs.topY - 0.1) continue;
        if (rx > obs.minX && rx < obs.maxX && rz > obs.minZ && rz < obs.maxZ) {
          const dxMin = Math.abs(rx - obs.minX);
          const dxMax = Math.abs(obs.maxX - rx);
          const dzMin = Math.abs(rz - obs.minZ);
          const dzMax = Math.abs(obs.maxZ - rz);
          const minD = Math.min(dxMin, dxMax, dzMin, dzMax);
          if (minD === dxMin) rx = obs.minX;
          else if (minD === dxMax) rx = obs.maxX;
          else if (minD === dzMin) rz = obs.minZ;
          else rz = obs.maxZ;
        }
      }
      return [rx, rz];
    };

    // Keyboard & Pointer Events
    let dragLookActive = false;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') k.forward = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') k.back = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') k.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') k.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') k.sprint = true;
      if (e.code === 'KeyC') k.crouch = true;
      if (e.code === 'Space') k.jump = true;
      if (e.code === 'KeyR') k.reloadRequested = true;
      if (e.code === 'KeyV' || e.code === 'KeyQ') k.ads = !k.ads;
      if (e.code === 'KeyF') k.fire = true;
      if (e.code === 'Digit1') k.switchWeapon = 'm4-vanguard';
      if (e.code === 'Digit2') k.switchWeapon = 'vx9-smg';
      if (e.code === 'Digit3') k.switchWeapon = 'lr50-rail';
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') k.forward = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') k.back = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') k.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') k.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') k.sprint = false;
      if (e.code === 'KeyC') k.crouch = false;
      if (e.code === 'Space') k.jump = false;
      if (e.code === 'KeyF') k.fire = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (document.pointerLockElement === renderer.domElement || dragLookActive) {
        inputRef.current.lookDx += e.movementX;
        inputRef.current.lookDy += e.movementY;
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.target !== renderer.domElement) return;
      if (e.button === 0) {
        inputRef.current.fire = true;
        if (document.pointerLockElement !== renderer.domElement) {
          dragLookActive = true;
          renderer.domElement.requestPointerLock?.();
        }
      } else if (e.button === 2) {
        inputRef.current.ads = true;
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      dragLookActive = false;
      if (e.button === 0) {
        inputRef.current.fire = false;
        triggerReleasedSinceLastShot = true;
      } else if (e.button === 2) {
        inputRef.current.ads = false;
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (phaseRef.current === 'menu') {
        weaponRigRoot.visible = false;
        yawPivot.position.set(Math.sin(elapsed * 0.2) * 14, 7.5, Math.cos(elapsed * 0.2) * 18);
        yawPivot.rotation.y = elapsed * 0.2 + Math.PI * 0.15;
        pitchPivot.rotation.x = -0.32;
      } else if (phaseRef.current === 'playing') {
        weaponRigRoot.visible = true;
        const inp = inputRef.current;

        if (inp.switchWeapon && inp.switchWeapon !== weaponRef.current) {
          const nextId = inp.switchWeapon;
          inp.switchWeapon = null;
          reloadTimer = 0;
          setActiveWeapon(nextId);
          weaponRef.current = nextId;
          soundFX.playLaneSwitch();
        }

        // Show only active weapon viewmodel
        viewModelHolders.forEach((vm, wId) => {
          vm.root.visible = wId === weaponRef.current;
        });
        const activeVM = viewModelHolders.get(weaponRef.current)!;
        const wStats = getWeaponStats(weaponRef.current);
        const wAmmo = ammoMap[weaponRef.current];

        // Camera Mouse / Touch Look obeying user sensitivity + invertY
        const sens = 0.0024 * (settingsRef.current.mouseSensitivity || 1);
        const ySign = settingsRef.current.invertY ? 1 : -1;
        yaw -= inp.lookDx * sens;
        pitch = THREE.MathUtils.clamp(pitch + inp.lookDy * sens * ySign, -1.35, 1.35);
        inp.lookDx = 0;
        inp.lookDy = 0;

        yawPivot.rotation.y = yaw;
        pitchPivot.rotation.x = pitch;

        // Movement (WASD relative to yaw)
        const moveZ = (inp.back ? 1 : 0) - (inp.forward ? 1 : 0);
        const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const moving = moveX !== 0 || moveZ !== 0;
        const sprinting = (inp.sprint || settingsRef.current.autoSprint) && moving && !inp.ads && !inp.crouch;
        const moveSpeed = inp.crouch ? 4.2 : sprinting ? 9.8 : inp.ads ? 4.8 : 7.0;

        if (moving) {
          const dirVec = new THREE.Vector3(moveX, 0, moveZ).normalize().applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            yaw,
          );
          const [nx, nz] = resolveCollision(
            px + dirVec.x * moveSpeed * delta,
            pz + dirVec.z * moveSpeed * delta,
            py,
          );
          px = nx;
          pz = nz;
          walkPhase += delta * (sprinting ? 14 : 9.5);
        }

        if (inp.jump && py <= 0.01) {
          vy = 8.4;
        }
        vy -= 22 * delta;
        py = Math.max(0, py + vy * delta);
        if (py === 0) vy = 0;

        const eyeHeight = inp.crouch ? 1.15 : 1.72;
        yawPivot.position.set(px, py + eyeHeight, pz);

        // Supply Crate Ammo Refill check
        if (supplyCooldown > 0) supplyCooldown -= delta;
        for (const [sx, sz] of supplyCoords) {
          if (Math.hypot(px - sx, pz - sz) < 2.3 && supplyCooldown <= 0) {
            supplyCooldown = 6;
            for (const w of WEAPON_DEFINITIONS) {
              const st = getWeaponStats(w.id);
              ammoMap[w.id].reserve = Math.min(st.magSize * 5, ammoMap[w.id].reserve + st.magSize * 2);
            }
            hp = Math.min(100, hp + 20);
            soundFX.playPowerUp();
            setKillFeed('SUPPLY STAND · AMMO & +20 HP');
            killFeedTimer = 1.8;
          }
        }

        // Reload logic & animation
        if (inp.reloadRequested) {
          inp.reloadRequested = false;
          if (reloadTimer <= 0 && wAmmo.mag < wStats.magSize && wAmmo.reserve > 0) {
            reloadDuration = wStats.reloadSec;
            reloadTimer = reloadDuration;
            soundFX.playTone(320, 0.08, 'square');
          }
        }

        if (reloadTimer > 0) {
          reloadTimer = Math.max(0, reloadTimer - delta);
          if (reloadTimer === 0) {
            const needed = wStats.magSize - wAmmo.mag;
            const transfer = Math.min(needed, wAmmo.reserve);
            wAmmo.mag += transfer;
            wAmmo.reserve -= transfer;
            soundFX.playTone(640, 0.09, 'triangle');
          }
        }

        // Weapon Fire + Recoil + Raycast Hitscan
        const now = performance.now();
        const canFireSemi = wStats.automatic || triggerReleasedSinceLastShot;
        if (
          inp.fire &&
          canFireSemi &&
          reloadTimer <= 0 &&
          now - lastShotMs >= wStats.fireRateMs
        ) {
          if (wAmmo.mag > 0) {
            lastShotMs = now;
            triggerReleasedSinceLastShot = false;
            wAmmo.mag -= 1;
            recoilOffset = weaponRef.current === 'lr50-rail' ? 0.075 : 0.036;
            muzzleTimer = 0.05;
            pitch = Math.min(1.35, pitch + (weaponRef.current === 'lr50-rail' ? 0.035 : 0.01));

            soundFX.playTone(
              weaponRef.current === 'lr50-rail' ? 160 : weaponRef.current === 'vx9-smg' ? 420 : 280,
              0.08,
              'sawtooth',
            );

            // Raycast center crosshair with spread
            const spreadScale = inp.ads ? wStats.spread * 0.2 : wStats.spread;
            const aimX = (Math.random() - 0.5) * spreadScale;
            const aimY = (Math.random() - 0.5) * spreadScale;
            centerNdc.set(aimX, aimY);
            raycaster.setFromCamera(centerNdc, camera);

            const shotOrigin = new THREE.Vector3();
            activeVM.muzzleFlash.getWorldPosition(shotOrigin);
            const shotDir = raycaster.ray.direction.clone().normalize();
            spawnTracer(shotOrigin, shotDir, 95, false, wStats.damage);

            const hits = raycaster.intersectObjects(targetHitMeshes, false);
            if (hits.length > 0) {
              const hitObj = hits[0].object;
              const botId = hitObj.userData?.botId as number;
              const isHead = hitObj.userData?.part === 'head';
              const targetBot = enemies.find((b) => b.id === botId && !b.dead);
              if (targetBot) {
                const dmg = Math.round(wStats.damage * (isHead ? 2.0 : 1.0));
                targetBot.hp -= dmg;
                targetBot.hitFlash = 0.14;
                setHitMarker(isHead ? 'headshot' : 'hit');
                hitMarkerTimer = 0.16;
                soundFX.playTone(isHead ? 980 : 660, 0.06, 'triangle');

                if (targetBot.hp <= 0) {
                  targetBot.dead = true;
                  scene.remove(targetBot.group);
                  rebuildTargetMeshes();
                  elims += 1;
                  const pts = isHead ? 150 : 100;
                  score += pts;
                  runCoins += isHead ? 6 : 4;
                  setKillFeed(
                    isHead
                      ? `${wStats.name} ⊕ HEADSHOT +${pts}`
                      : `${wStats.name} → ELIMINATED +${pts}`,
                  );
                  killFeedTimer = 1.8;
                }
              }
            }
          } else if (wAmmo.reserve > 0) {
            reloadDuration = wStats.reloadSec;
            reloadTimer = reloadDuration;
          }
        }

        // FOV + Viewmodel ADS / Reload / Bob Transform
        const baseFov = settingsRef.current.fov || 75;
        const targetFov = inp.ads ? wStats.adsFov : sprinting ? Math.min(98, baseFov + 6) : baseFov;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 14, delta);
        camera.updateProjectionMatrix();

        recoilOffset = THREE.MathUtils.damp(recoilOffset, 0, 16, delta);
        if (muzzleTimer > 0) muzzleTimer -= delta;
        activeVM.muzzleFlash.visible = muzzleTimer > 0;

        const bobX = moving ? Math.cos(walkPhase) * (inp.ads ? 0.002 : 0.009) : 0;
        const bobY = moving ? Math.abs(Math.sin(walkPhase)) * (inp.ads ? 0.002 : 0.011) : 0;

        const targetGunX = inp.ads ? 0 : 0.22;
        const targetGunY = inp.ads ? -0.115 : -0.19;
        const targetGunZ = (inp.ads ? -0.34 : -0.44) + recoilOffset;

        activeVM.root.position.x = THREE.MathUtils.damp(
          activeVM.root.position.x,
          targetGunX + bobX,
          14,
          delta,
        );
        activeVM.root.position.y = THREE.MathUtils.damp(
          activeVM.root.position.y,
          targetGunY - bobY,
          14,
          delta,
        );
        activeVM.root.position.z = THREE.MathUtils.damp(
          activeVM.root.position.z,
          targetGunZ,
          18,
          delta,
        );

        if (reloadTimer > 0) {
          const rProg = 1 - reloadTimer / reloadDuration;
          const tilt = Math.sin(rProg * Math.PI);
          activeVM.root.rotation.set(-0.35 * tilt, 0.22 * tilt, 0.45 * tilt);
          activeVM.magMesh.position.y = -0.095 - Math.sin(rProg * Math.PI) * 0.16;
        } else {
          activeVM.root.rotation.set(
            recoilOffset * 1.4,
            sprinting ? 0.24 : 0,
            sprinting ? -0.18 : 0,
          );
          activeVM.magMesh.position.y = -0.095;
        }

        // Update AI Hostiles
        for (const bot of enemies) {
          if (bot.dead) continue;
          const dx = px - bot.group.position.x;
          const dz = pz - bot.group.position.z;
          const dist = Math.hypot(dx, dz);

          bot.group.lookAt(px, 0, pz);
          bot.strafeTimer -= delta;
          if (bot.strafeTimer <= 0) {
            bot.strafeTimer = 1.4 + Math.random() * 1.5;
            bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
          }

          if (dist > 7.5) {
            const toPlayerX = (dx / Math.max(0.1, dist)) * bot.speed;
            const toPlayerZ = (dz / Math.max(0.1, dist)) * bot.speed;
            const strafeX = (-dz / Math.max(0.1, dist)) * bot.speed * 0.5 * bot.strafeDir;
            const strafeZ = (dx / Math.max(0.1, dist)) * bot.speed * 0.5 * bot.strafeDir;
            const [bx, bz] = resolveCollision(
              bot.group.position.x + (toPlayerX + strafeX) * delta,
              bot.group.position.z + (toPlayerZ + strafeZ) * delta,
              0,
            );
            bot.group.position.set(bx, 0, bz);
            bot.leftLeg.rotation.x = Math.sin(elapsed * 9 + bot.id) * 0.5;
            bot.rightLeg.rotation.x = -Math.sin(elapsed * 9 + bot.id) * 0.5;
          }

          if (bot.hitFlash > 0) {
            bot.hitFlash -= delta;
            bot.group.scale.setScalar(1.06);
          } else {
            bot.group.scale.setScalar(1.0);
          }

          bot.fireCooldown -= delta;
          if (bot.fireCooldown <= 0 && dist < 34) {
            bot.fireCooldown = Math.max(0.85, 2.2 - wave * 0.12) + Math.random() * 0.8;
            const botEye = bot.group.position.clone().add(new THREE.Vector3(0, 1.45, 0));
            const aimTarget = new THREE.Vector3(
              px + (Math.random() - 0.5) * 1.2,
              py + 1.35 + (Math.random() - 0.5) * 0.6,
              pz + (Math.random() - 0.5) * 1.2,
            );
            const boltDir = aimTarget.sub(botEye).normalize();
            spawnTracer(botEye, boltDir, 38, true, 10 + wave * 2);
          }
        }

        // Check Wave Clear -> Spawn next escalating wave
        const aliveCount = enemies.filter((b) => !b.dead).length;
        if (aliveCount === 0) {
          wave += 1;
          hp = Math.min(100, hp + 35);
          armor = Math.min(50, armor + 25);
          runCoins += 15;
          score += 300;
          setKillFeed(`WAVE ${wave} INCOMING · +15 COINS`);
          killFeedTimer = 2.4;
          soundFX.playUnlock();
          spawnWave(wave);
        }

        // Update Projectile Tracers
        for (let i = tracers.length - 1; i >= 0; i--) {
          const t = tracers[i];
          t.life -= delta;
          t.mesh.position.addScaledVector(t.vel, delta);

          if (t.fromEnemy) {
            const pDist = Math.hypot(
              t.mesh.position.x - px,
              t.mesh.position.z - pz,
            );
            if (pDist < 0.7 && Math.abs(t.mesh.position.y - (py + 1.2)) < 0.95) {
              if (armor > 0) {
                const absorb = Math.min(armor, t.damage);
                armor -= absorb;
                hp -= Math.max(0, t.damage - absorb);
              } else {
                hp -= t.damage;
              }
              soundFX.playCrash();
              scene.remove(t.mesh);
              tracers.splice(i, 1);

              if (hp <= 0) {
                hp = 0;
                phaseRef.current = 'gameover';
                setPhase('gameover');
                document.exitPointerLock?.();
                onFinishRun(Math.floor(score), runCoins, elims);
                break;
              }
              continue;
            }
          }

          if (t.life <= 0) {
            scene.remove(t.mesh);
            tracers.splice(i, 1);
          }
        }

        if (hitMarkerTimer > 0) {
          hitMarkerTimer -= delta;
          if (hitMarkerTimer <= 0) setHitMarker('none');
        }
        if (killFeedTimer > 0) {
          killFeedTimer -= delta;
          if (killFeedTimer <= 0) setKillFeed('');
        }

        hudSyncTimer += delta;
        if (hudSyncTimer >= 0.06) {
          hudSyncTimer = 0;
          setHud({
            hp: Math.max(0, Math.round(hp)),
            armor: Math.max(0, Math.round(armor)),
            ammo: wAmmo.mag,
            maxAmmo: wStats.magSize,
            reserve: wAmmo.reserve,
            reloading: reloadTimer > 0,
            reloadPct: reloadTimer > 0 ? Math.round((1 - reloadTimer / reloadDuration) * 100) : 0,
            ads: inp.ads,
            wave,
            enemiesLeft: aliveCount,
            elims,
            score: Math.floor(score),
            runCoins,
          });
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
            else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(tick, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(tick, 80);
        }
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 0);
    else frameId = requestAnimationFrame(tick);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.exitPointerLock?.();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      clearEntities();
      renderer.domElement.remove();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [onFinishRun]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060912] text-white select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Tactical HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-4">
        <button
          type="button"
          onClick={() => {
            document.exitPointerLock?.();
            onExit();
          }}
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-black/85 border border-white/15 px-2.5 py-2 sm:px-3 text-xs font-semibold text-white hover:border-blue-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-blue-400" />
          <span className="hidden sm:inline">Arcade Hub</span>
          <span className="sm:hidden">Hub</span>
        </button>

        {phase === 'playing' && (
          <div className="flex items-center gap-2.5 sm:gap-4 rounded-lg bg-black/85 border border-blue-500/30 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold tabular-nums">
            <span className="text-blue-400">WAVE {hud.wave}</span>
            <span className="text-white/20">|</span>
            <span className="text-white">{hud.enemiesLeft} Hostiles</span>
            <span className="text-white/20 hidden sm:inline">|</span>
            <span className="text-blue-300 hidden sm:inline">{hud.score.toLocaleString()} PTS</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg bg-black/85 border border-white/15 px-2.5 py-2 text-xs font-bold text-blue-300 tabular-nums">
            <Coins className="w-3.5 h-3.5 text-white" />
            <span>{coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              document.exitPointerLock?.();
              onOpenSettings();
            }}
            aria-label="Open Controls & Sensitivity Settings"
            className="flex items-center gap-1 rounded-lg bg-black/85 border border-white/15 px-2.5 py-2 text-xs font-semibold text-white hover:border-blue-400 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">Sens & Controls</span>
          </button>
        </div>
      </div>

      {/* Live Playing Reticle & Tactical Overlays */}
      {phase === 'playing' && (
        <>
          {/* Center Dynamic Reticle + Hitmarker */}
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div className={`relative flex items-center justify-center transition-all ${hud.ads ? 'scale-75 opacity-95' : 'scale-100 opacity-80'}`}>
              <div className="w-1 h-1 rounded-full bg-white" />
              <div className="absolute -top-3 w-0.5 h-2 bg-blue-400" />
              <div className="absolute -bottom-3 w-0.5 h-2 bg-blue-400" />
              <div className="absolute -left-3 h-0.5 w-2 bg-blue-400" />
              <div className="absolute -right-3 h-0.5 w-2 bg-blue-400" />
              {hitMarker !== 'none' && (
                <div
                  className={`absolute w-6 h-6 rotate-45 border-2 ${
                    hitMarker === 'headshot' ? 'border-blue-400 scale-125' : 'border-white'
                  }`}
                />
              )}
            </div>
          </div>

          {hud.reloading && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 translate-y-8 z-20 rounded-md bg-black/90 border border-blue-400/60 px-3 py-1.5 text-xs font-bold text-blue-300 tabular-nums">
              RELOADING {hud.reloadPct}%
            </div>
          )}

          {killFeed && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 rounded-md bg-black/85 border border-blue-500/40 px-3 py-1 font-display text-xs sm:text-sm font-bold text-white whitespace-nowrap">
              {killFeed}
            </div>
          )}

          {!pointerLocked && settings.showControlsHints && (
            <div className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-10 hidden md:block rounded-md bg-black/80 border border-white/15 px-3 py-1 text-[11px] text-slate-300">
              Click arena to lock mouse aim · WASD Move · R Reload · Right-Click / V ADS · 1-3 Weapons
            </div>
          )}

          {/* Touch Aim Drag Area (Right Side) */}
          <div
            className="sm:hidden fixed inset-y-20 right-0 w-1/2 z-10"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) touchLookRef.current = {id: t.identifier, lastX: t.clientX, lastY: t.clientY};
            }}
            onTouchMove={(e) => {
              const tracked = touchLookRef.current;
              if (!tracked) return;
              const t = Array.from(e.touches).find((item) => item.identifier === tracked.id);
              if (!t) return;
              const mult = 1.6 * (settings.touchSensitivity || 1);
              inputRef.current.lookDx += (t.clientX - tracked.lastX) * mult;
              inputRef.current.lookDy += (t.clientY - tracked.lastY) * mult;
              tracked.lastX = t.clientX;
              tracked.lastY = t.clientY;
            }}
            onTouchEnd={() => {
              touchLookRef.current = null;
            }}
          />

          {/* Bottom-Left Vital Stats + Mobile Move Controls */}
          <div className="fixed bottom-4 left-3 sm:left-5 z-20 flex flex-col gap-2">
            {/* Compact Mobile D-Pad */}
            <div className="sm:hidden grid grid-cols-3 gap-1 w-32">
              <div />
              <button
                type="button"
                onPointerDown={() => (inputRef.current.forward = true)}
                onPointerUp={() => (inputRef.current.forward = false)}
                onPointerLeave={() => (inputRef.current.forward = false)}
                className="h-9 rounded bg-black/85 border border-white/20 text-xs font-bold"
              >
                W
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => (inputRef.current.left = true)}
                onPointerUp={() => (inputRef.current.left = false)}
                onPointerLeave={() => (inputRef.current.left = false)}
                className="h-9 rounded bg-black/85 border border-white/20 text-xs font-bold"
              >
                A
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.back = true)}
                onPointerUp={() => (inputRef.current.back = false)}
                onPointerLeave={() => (inputRef.current.back = false)}
                className="h-9 rounded bg-black/85 border border-white/20 text-xs font-bold"
              >
                S
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.right = true)}
                onPointerUp={() => (inputRef.current.right = false)}
                onPointerLeave={() => (inputRef.current.right = false)}
                className="h-9 rounded bg-black/85 border border-white/20 text-xs font-bold"
              >
                D
              </button>
            </div>

            <div className="w-44 sm:w-52 rounded-lg bg-black/85 border border-white/15 p-2.5 sm:p-3">
              <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="flex items-center gap-1.5 text-white">
                  <Heart className="w-3.5 h-3.5 text-blue-400" />
                  HP {hud.hp}
                </span>
                <span className="flex items-center gap-1 text-blue-300">
                  <Shield className="w-3.5 h-3.5" />
                  {hud.armor}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-white/10 rounded-xs overflow-hidden">
                <div className="h-full bg-blue-500" style={{width: `${hud.hp}%`}} />
              </div>
            </div>
          </div>

          {/* Bottom-Right Weapon Selector, Ammo Counter & Touch Action Triggers */}
          <div className="fixed bottom-4 right-3 sm:right-5 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 sm:hidden">
              <button
                type="button"
                onClick={() => (inputRef.current.ads = !inputRef.current.ads)}
                className={`px-3 py-2 rounded-lg border text-xs font-bold ${
                  hud.ads
                    ? 'bg-blue-600 border-blue-300 text-white'
                    : 'bg-black/85 border-white/20 text-white'
                }`}
              >
                ADS
              </button>
              <button
                type="button"
                onClick={() => (inputRef.current.reloadRequested = true)}
                className="px-3 py-2 rounded-lg bg-black/85 border border-white/20 text-xs font-bold text-white"
              >
                RELOAD
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.fire = true)}
                onPointerUp={() => (inputRef.current.fire = false)}
                onPointerLeave={() => (inputRef.current.fire = false)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-xs font-bold text-white"
              >
                FIRE
              </button>
            </div>

            <div className="flex items-center gap-1">
              {WEAPON_DEFINITIONS.map((w, idx) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    inputRef.current.switchWeapon = w.id;
                  }}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                    activeWeapon === w.id
                      ? 'bg-blue-600 border-blue-300 text-white'
                      : 'bg-black/85 border-white/15 text-slate-300'
                  }`}
                >
                  [{idx + 1}] {w.name.split('-')[0]}
                </button>
              ))}
            </div>

            <div className="rounded-lg bg-black/85 border border-white/15 px-3.5 py-2.5 text-right tabular-nums">
              <div className="text-[11px] font-semibold text-blue-400">
                {activeWeaponDef.name} (MK {weaponLevel + 1})
              </div>
              <div className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                {hud.ammo} <span className="text-xs text-slate-400">/ {hud.reserve}</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Loadout & Deployment Briefing Menu */}
      {phase === 'menu' && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-3xl rounded-xl bg-[#070a12]/95 border border-white/15 p-4 sm:p-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <div className="text-[11px] font-semibold text-blue-400">
                ACT IV · OFFLINE TACTICAL 3D FPS
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                Strike Protocol: Blackout
              </h2>
              <p className="text-xs text-slate-300">
                WASD Move · Mouse Aim · Left Click Fire · Right Click ADS · R Reload · Best{' '}
                {bestScore.toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => startTriggerRef.current?.()}
              className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2.5 font-display text-sm font-bold text-white cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              Deploy to Sector
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {WEAPON_DEFINITIONS.map((w) => {
              const active = activeWeapon === w.id;
              const lvl = weaponUpgrades[w.id] || 0;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setActiveWeapon(w.id)}
                  className={`rounded-lg p-3 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-950/60 border-blue-400'
                      : 'bg-black/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-blue-400">{w.role}</span>
                    <span className="text-white/70">MK {lvl + 1}</span>
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-white">{w.name}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{w.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#070a12] border border-white/15 p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold">
              <Target className="w-4 h-4" />
              OPERATION ENDED
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">Squad Extraction</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-4">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Eliminations</div>
                <div className="font-display text-xl font-bold text-blue-400 tabular-nums">
                  {hud.elims}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coins</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => startTriggerRef.current?.()}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 py-2.5 font-display text-sm font-bold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Redeploy
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                Loadout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
