import {
  ArrowLeft,
  Coins,
  Crosshair,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Target,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {CountdownOverlay, PauseModal, useGameCountdown} from '../components/GameOverlayControls';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGltfRunnerInstance, type GltfRunnerInstance} from '../game/gltfAssets';
import {createSkyDome} from '../game/scenery';
import {CHARACTER_SKINS, WEAPON_DEFINITIONS} from '../game/skins';
import {soundFX} from '../game/sound';
import type {GameSettings, WeaponDefinition, WeaponId} from '../game/types';
import {buildWeaponViewModel} from '../game/weapons3d';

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
  x: number;
  z: number;
  w: number;
  d: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  kind: 'container' | 'bunker' | 'crate';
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

interface RadarBlip {
  rx: number;
  ry: number;
}

function createCompoundSignTexture(line1: string, line2: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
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

function createCompoundFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Sunlit concrete base
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle concrete grain & expansion joints
  for (let i = 0; i < 6500; i++) {
    const x = (i * 137) % 1024;
    const y = (i * 293) % 1024;
    const v = 188 + (i % 24);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  for (let g = 0; g <= 1024; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(1024, g);
    ctx.stroke();
  }

  // Painted Asphalt Helipad Landing Zone in center
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(512, 512, 165, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(512, 512, 146, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 16]);
  ctx.beginPath();
  ctx.arc(512, 512, 124, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp White "H" mark
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(466, 456, 22, 112);
  ctx.fillRect(536, 456, 22, 112);
  ctx.fillRect(466, 502, 92, 22);

  // Perimeter safety stripe band
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 14;
  ctx.strokeRect(36, 36, 952, 952);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createContainerTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, 0, 6, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 6, 0, 3, 128);
  }
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 92, 256, 16);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getWeaponBars(w: WeaponDefinition, lvl: number) {
  const dmgBoost = 1 + lvl * 0.08;
  const baseDmg = w.id === 'lr50-rail' ? 92 : w.id === 'm4-vanguard' ? 58 : 42;
  const fireRate = w.id === 'vx9-smg' ? 90 : w.id === 'm4-vanguard' ? 74 : 28;
  const accuracy = w.id === 'lr50-rail' ? 94 : w.id === 'm4-vanguard' ? 78 : 66;
  const mobility = w.id === 'vx9-smg' ? 92 : w.id === 'm4-vanguard' ? 72 : 52;
  return {
    damage: Math.min(100, Math.round(baseDmg * dmgBoost)),
    fireRate,
    accuracy,
    mobility,
  };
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
  const [phase, setPhase] = useState<'menu' | 'countdown' | 'playing' | 'paused' | 'gameover'>('menu');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [hitMarker, setHitMarker] = useState<'none' | 'hit' | 'headshot'>('none');
  const [killFeed, setKillFeed] = useState<string>('');
  const [activeWeapon, setActiveWeapon] = useState<WeaponId>(selectedWeaponId);
  const {countdownStep, startCountdown, cancelCountdown} = useGameCountdown();

  const weaponLevel = weaponUpgrades[activeWeapon] || 0;
  const activeWeaponDef: WeaponDefinition =
    WEAPON_DEFINITIONS.find((w) => w.id === activeWeapon) || WEAPON_DEFINITIONS[0];

  const [hud, setHud] = useState<{
    hp: number;
    armor: number;
    ammo: number;
    maxAmmo: number;
    reserve: number;
    reloading: boolean;
    reloadPct: number;
    ads: boolean;
    wave: number;
    enemiesLeft: number;
    elims: number;
    score: number;
    runCoins: number;
    damageFlash: boolean;
    radarEnemies: RadarBlip[];
    radarObstacles: Array<{rx: number; ry: number; w: number; h: number}>;
  }>({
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
    damageFlash: false,
    radarEnemies: [],
    radarObstacles: [],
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
  const goMatchRef = useRef<(() => void) | null>(null);
  const touchLookRef = useRef<{id: number; lastX: number; lastY: number} | null>(null);

  const resetInputs = useCallback(() => {
    const k = inputRef.current;
    k.forward = false;
    k.back = false;
    k.left = false;
    k.right = false;
    k.sprint = false;
    k.crouch = false;
    k.jump = false;
    k.fire = false;
    k.ads = false;
    k.reloadRequested = false;
    k.lookDx = 0;
    k.lookDy = 0;
  }, []);

  const handleStartWithCountdown = useCallback(() => {
    startCountdown(
      () => {
        goMatchRef.current?.();
      },
      {
        onStart: () => {
          startTriggerRef.current?.();
        },
      },
    );
  }, [startCountdown]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    resetInputs();
    document.exitPointerLock?.();
    phaseRef.current = 'paused';
    setPhase('paused');
  }, [resetInputs]);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  const handleReturnMenu = useCallback(() => {
    cancelCountdown();
    resetInputs();
    document.exitPointerLock?.();
    phaseRef.current = 'menu';
    setPhase('menu');
  }, [cancelCountdown, resetInputs]);

  const handleExit = useCallback(() => {
    cancelCountdown();
    resetInputs();
    document.exitPointerLock?.();
    onExit();
  }, [cancelCountdown, resetInputs, onExit]);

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
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.0042);

    // Bright Crisp Daylight Sky Dome
    const skyDome = createSkyDome('#1d4ed8', '#60a5fa', '#e0f2fe', track, 190);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(
      settingsRef.current.fov || 75,
      width / height,
      0.05,
      260,
    );
    const yawPivot = new THREE.Group();
    const pitchPivot = new THREE.Group();
    yawPivot.add(pitchPivot);
    pitchPivot.add(camera);
    scene.add(yawPivot);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 1.15));
    const sunKey = new THREE.DirectionalLight(0xfffbeb, 2.25);
    sunKey.position.set(26, 42, 22);
    sunKey.castShadow = !isSoftwareGl;
    scene.add(sunKey);
    const blueRim = new THREE.DirectionalLight(0x60a5fa, 0.85);
    blueRim.position.set(-22, 16, -24);
    scene.add(blueRim);

    // Sunlit Helipad & Compound Concrete Slab
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const compoundFloorTex = track(createCompoundFloorTexture(maxAniso));
    const floorMat = track(
      new THREE.MeshStandardMaterial({map: compoundFloorTex, roughness: 0.65, metalness: 0.08}),
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(54, 54)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Surrounding sunlit desert plateau & distant rocky hills outside perimeter walls
    const outerDesert = new THREE.Mesh(
      track(new THREE.PlaneGeometry(280, 280)),
      track(new THREE.MeshStandardMaterial({color: 0xd6b88d, roughness: 0.92})),
    );
    outerDesert.rotation.x = -Math.PI / 2;
    outerDesert.position.y = -0.08;
    scene.add(outerDesert);

    const hillMat = track(new THREE.MeshStandardMaterial({color: 0x9a7b56, roughness: 0.88}));
    for (const [hx, hz, rad, ht] of [
      [-65, -72, 26, 18],
      [-15, -88, 32, 22],
      [48, -76, 28, 19],
      [-74, 34, 24, 16],
      [68, 42, 25, 17],
    ] as Array<[number, number, number, number]>) {
      const hill = new THREE.Mesh(track(new THREE.ConeGeometry(rad, ht, 7)), hillMat);
      hill.position.set(hx, ht * 0.45, hz);
      scene.add(hill);
    }

    const wallMat = track(
      new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.55, metalness: 0.25}),
    );
    const whiteWallMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.4, metalness: 0.2}),
    );
    const blueContainerMat = track(
      new THREE.MeshStandardMaterial({
        map: track(createContainerTexture('#1d4ed8', '#ffffff')),
        roughness: 0.42,
        metalness: 0.45,
      }),
    );
    const crimsonContainerMat = track(
      new THREE.MeshStandardMaterial({
        map: track(createContainerTexture('#b91c1c', '#fbbf24')),
        roughness: 0.44,
        metalness: 0.4,
      }),
    );
    const emeraldContainerMat = track(
      new THREE.MeshStandardMaterial({
        map: track(createContainerTexture('#047857', '#f8fafc')),
        roughness: 0.44,
        metalness: 0.38,
      }),
    );
    const whiteContainerMat = track(
      new THREE.MeshStandardMaterial({
        map: track(createContainerTexture('#e2e8f0', '#2563eb')),
        roughness: 0.42,
        metalness: 0.35,
      }),
    );
    const sandbagMat = track(
      new THREE.MeshStandardMaterial({color: 0xc2a878, roughness: 0.85, metalness: 0.05}),
    );
    const crateMat = track(
      new THREE.MeshStandardMaterial({color: 0xb45309, roughness: 0.55, metalness: 0.25}),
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
      kind?: 'container' | 'bunker' | 'crate',
    ) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      if (kind) {
        obstacles.push({
          x,
          z,
          w,
          d,
          minX: x - w / 2 - 0.45,
          maxX: x + w / 2 + 0.45,
          minZ: z - d / 2 - 0.45,
          maxZ: z + d / 2 + 0.45,
          topY: y + h,
          kind,
        });
      }
      return m;
    };

    // Perimeter Fortified Concrete Barriers (low enough to reveal blue sky & mountains!)
    addBlock(0, 0, -25.8, 53, 3.6, 1.4, wallMat);
    addBlock(0, 0, 25.8, 53, 3.6, 1.4, wallMat);
    addBlock(-25.8, 0, 0, 1.4, 3.6, 53, wallMat);
    addBlock(25.8, 0, 0, 1.4, 3.6, 53, wallMat);

    // Cobalt Perimeter Stripes on Compound Walls
    const stripZ = new THREE.Mesh(track(new THREE.BoxGeometry(51, 0.28, 1.5)), blueContainerMat);
    stripZ.position.set(0, 3.2, -25.8);
    scene.add(stripZ);

    // Multi-color Shipping Containers, Sandbag Bunkers, and Tactical Cover Stands
    addBlock(-11.5, 0, -10.5, 6.0, 2.75, 2.5, blueContainerMat, 'container');
    addBlock(11.5, 0, -10.5, 6.0, 2.75, 2.5, crimsonContainerMat, 'container');
    addBlock(-12, 0, 10, 5.4, 2.7, 2.5, emeraldContainerMat, 'container');
    addBlock(12, 0, 10, 5.4, 2.7, 2.5, whiteContainerMat, 'container');

    // Center Helipad Low Sandbag Cover & Composite Crates
    addBlock(-5.5, 0, 0, 1.5, 1.15, 3.4, sandbagMat, 'bunker');
    addBlock(5.5, 0, 0, 1.5, 1.15, 3.4, sandbagMat, 'bunker');
    addBlock(0, 0, -15.5, 4.2, 1.3, 1.3, crateMat, 'crate');
    addBlock(0, 0, 13.5, 4.0, 1.25, 1.25, sandbagMat, 'bunker');

    // Watchtower & Radar Mast in compound corners
    const towerX = 20;
    const towerZ = -20;
    for (const dx of [-1.4, 1.4]) {
      for (const dz of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 7.5, 0.28)), wallMat);
        leg.position.set(towerX + dx, 3.75, towerZ + dz);
        scene.add(leg);
      }
    }
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.35, 3.8)), whiteWallMat);
    deck.position.set(towerX, 7.6, towerZ);
    scene.add(deck);
    const towerRoof = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.25, 4.2)), blueContainerMat);
    towerRoof.position.set(towerX, 10.4, towerZ);
    scene.add(towerRoof);

    // Radar Communications Dish on Opposite Corner
    const radarMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.26, 9.2, 8)), wallMat);
    radarMast.position.set(-20, 4.6, -20);
    scene.add(radarMast);
    const radarDish = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.4, 0.25, 0.65, 14)),
      whiteWallMat,
    );
    radarDish.position.set(-20, 9.4, -20);
    radarDish.rotation.x = Math.PI / 3;
    scene.add(radarDish);

    // Compound Tactical Signage
    const signTexA = track(createCompoundSignTexture('OUTPOST BASE 9', 'ELIMINATE HOSTILE SQUAD'));
    const signBoard = new THREE.Mesh(
      track(new THREE.PlaneGeometry(7.6, 2.7)),
      track(new THREE.MeshBasicMaterial({map: signTexA})),
    );
    signBoard.position.set(0, 4.6, -25.0);
    scene.add(signBoard);

    const supplyCoords: Array<[number, number]> = [
      [-17.5, 0],
      [17.5, 0],
    ];
    for (const [sx, sz] of supplyCoords) {
      const stand = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.95, 1.45)), whiteWallMat);
      stand.position.set(sx, 0.48, sz);
      scene.add(stand);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.06, 8, 24)), glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(sx, 0.08, sz);
      scene.add(ring);
    }

    // Weapon ViewModels mapped per WeaponId
    const viewModelHolders = new Map<
      WeaponId,
      {
        root: THREE.Group;
        magMesh: THREE.Mesh;
        boltHandle: THREE.Mesh;
        muzzleFlash: THREE.Mesh;
        opticAnchorY: number;
      }
    >();
    const weaponRigRoot = new THREE.Group();
    camera.add(weaponRigRoot);
    for (const wDef of WEAPON_DEFINITIONS) {
      const built = buildWeaponViewModel(wDef.id, track);
      built.root.visible = wDef.id === weaponRef.current;
      weaponRigRoot.add(built.root);
      viewModelHolders.set(wDef.id, built);
    }

    // Live 3D Standing Lobby Soldier in menu phase (COD Mobile Operator Lobby look!)
    const lobbySoldierGroup = new THREE.Group();
    lobbySoldierGroup.position.set(0, 0, 0.5);
    scene.add(lobbySoldierGroup);
    let lobbyRunner: GltfRunnerInstance | null = null;
    const soldierSkin =
      CHARACTER_SKINS.find((s) => s.id === 'vex-brawler') || CHARACTER_SKINS[1];
    createGltfRunnerInstance(soldierSkin)
      .then((inst) => {
        if (disposed) {
          inst.dispose();
          return;
        }
        lobbyRunner = inst;
        lobbySoldierGroup.add(inst.root);
      })
      .catch(() => {});

    // Arena AI Bots & Tracers
    let enemies: EnemyBot[] = [];
    let tracers: TracerBolt[] = [];
    const targetHitMeshes: THREE.Object3D[] = [];
    let botIdSeq = 1;

    const botArmorMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.42, metalness: 0.6}),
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
        [-20, -20],
        [20, -20],
        [-20, 20],
        [20, 20],
        [0, -21],
        [-21, 0],
        [21, 0],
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
    let pz = 18;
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
    let damageFlashTimer = 0;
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
      pz = 18.5;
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
      damageFlashTimer = 0;

      for (const w of WEAPON_DEFINITIONS) {
        const st = getWeaponStats(w.id);
        ammoMap[w.id] = {mag: st.magSize, reserve: st.magSize * 4};
      }

      spawnWave(1);
      yawPivot.position.set(px, 1.72, pz);
      yawPivot.rotation.y = 0;
      pitchPivot.rotation.x = 0;
      lobbySoldierGroup.visible = false;
      weaponRigRoot.visible = true;
      resetInputs();
      setPhase('countdown');
      phaseRef.current = 'countdown';
    };
    const goMatch = () => {
      setPhase('playing');
      phaseRef.current = 'playing';
      renderer.domElement.requestPointerLock?.();
    };
    startTriggerRef.current = startMission;
    goMatchRef.current = goMatch;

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
      let rx = THREE.MathUtils.clamp(nx, -24.0, 24.0);
      let rz = THREE.MathUtils.clamp(nz, -24.0, 24.0);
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
      if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
        if (phaseRef.current === 'playing') {
          resetInputs();
          document.exitPointerLock?.();
          phaseRef.current = 'paused';
          setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          phaseRef.current = 'playing';
          setPhase('playing');
        }
        return;
      }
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
        lobbySoldierGroup.visible = true;
        if (lobbyRunner) {
          lobbyRunner.updatePose('idle', delta, elapsed, 0, 0);
        }
        const orbitAngle = elapsed * 0.28;
        yawPivot.position.set(Math.sin(orbitAngle) * 3.8, 1.85, 0.5 + Math.cos(orbitAngle) * 3.8);
        yawPivot.rotation.y = orbitAngle;
        pitchPivot.rotation.x = -0.14;
        camera.fov = 52;
        camera.updateProjectionMatrix();
      } else if (phaseRef.current === 'countdown') {
        lobbySoldierGroup.visible = false;
        weaponRigRoot.visible = true;
        viewModelHolders.forEach((vm, wId) => {
          vm.root.visible = wId === weaponRef.current;
        });
        yawPivot.position.set(px, 1.72, pz);
        yawPivot.rotation.y = yaw;
        pitchPivot.rotation.x = pitch;
      } else if (phaseRef.current === 'playing') {
        lobbySoldierGroup.visible = false;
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
        const sprinting =
          (inp.sprint || settingsRef.current.autoSprint) && moving && !inp.ads && !inp.crouch;
        const moveSpeed = inp.crouch ? 4.2 : sprinting ? 9.8 : inp.ads ? 4.8 : 7.0;

        if (moving) {
          const dirVec = new THREE.Vector3(moveX, 0, moveZ)
            .normalize()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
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
              ammoMap[w.id].reserve = Math.min(
                st.magSize * 5,
                ammoMap[w.id].reserve + st.magSize * 2,
              );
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
              weaponRef.current === 'lr50-rail'
                ? 160
                : weaponRef.current === 'vx9-smg'
                  ? 420
                  : 280,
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
        activeVM.boltHandle.position.z = 0.03 + recoilOffset * 0.45;

        const bobX = moving ? Math.cos(walkPhase) * (inp.ads ? 0.002 : 0.009) : 0;
        const bobY = moving ? Math.abs(Math.sin(walkPhase)) * (inp.ads ? 0.002 : 0.011) : 0;

        // Precision holographic optic alignment on ADS
        const targetGunX = inp.ads ? 0 : 0.21;
        const targetGunY = inp.ads ? -activeVM.opticAnchorY : -0.185;
        const targetGunZ = (inp.ads ? -0.28 : -0.41) + recoilOffset;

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
          activeVM.magMesh.position.y = -0.092 - Math.sin(rProg * Math.PI) * 0.16;
        } else {
          activeVM.root.rotation.set(
            recoilOffset * 1.4,
            sprinting ? 0.24 : 0,
            sprinting ? -0.18 : 0,
          );
          activeVM.magMesh.position.y = -0.092;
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
            const pDist = Math.hypot(t.mesh.position.x - px, t.mesh.position.z - pz);
            if (pDist < 0.7 && Math.abs(t.mesh.position.y - (py + 1.2)) < 0.95) {
              if (armor > 0) {
                const absorb = Math.min(armor, t.damage);
                armor -= absorb;
                hp -= Math.max(0, t.damage - absorb);
              } else {
                hp -= t.damage;
              }
              damageFlashTimer = 0.25;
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
        if (damageFlashTimer > 0) damageFlashTimer = Math.max(0, damageFlashTimer - delta);

        hudSyncTimer += delta;
        if (hudSyncTimer >= 0.06) {
          hudSyncTimer = 0;
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const radarScale = 1.7;

          // Transform live enemies into player-facing radar coordinates
          const radarEnemies: RadarBlip[] = [];
          for (const e of enemies) {
            if (e.dead) continue;
            const wx = e.group.position.x - px;
            const wz = e.group.position.z - pz;
            const localX = wx * cosY - wz * sinY;
            const localZ = wx * sinY + wz * cosY;
            radarEnemies.push({
              rx: THREE.MathUtils.clamp(50 + localX * radarScale, 8, 92),
              ry: THREE.MathUtils.clamp(50 + localZ * radarScale, 8, 92),
            });
          }

          const radarObstacles = obstacles.map((obs) => {
            const wx = obs.x - px;
            const wz = obs.z - pz;
            const localX = wx * cosY - wz * sinY;
            const localZ = wx * sinY + wz * cosY;
            return {
              rx: 50 + localX * radarScale,
              ry: 50 + localZ * radarScale,
              w: Math.max(4, obs.w * radarScale),
              h: Math.max(4, obs.d * radarScale),
            };
          });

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
            damageFlash: damageFlashTimer > 0 || hp < 30,
            radarEnemies,
            radarObstacles,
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
      lobbyRunner?.dispose();
      clearEntities();
      renderer.domElement.remove();
      envTex.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [onFinishRun]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#93c5fd] text-white select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Low-HP / Damage Hit Edge Flash */}
      {phase === 'playing' && hud.damageFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 border-[10px] border-red-500/45"
          style={{boxShadow: 'inset 0 0 80px rgba(239, 68, 68, 0.45)'}}
        />
      )}

      {/* Top Tactical Glassmorphic HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 safe-pt safe-px sm:px-5 sm:py-3.5 [@media(max-height:500px)]:py-2">
        <div className="flex flex-col items-start gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExit}
              className="flex items-center gap-1.5 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg px-3 sm:px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-emerald-300" />
              <span>Hub</span>
            </button>
            {(phase === 'playing' || phase === 'paused') && (
              <button
                type="button"
                onClick={phase === 'playing' ? handlePause : handleResume}
                aria-label="Pause match"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Top-Left Live Tactical Radar Minimap */}
          {phase === 'playing' && (
            <div className="relative w-16 h-16 sm:w-28 sm:h-28 [@media(max-height:500px)]:w-16 [@media(max-height:500px)]:h-16 rounded-full bg-slate-950/55 backdrop-blur-md border border-emerald-400/35 shadow-lg overflow-hidden">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <polygon points="50,50 18,4 82,4" fill="rgba(52,211,153,0.18)" />
                <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                {hud.radarObstacles.map((o, idx) => (
                  <rect
                    key={idx}
                    x={o.rx - o.w / 2}
                    y={o.ry - o.h / 2}
                    width={o.w}
                    height={o.h}
                    rx="1"
                    fill="rgba(255,255,255,0.28)"
                  />
                ))}
                {hud.radarEnemies.map((b, idx) => (
                  <circle key={idx} cx={b.rx} cy={b.ry} r="3.4" fill="#fb7185" stroke="#ffffff" strokeWidth="0.9" />
                ))}
                <polygon points="50,43 45,54 50,51 55,54" fill="#34d399" />
              </svg>
            </div>
          )}
        </div>

        {phase === 'playing' && (
          <div className="flex items-center gap-2 sm:gap-3 rounded-full bg-slate-950/55 backdrop-blur-md border border-white/20 shadow-lg px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-sm font-semibold tabular-nums whitespace-nowrap">
            <span className="text-emerald-300 font-bold">W{hud.wave}</span>
            <span className="text-white/20">|</span>
            <span className="text-white">{hud.enemiesLeft} Left</span>
            <span className="text-white/20 hidden sm:inline">|</span>
            <span className="text-slate-200 hidden sm:inline">{hud.score.toLocaleString()} PTS</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="hidden xs:flex sm:flex items-center gap-1.5 rounded-full bg-slate-950/50 backdrop-blur-md border border-white/20 shadow-lg px-3 sm:px-3.5 py-2 text-xs font-semibold text-amber-200 tabular-nums">
            <Coins className="w-3.5 h-3.5 text-amber-300" />
            <span>{coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              document.exitPointerLock?.();
              onOpenSettings();
            }}
            aria-label="Open Controls & Sensitivity Settings"
            className="flex items-center gap-1.5 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg px-2.5 sm:px-3 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-slate-200" />
            <span className="hidden sm:inline">Sens</span>
          </button>
        </div>
      </div>

      {/* Live Playing Reticle & Tactical Overlays */}
      {phase === 'playing' && (
        <>
          {/* Center Dynamic Reticle + Hitmarker */}
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div
              className={`relative flex items-center justify-center transition-all ${
                hud.ads ? 'scale-75 opacity-95' : 'scale-100 opacity-85'
              }`}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-white shadow" />
              <div className="absolute -top-3.5 w-0.5 h-2.5 rounded-full bg-emerald-300" />
              <div className="absolute -bottom-3.5 w-0.5 h-2.5 rounded-full bg-emerald-300" />
              <div className="absolute -left-3.5 h-0.5 w-2.5 rounded-full bg-emerald-300" />
              <div className="absolute -right-3.5 h-0.5 w-2.5 rounded-full bg-emerald-300" />
              {hitMarker !== 'none' && (
                <div
                  className={`absolute w-6 h-6 rotate-45 rounded-sm border-2 ${
                    hitMarker === 'headshot' ? 'border-rose-400 scale-125' : 'border-amber-300'
                  }`}
                />
              )}
            </div>
          </div>

          {hud.reloading && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 translate-y-8 z-20 rounded-full bg-slate-950/65 backdrop-blur-md border border-emerald-300/40 px-4 py-1 text-xs font-semibold text-emerald-200 tabular-nums">
              Reloading {hud.reloadPct}%
            </div>
          )}

          {killFeed && (
            <div className="pointer-events-none fixed top-16 [@media(max-height:500px)]:top-12 left-1/2 -translate-x-1/2 z-20 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/20 shadow-lg px-4 py-1 text-xs sm:text-sm font-bold text-amber-200 whitespace-nowrap">
              {killFeed}
            </div>
          )}

          {!pointerLocked && settings.showControlsHints && (
            <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-10 hidden lg:block rounded-full bg-slate-950/55 backdrop-blur-md border border-white/15 px-4 py-1.5 text-[11px] font-medium text-slate-200">
              Click arena to lock aim · WASD Move · R Reload · Right-Click / V ADS · 1–3 Weapons
            </div>
          )}

          {/* Touch Aim Drag Area (Right Side) */}
          <div
            className="lg:hidden fixed inset-y-16 right-0 w-1/2 z-10"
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
          <div className="fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 left-3 sm:left-5 z-20 flex flex-col gap-2">
            {/* Compact Mobile D-Pad */}
            <div className="lg:hidden grid grid-cols-3 gap-1.5 w-28 sm:w-32">
              <div />
              <button
                type="button"
                onPointerDown={() => (inputRef.current.forward = true)}
                onPointerUp={() => (inputRef.current.forward = false)}
                onPointerLeave={() => (inputRef.current.forward = false)}
                className="h-9 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/20 text-xs font-bold text-white active:bg-emerald-400 active:text-slate-950"
              >
                W
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => (inputRef.current.left = true)}
                onPointerUp={() => (inputRef.current.left = false)}
                onPointerLeave={() => (inputRef.current.left = false)}
                className="h-9 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/20 text-xs font-bold text-white active:bg-emerald-400 active:text-slate-950"
              >
                A
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.back = true)}
                onPointerUp={() => (inputRef.current.back = false)}
                onPointerLeave={() => (inputRef.current.back = false)}
                className="h-9 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/20 text-xs font-bold text-white active:bg-emerald-400 active:text-slate-950"
              >
                S
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.right = true)}
                onPointerUp={() => (inputRef.current.right = false)}
                onPointerLeave={() => (inputRef.current.right = false)}
                className="h-9 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/20 text-xs font-bold text-white active:bg-emerald-400 active:text-slate-950"
              >
                D
              </button>
            </div>

            <div className="w-36 sm:w-52 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 shadow-lg p-2.5 sm:p-3">
              <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                <span className="flex items-center gap-1 text-emerald-300">
                  <Heart className="w-3.5 h-3.5 text-emerald-300" />
                  {hud.hp}
                </span>
                <span className="flex items-center gap-1 text-sky-300">
                  <Shield className="w-3.5 h-3.5" />
                  {hud.armor}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all"
                  style={{width: `${hud.hp}%`}}
                />
              </div>
            </div>
          </div>

          {/* Bottom-Right Weapon Selector, Ammo Counter & Touch Action Triggers */}
          <div className="fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 right-3 sm:right-5 z-20 flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => (inputRef.current.ads = !inputRef.current.ads)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-md border transition ${
                  hud.ads
                    ? 'bg-sky-400/90 border-sky-200 text-slate-950'
                    : 'bg-slate-950/55 border-white/20 text-white'
                }`}
              >
                ADS
              </button>
              <button
                type="button"
                onClick={() => (inputRef.current.reloadRequested = true)}
                className="rounded-full px-3 py-1.5 bg-slate-950/55 backdrop-blur-md border border-white/20 text-xs font-semibold text-amber-200"
              >
                Reload
              </button>
              <button
                type="button"
                onPointerDown={() => (inputRef.current.fire = true)}
                onPointerUp={() => (inputRef.current.fire = false)}
                onPointerLeave={() => (inputRef.current.fire = false)}
                className="rounded-full px-4 py-1.5 bg-gradient-to-r from-rose-500 to-orange-500 shadow-lg text-xs font-bold text-white"
              >
                Fire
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
                  className={`rounded-full px-2 sm:px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md border transition cursor-pointer ${
                    activeWeapon === w.id
                      ? 'bg-emerald-400/25 text-emerald-200 border-emerald-300/50'
                      : 'bg-slate-950/50 border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  {idx + 1}. {w.name.split('-')[0]}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 shadow-lg px-3.5 sm:px-4 py-1.5 sm:py-2 text-right tabular-nums">
              <div className="text-[10px] font-medium text-emerald-300 hidden sm:block">
                {activeWeaponDef.name} · MK {weaponLevel + 1}
              </div>
              <div className="text-lg sm:text-2xl font-bold text-white leading-tight">
                {hud.ammo} <span className="text-xs font-medium text-slate-400">/ {hud.reserve}</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Operator Lobby + Sleek Gunsmith Loadout Strip */}
      {phase === 'menu' && (
        <div className="pointer-events-auto fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-4xl max-h-[76dvh] overflow-y-auto rounded-3xl bg-slate-950/65 backdrop-blur-xl border border-white/15 shadow-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <div className="text-[11px] font-semibold text-emerald-300">
                Outpost Base 9 · Tactical 3D FPS
              </div>
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white">
                Strike Protocol: Outpost
              </h2>
              <p className="text-xs text-slate-300 hidden sm:block [@media(max-height:500px)]:hidden">
                WASD Move · Mouse/Touch Aim · Left/Button Fire · Right-Click/V ADS · R Reload · Best{' '}
                {bestScore.toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartWithCountdown}
              className="flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-600 shadow-lg shadow-emerald-500/30 px-6 py-2.5 text-sm font-bold text-white hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Start Match</span>
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {WEAPON_DEFINITIONS.map((w) => {
              const active = activeWeapon === w.id;
              const lvl = weaponUpgrades[w.id] || 0;
              const bars = getWeaponBars(w, lvl);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setActiveWeapon(w.id)}
                  className={`rounded-2xl p-3.5 text-left border transition cursor-pointer ${
                    active
                      ? 'bg-white/[0.15] text-white border-emerald-300/60 shadow-lg shadow-emerald-500/10'
                      : 'bg-white/[0.05] text-white border-white/10 hover:bg-white/[0.1]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span className="text-emerald-300">{w.role}</span>
                    <span className="text-slate-300">MK {lvl + 1}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-white">{w.name}</div>

                  {/* Gunsmith 4-Stat Comparison Bars */}
                  <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px] [@media(max-height:500px)]:hidden">
                    {[
                      {label: 'DMG', val: bars.damage},
                      {label: 'RATE', val: bars.fireRate},
                      {label: 'ACC', val: bars.accuracy},
                      {label: 'MOB', val: bars.mobility},
                    ].map((s) => (
                      <div key={s.label}>
                        <div className="flex justify-between font-medium text-slate-300 tabular-nums">
                          <span>{s.label}</span>
                          <span>{s.val}</span>
                        </div>
                        <div className="mt-0.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                            style={{width: `${s.val}%`}}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <CountdownOverlay
        step={countdownStep}
        label="Deploying In"
        accentGradient="from-emerald-400 via-teal-500 to-cyan-600"
      />

      <PauseModal
        open={phase === 'paused'}
        title="Match Paused"
        subtitle="Outpost Base 9"
        stats={[
          {label: 'Wave', value: `${hud.wave}`},
          {label: 'Elims', value: `${hud.elims}`},
          {label: 'HP', value: `${hud.hp}`},
        ]}
        accentGradient="from-emerald-400 via-teal-500 to-cyan-600"
        menuLabel="Loadout"
        onResume={handleResume}
        onRestart={handleStartWithCountdown}
        onMenu={handleReturnMenu}
        onExit={handleExit}
      />

      {/* Extraction Modal */}
      {phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-md safe-p sm:p-4">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
            <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-semibold">
              <Target className="w-4 h-4" />
              Operation Ended
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
              Squad Extraction
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-white/[0.06] border border-white/10 p-4">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Score</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Elims</div>
                <div className="text-xl font-bold text-rose-300 tabular-nums">
                  {hud.elims}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Coins</div>
                <div className="text-xl font-bold text-amber-300 tabular-nums">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleStartWithCountdown}
                className="flex-1 flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-600 shadow-lg shadow-emerald-500/25 py-3 text-sm font-bold text-white hover:scale-[1.02] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Redeploy
              </button>
              <button
                type="button"
                onClick={handleReturnMenu}
                className="flex-1 flex items-center justify-center gap-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 py-3 text-sm font-semibold text-white transition cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-emerald-300" />
                Loadout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
