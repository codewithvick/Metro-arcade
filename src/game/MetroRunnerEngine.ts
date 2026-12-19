import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createGltfCarInstance,
  createGltfRunnerInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type GltfRunnerInstance,
  type RunnerActionPose,
} from './gltfAssets';
import {
  buildBarrier,
  buildPickupMesh,
  buildRunnerCharacter,
  buildSubwayTrain,
  buildTrackSegment,
  type RunnerCharacterRig,
} from './models';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  DEFAULT_SETTINGS,
  HOVERBOARD_STYLES,
  SKY_THEME_CONFIG,
  getPowerUpDuration,
} from './skins';
import {soundFX} from './sound';
import {createSkyDome, createSkyDomeTexture} from './scenery';
import {createProceduralTextures, type ProceduralTextureSet} from './textures';
import type {
  ActivePowerUpTimer,
  GamePhase,
  GameSettings,
  LiveGameHUDState,
  PowerUpType,
  UpgradeLevels,
} from './types';

const LANE_POSITIONS = [-2.8, 0, 2.8] as const;
const SEGMENT_LENGTH = 24;
const SEGMENT_COUNT = 8;
const HOVERBOARD_DURATION = 15;

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

type ObstacleKind = 'low' | 'high' | 'tall' | 'train' | 'trainRamp';

interface ActiveObstacle {
  id: number;
  kind: ObstacleKind;
  lane: number;
  z: number;
  movingSpeed: number;
  halfLength: number;
  hasRamp: boolean;
  mesh: THREE.Group;
}

interface ActivePickup {
  id: number;
  kind: 'coin' | PowerUpType;
  lane: number;
  x: number;
  y: number;
  z: number;
  magnetized: boolean;
  mesh: THREE.Group;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHUDUpdate: (state: LiveGameHUDState) => void;
  onRunEnded: (summary: {score: number; distance: number; coins: number; takedowns: number}) => void;
  onConsumeHoverboard: () => boolean;
}

export class MetroRunnerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private runnerLight!: THREE.PointLight;
  private sunDisc!: THREE.Mesh;
  private skyDome!: THREE.Mesh;
  private textures!: ProceduralTextureSet;
  private sharedDisposables: Array<{dispose: () => void}> = [];

  private segments: THREE.Group[] = [];
  private runnerRig!: RunnerCharacterRig;
  private gltfRunner: GltfRunnerInstance | null = null;
  private gltfCar: GltfCarInstance | null = null;
  private rigGeneration = 0;
  private currentSkinId = 'jett-rebel';
  private currentBoardId = 'classic-amber';
  private currentCarId = 'crimson-gt';
  private upgradeLevels: UpgradeLevels = {
    magnet: 0,
    jetpack: 0,
    sneakers: 0,
    multiplier: 0,
    car: 0,
  };
  private settings: GameSettings = {...DEFAULT_SETTINGS};
  private bestHighScore = 0;

  private obstacles: ActiveObstacle[] = [];
  private pickups: ActivePickup[] = [];
  private nextEntityId = 1;
  private nextWaveZ = -48;

  private sparkPool: SparkParticle[] = [];
  private sparkGeo!: THREE.BufferGeometry;
  private sparkPositions!: Float32Array;
  private sparkPoints!: THREE.Points;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private phase: GamePhase = 'menu';
  private webglError: string | null = null;
  private hudAccumulator = 0;

  private lane = 1;
  private prevLane = 1;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private rollTimer = 0;
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private invulnTimer = 0;
  private cameraShake = 0;
  private runAnimPhase = 0;

  private forwardSpeed = 12.5;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private carTakedowns = 0;
  private revivesUsed = 0;
  private wasCarActive = false;
  private isNewRecord = false;
  private hoverboardRemaining = 0;
  private powerUpTimers: Record<PowerUpType, {remaining: number; duration: number}> = {
    magnet: {remaining: 0, duration: 9},
    jetpack: {remaining: 0, duration: 7},
    sneakers: {remaining: 0, duration: 10},
    multiplier: {remaining: 0, duration: 11},
    car: {remaining: 0, duration: 8.5},
  };
  private jetpackCoinTimer = 0;
  private flameTrailTimer = 0;
  private sparkMat!: THREE.PointsMaterial;

  private boundResize: () => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.boundResize = this.handleResize.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.webglError = 'WebGL graphics context was interrupted. Restoring...';
      if (this.phase === 'playing') {
        this.phase = 'paused';
      }
      this.emitHUD();
    };
    this.boundContextRestored = () => {
      this.webglError = null;
      this.emitHUD();
    };

    try {
      this.initScene();
      this.startLoop();
    } catch (err) {
      this.webglError =
        err instanceof Error ? err.message : 'WebGL is unavailable on this device or browser.';
      this.emitHUD();
    }
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const theme = SKY_THEME_CONFIG[this.settings.skyTheme];
    this.scene.background = new THREE.Color(theme.skyHex);
    this.scene.fog = new THREE.FogExp2(theme.skyHex, theme.fogDensity);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 220);
    this.camera.position.set(0, 4.4, 6.8);
    this.camera.lookAt(0, 1.5, -14);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(theme.hemiSky, 0x1e293b, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(theme.keyColor, 1.85);
    this.keyLight.position.set(14, 24, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(theme.rimColor, 0.95);
    this.rimLight.position.set(-10, 12, -18);
    this.scene.add(this.rimLight);

    this.runnerLight = new THREE.PointLight(0xffffff, 1.85, 10, 1.2);
    this.runnerLight.position.set(0, 2.6, 2.4);
    this.scene.add(this.runnerLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = buildTrackSegment(SEGMENT_LENGTH, this.textures, this.sharedDisposables, i);
      seg.position.z = 12 - i * SEGMENT_LENGTH;
      this.scene.add(seg);
      this.segments.push(seg);
    }

    const sunGeo = new THREE.CircleGeometry(28, 32);
    const sunMat = new THREE.MeshBasicMaterial({
      color: theme.horizonHex,
      transparent: true,
      opacity: 0.42,
      fog: false,
    });
    this.sharedDisposables.push(sunGeo, sunMat);
    this.sunDisc = new THREE.Mesh(sunGeo, sunMat);
    this.sunDisc.position.set(0, 26, -170);
    this.scene.add(this.sunDisc);

    this.skyDome = createSkyDome(
      `#${new THREE.Color(theme.zenithHex).getHexString()}`,
      `#${new THREE.Color(theme.skyHex).getHexString()}`,
      `#${new THREE.Color(theme.horizonHex).getHexString()}`,
      (item) => {
        this.sharedDisposables.push(item);
        return item;
      },
      260,
    );
    this.scene.add(this.skyDome);

    const maxSparks = 110;
    this.sparkPositions = new Float32Array(maxSparks * 3);
    for (let i = 0; i < maxSparks; i++) {
      this.sparkPool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
      this.sparkPositions[i * 3 + 1] = -50;
    }
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.52,
      map: this.textures.sparkGlow,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkMat = sparkMat;
    this.sharedDisposables.push(this.sparkGeo, sparkMat);
    this.sparkPoints = new THREE.Points(this.sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);

    this.rebuildRunnerMesh();
    preloadOfflineModels();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.boundResize);
    this.emitHUD();
  }

  public setCustomization(
    skinId: string,
    boardId: string,
    carId: string,
    upgrades: UpgradeLevels,
    bestHighScore: number,
    settings: GameSettings,
  ): void {
    const needsRebuild =
      skinId !== this.currentSkinId ||
      boardId !== this.currentBoardId ||
      carId !== this.currentCarId;
    this.currentSkinId = skinId;
    this.currentBoardId = boardId;
    this.currentCarId = carId;
    this.upgradeLevels = {...upgrades};
    this.bestHighScore = bestHighScore;
    this.applySettings(settings);
    if (needsRebuild && this.scene) {
      this.rebuildRunnerMesh();
    }
  }

  private applySettings(settings: GameSettings): void {
    this.settings = {...settings};
    if (!this.scene || !this.renderer) return;

    const theme = SKY_THEME_CONFIG[settings.skyTheme] || SKY_THEME_CONFIG['cyber-dusk'];
    (this.scene.background as THREE.Color).setHex(theme.skyHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(theme.skyHex);
      this.scene.fog.density = theme.fogDensity;
    }
    this.keyLight?.color.setHex(theme.keyColor);
    this.hemiLight?.color.setHex(theme.hemiSky);
    this.rimLight?.color.setHex(theme.rimColor);
    if (this.sunDisc && this.sunDisc.material instanceof THREE.MeshBasicMaterial) {
      this.sunDisc.material.color.setHex(theme.horizonHex);
    }
    if (this.skyDome && this.skyDome.material instanceof THREE.MeshBasicMaterial) {
      const nextTex = createSkyDomeTexture(
        `#${new THREE.Color(theme.zenithHex).getHexString()}`,
        `#${new THREE.Color(theme.skyHex).getHexString()}`,
        `#${new THREE.Color(theme.horizonHex).getHexString()}`,
      );
      this.skyDome.material.map?.dispose();
      this.skyDome.material.map = nextTex;
      this.skyDome.material.needsUpdate = true;
      this.sharedDisposables.push(nextTex);
    }

    if (!this.isSoftwareGl) {
      const cap =
        settings.graphicsQuality === 'high'
          ? 2
          : settings.graphicsQuality === 'balanced'
            ? 1.5
            : 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
      this.renderer.shadowMap.enabled = settings.graphicsQuality !== 'performance';
    }
  }

  private rebuildRunnerMesh(): void {
    const gen = ++this.rigGeneration;

    if (this.gltfRunner) {
      this.runnerRig?.root.remove(this.gltfRunner.root);
      this.gltfRunner.dispose();
      this.gltfRunner = null;
    }
    if (this.gltfCar) {
      this.runnerRig?.root.remove(this.gltfCar.root);
      this.gltfCar.dispose();
      this.gltfCar = null;
    }
    if (this.runnerRig) {
      this.scene.remove(this.runnerRig.root);
      this.runnerRig.dispose();
    }

    const skin =
      CHARACTER_SKINS.find((s) => s.id === this.currentSkinId) || CHARACTER_SKINS[0];
    const board =
      HOVERBOARD_STYLES.find((b) => b.id === this.currentBoardId) || HOVERBOARD_STYLES[0];
    const car = CAR_STYLES.find((c) => c.id === this.currentCarId) || CAR_STYLES[0];
    this.runnerRig = buildRunnerCharacter(skin, board, car, this.textures.contactShadow);
    this.runnerRig.root.position.set(this.playerX, this.playerY, 0);
    this.scene.add(this.runnerRig.root);

    createGltfRunnerInstance(skin)
      .then((inst) => {
        if (this.disposed || gen !== this.rigGeneration) {
          inst.dispose();
          return;
        }
        this.gltfRunner = inst;
        inst.root.visible = this.powerUpTimers.car.remaining <= 0;
        this.runnerRig.root.add(inst.root);
        this.runnerRig.bodyPivot.visible = false;
      })
      .catch(() => {
        // Keep procedural character rig on fallback
      });

    createGltfCarInstance(car)
      .then((inst) => {
        if (this.disposed || gen !== this.rigGeneration) {
          inst.dispose();
          return;
        }
        this.gltfCar = inst;
        inst.root.visible = this.powerUpTimers.car.remaining > 0;
        this.runnerRig.root.add(inst.root);
        this.runnerRig.carMesh.root.visible = false;
      })
      .catch(() => {
        // Keep procedural car rig on fallback
      });
  }

  public startNewRun(): void {
    this.clearWorldEntities();
    this.phase = 'playing';
    this.lane = 1;
    this.prevLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
    this.invulnTimer = 0;
    this.cameraShake = 0;
    this.forwardSpeed = 12.5;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.carTakedowns = 0;
    this.revivesUsed = 0;
    this.wasCarActive = false;
    this.isNewRecord = false;
    this.hoverboardRemaining = 0;
    this.nextWaveZ = -64;

    for (const key of Object.keys(this.powerUpTimers) as PowerUpType[]) {
      this.powerUpTimers[key].remaining = 0;
    }

    if (this.runnerRig) {
      this.runnerRig.root.visible = true;
      this.runnerRig.root.position.set(0, 0, 0);
      this.runnerRig.root.rotation.set(0, 0, 0);
      this.runnerRig.bodyPivot.visible = !this.gltfRunner;
      this.runnerRig.bodyPivot.scale.set(1, 1, 1);
      this.runnerRig.bodyPivot.rotation.set(0, 0, 0);
      this.runnerRig.carMesh.root.visible = false;
    }
    if (this.gltfRunner) {
      this.gltfRunner.root.visible = true;
      this.gltfRunner.root.position.set(0, 0, 0);
      this.gltfRunner.root.rotation.set(0, 0, 0);
      this.gltfRunner.root.scale.set(1, 1, 1);
      this.gltfRunner.updatePose('run', 0, 0, 0, 0);
    }
    if (this.gltfCar) {
      this.gltfCar.root.visible = false;
    }

    this.spawnCoinLine(1, -20, 7, 0.9);
    while (this.nextWaveZ > -145) {
      this.spawnNextWave();
    }
    this.emitHUD();
  }

  public getReviveKeyCost(): number {
    return Math.min(4, Math.pow(2, this.revivesUsed));
  }

  public reviveRun(): void {
    if (this.phase !== 'gameover') return;
    // Clear all obstacles within a generous safe recovery buffer ahead and behind the player
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      if (obs.z > -44 && obs.z < 18) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }
    this.revivesUsed += 1;
    this.phase = 'playing';
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
    this.invulnTimer = 3.2;
    this.cameraShake = 0;
    this.forwardSpeed = Math.max(12.5, this.forwardSpeed * 0.72);
    if (this.runnerRig) {
      this.runnerRig.root.visible = true;
      this.runnerRig.root.position.set(this.playerX, 0, 0);
      this.runnerRig.root.rotation.set(0, 0, 0);
      this.runnerRig.bodyPivot.visible = !this.gltfRunner;
      this.runnerRig.bodyPivot.rotation.set(0, 0, 0);
      this.runnerRig.bodyPivot.scale.set(1, 1, 1);
    }
    if (this.gltfRunner) {
      this.gltfRunner.root.visible = true;
      this.gltfRunner.root.position.set(0, 0, 0);
      this.gltfRunner.root.rotation.set(0, 0, 0);
      this.gltfRunner.root.scale.set(1, 1, 1);
    }
    this.spawnSparkBurst(this.playerX, 1.1, 0, 28);
    soundFX.playPowerUp();
    this.clock.getDelta();
    this.emitHUD();
  }

  public pauseRun(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHUD();
    }
  }

  public resumeRun(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.clock.getDelta();
      this.emitHUD();
    }
  }

  public returnToMenu(): void {
    this.clearWorldEntities();
    this.phase = 'menu';
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.rollTimer = 0;
    this.hoverboardRemaining = 0;
    this.wasCarActive = false;
    for (const key of Object.keys(this.powerUpTimers) as PowerUpType[]) {
      this.powerUpTimers[key].remaining = 0;
    }
    if (this.runnerRig) {
      this.runnerRig.root.visible = true;
      this.runnerRig.root.position.set(0, 0, 0);
      this.runnerRig.root.rotation.set(0, 0, 0);
      this.runnerRig.bodyPivot.visible = !this.gltfRunner;
      this.runnerRig.bodyPivot.scale.set(1, 1, 1);
      this.runnerRig.bodyPivot.rotation.set(0, 0, 0);
      this.runnerRig.carMesh.root.visible = false;
      this.runnerRig.jetpackGroup.visible = false;
      this.runnerRig.jetpackFlames.visible = false;
    }
    if (this.gltfRunner) {
      this.gltfRunner.root.visible = true;
      this.gltfRunner.root.position.set(0, 0, 0);
      this.gltfRunner.root.rotation.set(0, 0, 0);
      this.gltfRunner.root.scale.set(1, 1, 1);
      this.gltfRunner.updatePose('idle', 0, 0, 0, 0);
    }
    if (this.gltfCar) {
      this.gltfCar.root.visible = false;
    }
    this.emitHUD();
  }

  public moveLeft(): void {
    if (this.phase !== 'playing') return;
    if (this.lane > 0) {
      this.prevLane = this.lane;
      this.lane -= 1;
      soundFX.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.phase !== 'playing') return;
    if (this.lane < 2) {
      this.prevLane = this.lane;
      this.lane += 1;
      soundFX.playLaneSwitch();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing') return;
    if (this.powerUpTimers.jetpack.remaining > 0 || this.powerUpTimers.car.remaining > 0) return;
    this.jumpBufferTimer = 0.14;
  }

  public roll(): void {
    if (this.phase !== 'playing') return;
    if (this.powerUpTimers.jetpack.remaining > 0 || this.powerUpTimers.car.remaining > 0) return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, -32);
    }
    this.rollTimer = 0.65;
    soundFX.playRoll();
  }

  public activateHoverboard(): void {
    if (this.phase !== 'playing') return;
    if (
      this.hoverboardRemaining > 0 ||
      this.powerUpTimers.jetpack.remaining > 0 ||
      this.powerUpTimers.car.remaining > 0
    ) {
      return;
    }
    if (this.callbacks.onConsumeHoverboard()) {
      this.hoverboardRemaining = HOVERBOARD_DURATION;
      this.spawnSparkBurst(this.playerX, this.playerY + 0.3, 0, 14);
      soundFX.playHoverboard();
      this.emitHUD();
    }
  }

  private clearWorldEntities(): void {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.mesh);
    }
    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
    }
    this.obstacles = [];
    this.pickups = [];
  }

  private spawnCoinLine(lane: number, startZ: number, count: number, yHeight: number): void {
    const x = LANE_POSITIONS[lane];
    for (let i = 0; i < count; i++) {
      const z = startZ - i * 3.1;
      const mesh = buildPickupMesh('coin', this.sharedDisposables);
      mesh.position.set(x, yHeight, z);
      this.scene.add(mesh);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'coin',
        lane,
        x,
        y: yHeight,
        z,
        magnetized: false,
        mesh,
      });
    }
  }

  private spawnCoinArc(lane: number, centerZ: number, peakY: number): void {
    const x = LANE_POSITIONS[lane];
    for (let i = -2; i <= 2; i++) {
      const t = i / 2;
      const y = peakY - t * t * 1.45;
      const z = centerZ - i * 2.1;
      const mesh = buildPickupMesh('coin', this.sharedDisposables);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'coin',
        lane,
        x,
        y,
        z,
        magnetized: false,
        mesh,
      });
    }
  }

  private spawnPowerUp(lane: number, z: number, y: number): void {
    const types: PowerUpType[] = ['magnet', 'jetpack', 'sneakers', 'multiplier', 'car'];
    const kind = types[Math.floor(Math.random() * types.length)];
    const x = LANE_POSITIONS[lane];
    const mesh = buildPickupMesh(kind, this.sharedDisposables);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      lane,
      x,
      y,
      z,
      magnetized: false,
      mesh,
    });
  }

  private spawnNextWave(): void {
    const openLane = Math.floor(Math.random() * 3);
    const waveGap = Math.max(24, 34 - (this.forwardSpeed - 21) * 0.25);

    for (let lane = 0; lane < 3; lane++) {
      if (lane === openLane) {
        const roll = Math.random();
        if (roll < 0.45) {
          this.spawnCoinLine(lane, this.nextWaveZ + 4, 5, 0.9);
        } else if (roll < 0.72) {
          const bMesh = buildBarrier('low', this.textures, this.sharedDisposables);
          bMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
          this.scene.add(bMesh);
          this.obstacles.push({
            id: this.nextEntityId++,
            kind: 'low',
            lane,
            z: this.nextWaveZ,
            movingSpeed: 0,
            halfLength: 0.45,
            hasRamp: false,
            mesh: bMesh,
          });
          this.spawnCoinArc(lane, this.nextWaveZ, 2.65);
        } else {
          const bMesh = buildBarrier('high', this.textures, this.sharedDisposables);
          bMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
          this.scene.add(bMesh);
          this.obstacles.push({
            id: this.nextEntityId++,
            kind: 'high',
            lane,
            z: this.nextWaveZ,
            movingSpeed: 0,
            halfLength: 0.45,
            hasRamp: false,
            mesh: bMesh,
          });
          this.spawnCoinLine(lane, this.nextWaveZ + 3, 3, 0.75);
        }
        continue;
      }

      const roll = Math.random();
      if (roll < 0.38) {
        const hasRamp = Math.random() < 0.45;
        const variant = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        const tMesh = buildSubwayTrain(variant, hasRamp, this.textures, this.sharedDisposables);
        tMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
        this.scene.add(tMesh);

        const isMoving = !hasRamp && this.distance > 120 && Math.random() < 0.45;
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: hasRamp ? 'trainRamp' : 'train',
          lane,
          z: this.nextWaveZ,
          movingSpeed: isMoving ? 9.5 : 0,
          halfLength: 7.0,
          hasRamp,
          mesh: tMesh,
        });

        if (hasRamp || Math.random() < 0.5) {
          this.spawnCoinLine(lane, this.nextWaveZ + 4, 4, 4.05);
        }
      } else if (roll < 0.6) {
        const bMesh = buildBarrier('tall', this.textures, this.sharedDisposables);
        bMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
        this.scene.add(bMesh);
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'tall',
          lane,
          z: this.nextWaveZ,
          movingSpeed: 0,
          halfLength: 0.55,
          hasRamp: false,
          mesh: bMesh,
        });
      } else if (roll < 0.78) {
        const bMesh = buildBarrier('low', this.textures, this.sharedDisposables);
        bMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
        this.scene.add(bMesh);
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'low',
          lane,
          z: this.nextWaveZ,
          movingSpeed: 0,
          halfLength: 0.45,
          hasRamp: false,
          mesh: bMesh,
        });
      } else if (roll < 0.9) {
        const bMesh = buildBarrier('high', this.textures, this.sharedDisposables);
        bMesh.position.set(LANE_POSITIONS[lane], 0, this.nextWaveZ);
        this.scene.add(bMesh);
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'high',
          lane,
          z: this.nextWaveZ,
          movingSpeed: 0,
          halfLength: 0.45,
          hasRamp: false,
          mesh: bMesh,
        });
      }
    }

    if (Math.random() < 0.28) {
      this.spawnPowerUp(openLane, this.nextWaveZ - waveGap * 0.48, 1.15);
    }

    this.nextWaveZ -= waveGap;
  }

  private spawnSparkBurst(x: number, y: number, z: number, count: number): void {
    const mult = this.settings.graphicsQuality === 'performance' ? 0.5 : 1;
    const target = Math.max(3, Math.round(count * mult));
    let spawned = 0;
    for (let i = 0; i < this.sparkPool.length && spawned < target; i++) {
      const p = this.sparkPool[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 6.5;
        p.vx = Math.cos(angle) * speed;
        p.vy = 2.0 + Math.random() * 5.0;
        p.vz = Math.sin(angle) * speed;
        p.life = 0;
        p.maxLife = 0.34 + Math.random() * 0.28;
        spawned++;
      }
    }
  }

  private updateSparks(delta: number): void {
    let dirty = false;
    for (let i = 0; i < this.sparkPool.length; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      dirty = true;
      p.life += delta;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.sparkPositions[i * 3 + 1] = -50;
      } else {
        p.vy -= 14 * delta;
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.z += p.vz * delta;
        this.sparkPositions[i * 3] = p.x;
        this.sparkPositions[i * 3 + 1] = p.y;
        this.sparkPositions[i * 3 + 2] = p.z;
      }
    }
    if (dirty) {
      this.sparkGeo.attributes.position.needsUpdate = true;
    }
  }

  private getSurfaceSupportY(laneX: number): number {
    let supportY = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (obs.kind !== 'train' && obs.kind !== 'trainRamp') continue;
      if (Math.abs(laneX - LANE_POSITIONS[obs.lane]) > 1.25) continue;

      if (obs.z - 7.0 <= 0.4 && obs.z + 7.0 >= -0.4 && this.playerY >= 2.5) {
        supportY = Math.max(supportY, 3.2);
      }

      if (obs.hasRamp) {
        const rampStartZ = obs.z + 11.6;
        const rampEndZ = obs.z + 7.0;
        if (0 <= rampStartZ && 0 >= rampEndZ) {
          const t = (rampStartZ - 0) / (rampStartZ - rampEndZ);
          const rampY = THREE.MathUtils.clamp(t * 3.22, 0, 3.22);
          if (this.playerY >= rampY - 1.45) {
            supportY = Math.max(supportY, rampY);
          }
        }
      }
    }
    return supportY;
  }

  private triggerShake(amount: number): void {
    if (this.settings.cameraShake) {
      this.cameraShake = Math.max(this.cameraShake, amount);
    }
  }

  private handleObstacleCrash(obs: ActiveObstacle): void {
    if (this.invulnTimer > 0) return;

    if (this.hoverboardRemaining > 0) {
      this.hoverboardRemaining = 0;
      this.invulnTimer = 1.6;
      this.triggerShake(0.65);
      this.spawnSparkBurst(this.playerX, this.playerY + 0.8, 0, 32);
      soundFX.playShieldBreak();

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const other = this.obstacles[i];
        if (other.z > -22 && other.z < 14) {
          this.scene.remove(other.mesh);
          this.obstacles.splice(i, 1);
        }
      }
      this.emitHUD();
      return;
    }

    const targetLaneX = LANE_POSITIONS[this.lane];
    if (
      (obs.kind === 'train' || obs.kind === 'trainRamp') &&
      Math.abs(this.playerX - targetLaneX) > 0.65 &&
      obs.z - 6.3 < 0 &&
      obs.z + 6.3 > 0
    ) {
      this.lane = this.prevLane;
      this.triggerShake(0.35);
      this.invulnTimer = 0.45;
      soundFX.playLaneSwitch();
      return;
    }

    // Push crashed obstacle slightly forward so the runner remains visible in front instead of buried inside the train
    obs.z = Math.min(obs.z, -(obs.halfLength + 1.05));
    obs.mesh.position.z = obs.z;

    this.phase = 'gameover';
    this.triggerShake(0.85);
    this.spawnSparkBurst(this.playerX, this.playerY + 0.9, 0, 40);
    soundFX.playCrash();
    this.emitHUD();
    this.callbacks.onRunEnded({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      takedowns: this.carTakedowns,
    });
  }

  private tickMenu(delta: number, elapsed: number): void {
    this.runnerRig.root.position.set(0, 0, 0);
    // Face the camera in the Hangar showcase so real 3D character details are clearly visible
    this.runnerRig.root.rotation.set(0, Math.PI + Math.sin(elapsed * 0.65) * 0.32, 0);
    this.runnerRig.bodyPivot.visible = !this.gltfRunner;
    this.runnerRig.bodyPivot.position.y = 0.92 + Math.sin(elapsed * 2.4) * 0.03;
    this.runnerRig.bodyPivot.rotation.set(0, 0, 0);
    this.runnerRig.bodyPivot.scale.set(1, 1, 1);
    this.runnerRig.leftArmPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.08;
    this.runnerRig.rightArmPivot.rotation.x = -Math.sin(elapsed * 2.2) * 0.08;
    this.runnerRig.leftLegPivot.rotation.x = 0;
    this.runnerRig.rightLegPivot.rotation.x = 0;
    this.runnerRig.hoverboard.visible = false;
    this.runnerRig.carMesh.root.visible = false;
    this.runnerRig.jetpackGroup.visible = false;
    this.runnerRig.jetpackFlames.visible = false;
    this.runnerRig.magnetRing.visible = false;
    this.runnerRig.leftShoeGlow.visible = false;
    this.runnerRig.rightShoeGlow.visible = false;

    if (this.gltfRunner) {
      this.gltfRunner.root.visible = true;
      this.gltfRunner.root.position.set(0, 0, 0);
      this.gltfRunner.root.rotation.set(0, 0, 0);
      this.gltfRunner.root.scale.set(1, 1, 1);
      this.gltfRunner.updatePose('idle', delta, elapsed, 0, 0);
    }
    if (this.gltfCar) {
      this.gltfCar.root.visible = false;
    }

    const camAngle = elapsed * 0.35;
    const camX = Math.sin(camAngle) * 0.95;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 4, delta);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.05, 4, delta);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 4.1, 4, delta);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 50, 4, delta);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 1.15, 0);
  }

  private tickPlaying(delta: number, elapsed: number): void {
    // Gentle slow start (12.5 m/s) ramping smoothly up to 21 m/s by 320m, then cruising faster up to 40 m/s
    const baseSpeed =
      this.distance < 320
        ? 12.5 + (this.distance / 320) * 8.5
        : Math.min(40, 21 + (this.distance - 320) * 0.012);
    const jetpackActive = this.powerUpTimers.jetpack.remaining > 0;
    const carActive = this.powerUpTimers.car.remaining > 0;
    const sneakersActive = this.powerUpTimers.sneakers.remaining > 0;
    const magnetActive = this.powerUpTimers.magnet.remaining > 0;
    const multiplierActive = this.powerUpTimers.multiplier.remaining > 0;

    // If Car Mode just ended, give brief invulnerability & clear obstacles right in front
    if (this.wasCarActive && !carActive) {
      this.invulnTimer = 1.4;
      this.playerVy = 10;
      this.isGrounded = false;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        if (this.obstacles[i].z > -16 && this.obstacles[i].z < 10) {
          this.scene.remove(this.obstacles[i].mesh);
          this.obstacles.splice(i, 1);
        }
      }
      this.spawnSparkBurst(this.playerX, 0.9, 0, 16);
    }
    this.wasCarActive = carActive;

    this.forwardSpeed = carActive
      ? baseSpeed * 2.05
      : jetpackActive
        ? baseSpeed * 1.45
        : baseSpeed;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - delta);
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - delta);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - delta);
    if (this.hoverboardRemaining > 0) {
      this.hoverboardRemaining = Math.max(0, this.hoverboardRemaining - delta);
    }

    for (const key of Object.keys(this.powerUpTimers) as PowerUpType[]) {
      if (this.powerUpTimers[key].remaining > 0) {
        this.powerUpTimers[key].remaining = Math.max(0, this.powerUpTimers[key].remaining - delta);
      }
    }

    const dMove = this.forwardSpeed * delta;
    this.distance += dMove * 0.5;
    const scoreMult = multiplierActive ? 2 : 1;
    this.score += dMove * 0.85 * scoreMult;
    if (this.score > this.bestHighScore && this.bestHighScore > 0) {
      this.isNewRecord = true;
    }

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.position.z += dMove;
      if (seg.position.z > SEGMENT_LENGTH + 4) {
        seg.position.z -= SEGMENT_COUNT * SEGMENT_LENGTH;
      }
    }

    const targetX = LANE_POSITIONS[this.lane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, carActive ? 18 : 15, delta);
    const lateralVel = (this.playerX - prevX) / Math.max(delta, 0.001);

    if (jetpackActive) {
      this.playerY = THREE.MathUtils.damp(this.playerY, 5.25, 6, delta);
      this.playerVy = 0;
      this.isGrounded = false;
      this.rollTimer = 0;

      this.jetpackCoinTimer -= delta;
      if (this.jetpackCoinTimer <= 0) {
        this.jetpackCoinTimer = 0.68;
        const skyLane = Math.floor(Math.random() * 3);
        this.spawnCoinLine(skyLane, -78, 4, 5.95);
      }
    } else if (carActive) {
      this.playerY = THREE.MathUtils.damp(this.playerY, 0, 14, delta);
      this.playerVy = 0;
      this.isGrounded = true;
      this.rollTimer = 0;
    } else {
      const supportY = this.getSurfaceSupportY(this.playerX);
      if (this.isGrounded) {
        this.coyoteTimer = 0.09;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - delta);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.playerVy = sneakersActive ? 22.8 : 13.8;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.rollTimer = 0;
        soundFX.playJump();
      }

      this.playerVy -= 44 * delta;
      this.playerY += this.playerVy * delta;

      if (this.playerY <= supportY) {
        this.playerY = supportY;
        this.playerVy = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    }

    this.nextWaveZ += dMove;
    while (this.nextWaveZ > -140) {
      this.spawnNextWave();
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z += (this.forwardSpeed + obs.movingSpeed) * delta;
      obs.mesh.position.z = obs.z;

      if (obs.z > 22) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
        continue;
      }

      if (!jetpackActive && Math.abs(this.playerX - LANE_POSITIONS[obs.lane]) < 1.15) {
        const zOverlap = Math.abs(obs.z) < obs.halfLength + (carActive ? 1.8 : 0.38);
        if (zOverlap) {
          if (carActive) {
            // Smash right through obstacles in Getaway Coupe!
            this.scene.remove(obs.mesh);
            this.obstacles.splice(i, 1);
            this.carTakedowns += 1;
            this.score += 150 * scoreMult;
            this.triggerShake(0.45);
            this.spawnSparkBurst(LANE_POSITIONS[obs.lane], 1.1, obs.z, 26);
            soundFX.playShieldBreak();
            continue;
          }

          let hit = false;
          if (obs.kind === 'low') {
            hit = this.playerY < 1.05;
          } else if (obs.kind === 'high') {
            const playerTop = this.rollTimer > 0 ? this.playerY + 0.85 : this.playerY + 1.85;
            hit = playerTop > 1.25 && this.playerY < 2.6;
          } else if (obs.kind === 'tall') {
            hit = this.playerY < 2.45;
          } else if (obs.kind === 'trainRamp') {
            hit = this.playerY < 2.35;
          } else {
            hit = this.playerY < 2.85;
          }
          if (hit) {
            this.handleObstacleCrash(obs);
            if (this.phase !== 'playing') return;
          }
        }
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.z += dMove;
      p.mesh.rotation.y += delta * (p.kind === 'coin' ? 3.5 : 2.2);

      if (p.kind === 'coin' && (magnetActive || carActive)) {
        const radiusSq = carActive ? 90 : 196;
        const distSq =
          (p.x - this.playerX) * (p.x - this.playerX) +
          (p.y - (this.playerY + 1)) * (p.y - (this.playerY + 1)) +
          p.z * p.z;
        if (distSq < radiusSq) {
          p.magnetized = true;
        }
      }

      if (p.magnetized) {
        _vecA.set(p.x, p.y, p.z);
        _vecB.set(this.playerX, this.playerY + 1.0, 0);
        _vecA.lerp(_vecB, Math.min(1, delta * 14));
        p.x = _vecA.x;
        p.y = _vecA.y;
        p.z = _vecA.z;
      }

      p.mesh.position.set(p.x, p.y + Math.sin(elapsed * 4 + p.id) * 0.1, p.z);

      const dx = p.x - this.playerX;
      const dy = p.y - (this.playerY + 0.95);
      const dz = p.z;
      const hitRadiusSq = carActive ? 3.2 : 1.65;
      if (dx * dx + dy * dy + dz * dz < hitRadiusSq) {
        if (p.kind === 'coin') {
          this.runCoins += 1;
          this.score += 10 * scoreMult;
          this.spawnSparkBurst(p.x, p.y, p.z, 6);
          soundFX.playCoin();
        } else {
          const level = this.upgradeLevels[p.kind] || 0;
          const dur = getPowerUpDuration(p.kind, level);
          this.powerUpTimers[p.kind] = {remaining: dur, duration: dur};
          if (p.kind === 'car') {
            this.powerUpTimers.jetpack.remaining = 0;
            soundFX.playCarRev();
          } else if (p.kind === 'jetpack') {
            this.powerUpTimers.car.remaining = 0;
            soundFX.playPowerUp();
          } else {
            soundFX.playPowerUp();
          }
          this.spawnSparkBurst(p.x, p.y, p.z, 18);
          this.emitHUD();
        }
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.z > 18) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Animate Runner / Car Rig
    this.runAnimPhase += delta * this.forwardSpeed * 0.65;
    const isBoardActive = this.hoverboardRemaining > 0 && !jetpackActive && !carActive;
    const isRolling = this.rollTimer > 0;

    this.runnerRig.root.position.set(this.playerX, this.playerY, 0);
    this.runnerRig.root.rotation.set(0, 0, 0);
    // Crisp arcade flicker while recovery shield is active after revive/hoverboard save
    const shieldBlinkVisible =
      this.invulnTimer <= 0 || carActive || Math.floor(elapsed * 16) % 2 === 0;
    this.runnerRig.root.visible = shieldBlinkVisible;
    if (this.runnerLight) {
      this.runnerLight.position.set(this.playerX, this.playerY + 2.4, 2.5);
    }

    this.runnerRig.bodyPivot.visible = !carActive && !this.gltfRunner;
    this.runnerRig.backpack.visible = !jetpackActive;
    this.runnerRig.carMesh.root.visible = carActive && !this.gltfCar;
    this.runnerRig.hoverboard.visible = isBoardActive;
    this.runnerRig.jetpackGroup.visible = jetpackActive && !carActive;
    this.runnerRig.jetpackFlames.visible = jetpackActive && !carActive;
    this.runnerRig.magnetRing.visible = magnetActive && !carActive;
    this.runnerRig.magnetRing.rotation.z = elapsed * 3.5;
    this.runnerRig.magnetRing.position.y = 1.05 + Math.sin(elapsed * 5.2) * 0.08;
    this.runnerRig.leftShoeGlow.visible = sneakersActive && !carActive && !jetpackActive;
    this.runnerRig.rightShoeGlow.visible = sneakersActive && !carActive && !jetpackActive;
    if (this.runnerRig.leftShoeGlow.visible) {
      const bootPhase = Math.sin(this.runAnimPhase);
      this.runnerRig.leftShoeGlow.position.y = 0.14 + Math.max(0, bootPhase) * 0.22;
      this.runnerRig.rightShoeGlow.position.y = 0.14 + Math.max(0, -bootPhase) * 0.22;
    }

    if (this.sparkMat) {
      this.sparkMat.color.setHex(jetpackActive || carActive ? 0xff8a1a : 0x93c5fd);
    }

    const leanZ = THREE.MathUtils.clamp(-lateralVel * 0.035, -0.35, 0.35);
    if (jetpackActive && !carActive) {
      this.runnerRig.jetpackGroup.position.set(0, 1.18, 0.16);
      this.runnerRig.jetpackGroup.rotation.set(-0.32, 0, leanZ);
      const flamePulse = 0.92 + Math.sin(elapsed * 48) * 0.24;
      this.runnerRig.jetpackFlames.scale.set(
        0.96 + Math.sin(elapsed * 34) * 0.1,
        0.96 + Math.sin(elapsed * 34) * 0.1,
        flamePulse,
      );

      this.flameTrailTimer -= delta;
      if (this.flameTrailTimer <= 0) {
        this.flameTrailTimer = 0.035;
        this.spawnSparkBurst(this.playerX - 0.18, this.playerY + 0.72, 0.52, 2);
        this.spawnSparkBurst(this.playerX + 0.18, this.playerY + 0.72, 0.52, 2);
      }
    } else if (carActive) {
      this.flameTrailTimer -= delta;
      if (this.flameTrailTimer <= 0) {
        this.flameTrailTimer = 0.04;
        this.spawnSparkBurst(this.playerX - 0.45, this.playerY + 0.45, 2.3, 2);
        this.spawnSparkBurst(this.playerX + 0.45, this.playerY + 0.45, 2.3, 2);
      }
    }

    const groundY = this.getSurfaceSupportY(this.playerX);
    const heightAbove = Math.max(0, this.playerY - groundY);
    this.runnerRig.shadowDisc.position.y = -heightAbove + 0.03;
    const shadowScale = carActive ? 1.85 : Math.max(0.35, 1 - heightAbove * 0.1);
    this.runnerRig.shadowDisc.scale.setScalar(shadowScale);

    if (this.gltfRunner) {
      this.gltfRunner.root.visible = !carActive;
      if (!carActive) {
        this.gltfRunner.root.position.set(0, 0, 0);
        this.gltfRunner.root.rotation.set(0, 0, 0);
        this.gltfRunner.root.scale.set(1, 1, 1);

        const pose: RunnerActionPose = jetpackActive
          ? 'jetpack'
          : isRolling
            ? 'roll'
            : isBoardActive
              ? 'board'
              : !this.isGrounded
                ? 'jump'
                : 'run';
        const rollProgress = isRolling
          ? THREE.MathUtils.clamp(1 - this.rollTimer / 0.65, 0, 1)
          : 0;

        this.gltfRunner.updatePose(pose, delta, elapsed, rollProgress, lateralVel);
        if (isBoardActive) {
          this.runnerRig.hoverboard.rotation.z = THREE.MathUtils.clamp(
            -lateralVel * 0.04,
            -0.32,
            0.32,
          );
        }
      }
    }

    if (this.gltfCar) {
      this.gltfCar.root.visible = carActive;
      if (carActive) {
        this.gltfCar.root.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.028, -0.22, 0.22);
        this.gltfCar.root.rotation.y = THREE.MathUtils.clamp(-lateralVel * 0.02, -0.18, 0.18);
        for (const w of this.gltfCar.wheels) {
          w.rotation.x -= delta * this.forwardSpeed * 0.9;
        }
        this.gltfCar.nitroFlames.scale.z = 0.9 + Math.sin(elapsed * 45) * 0.28;
      }
    }

    if (carActive) {
      this.runnerRig.carMesh.root.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.25, 0.25);
      this.runnerRig.carMesh.root.rotation.y = THREE.MathUtils.clamp(-lateralVel * 0.02, -0.18, 0.18);
      for (const w of this.runnerRig.carMesh.wheels) {
        w.rotation.x -= delta * this.forwardSpeed * 0.9;
      }
      this.runnerRig.carMesh.nitroFlames.scale.z = 0.85 + Math.sin(elapsed * 45) * 0.28;
    } else if (!this.gltfRunner) {
      this.runnerRig.bodyPivot.rotation.z = leanZ;

      if (jetpackActive) {
        this.runnerRig.bodyPivot.position.y = 0.92;
        this.runnerRig.bodyPivot.scale.set(1, 1, 1);
        this.runnerRig.bodyPivot.rotation.x = -0.32;
        this.runnerRig.leftArmPivot.rotation.x = -0.5;
        this.runnerRig.rightArmPivot.rotation.x = -0.5;
        this.runnerRig.leftLegPivot.rotation.x = 0.25;
        this.runnerRig.rightLegPivot.rotation.x = 0.45;
      } else if (isRolling) {
        const rollProgress = THREE.MathUtils.clamp(1 - this.rollTimer / 0.65, 0, 1);
        this.runnerRig.bodyPivot.position.y = 0.56;
        this.runnerRig.bodyPivot.scale.set(1.04, 0.72, 1.04);
        this.runnerRig.bodyPivot.rotation.x = -rollProgress * Math.PI * 2;
        this.runnerRig.leftArmPivot.rotation.x = -0.9;
        this.runnerRig.rightArmPivot.rotation.x = -0.9;
        this.runnerRig.leftLegPivot.rotation.x = 1.1;
        this.runnerRig.rightLegPivot.rotation.x = 1.1;
      } else if (isBoardActive) {
        this.runnerRig.bodyPivot.position.y = 1.08 + Math.sin(elapsed * 8) * 0.04;
        this.runnerRig.bodyPivot.scale.set(1, 1, 1);
        this.runnerRig.bodyPivot.rotation.y = 0.55;
        this.runnerRig.bodyPivot.rotation.x = -0.1;
        this.runnerRig.leftArmPivot.rotation.x = -0.2;
        this.runnerRig.rightArmPivot.rotation.x = 0.2;
        this.runnerRig.leftLegPivot.rotation.x = -0.18;
        this.runnerRig.rightLegPivot.rotation.x = 0.18;
        this.runnerRig.hoverboard.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.04, -0.32, 0.32);
      } else if (!this.isGrounded) {
        this.runnerRig.bodyPivot.position.y = 0.92;
        this.runnerRig.bodyPivot.scale.set(1, 1, 1);
        this.runnerRig.bodyPivot.rotation.y = 0;
        this.runnerRig.bodyPivot.rotation.x = -0.15;
        this.runnerRig.leftArmPivot.rotation.x = -2.2;
        this.runnerRig.rightArmPivot.rotation.x = -2.0;
        this.runnerRig.leftLegPivot.rotation.x = 0.65;
        this.runnerRig.rightLegPivot.rotation.x = -0.35;
      } else {
        const swing = Math.sin(this.runAnimPhase);
        this.runnerRig.bodyPivot.position.y = 0.92 + Math.abs(swing) * 0.08;
        this.runnerRig.bodyPivot.scale.set(1, 1, 1);
        this.runnerRig.bodyPivot.rotation.y = 0;
        this.runnerRig.bodyPivot.rotation.x = -0.12;
        this.runnerRig.leftArmPivot.rotation.x = swing * 1.15;
        this.runnerRig.rightArmPivot.rotation.x = -swing * 1.15;
        this.runnerRig.leftLegPivot.rotation.x = -swing * 1.2;
        this.runnerRig.rightLegPivot.rotation.x = swing * 1.2;
      }
    }

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - delta * 2.2);
    }
    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.7 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.7 : 0;

    const targetCamX = this.playerX * 0.62 + shakeX;
    const targetCamY =
      this.playerY * 0.88 + (carActive ? 3.5 : jetpackActive ? 3.85 : 4.35) + shakeY;
    const targetCamZ = carActive ? 7.8 : jetpackActive ? 7.5 : 6.8;
    const baseFov = this.settings.fov || 75;
    const targetFov = carActive
      ? Math.min(98, baseFov + 10)
      : jetpackActive
        ? Math.min(94, baseFov + 6)
        : Math.max(56, baseFov - 10 + (this.forwardSpeed - 12.5) * 0.34);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 9, delta);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 8, delta);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 8, delta);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, delta);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(
      this.playerX * 0.45,
      this.playerY + (carActive ? 1.1 : jetpackActive ? 1.05 : 1.55),
      -14,
    );

    this.hudAccumulator += delta;
    if (this.hudAccumulator >= 0.065) {
      this.hudAccumulator = 0;
      this.emitHUD();
    }
  }

  private emitHUD(): void {
    const activePowerUps: ActivePowerUpTimer[] = [];
    for (const type of ['car', 'magnet', 'jetpack', 'sneakers', 'multiplier'] as PowerUpType[]) {
      const entry = this.powerUpTimers[type];
      if (entry.remaining > 0) {
        activePowerUps.push({
          type,
          remaining: entry.remaining,
          duration: entry.duration,
        });
      }
    }

    this.callbacks.onHUDUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      runCoins: this.runCoins,
      speedMultiplier: Number((this.forwardSpeed / 21).toFixed(1)),
      scoreMultiplier: this.powerUpTimers.multiplier.remaining > 0 ? 2 : 1,
      activePowerUps,
      hoverboardRemaining: this.hoverboardRemaining,
      hoverboardDuration: HOVERBOARD_DURATION,
      isCarMode: this.powerUpTimers.car.remaining > 0,
      carTakedowns: this.carTakedowns,
      revivesUsed: this.revivesUsed,
      invulnRemaining: this.invulnTimer,
      speedKmh: Math.round(
        this.forwardSpeed * (this.powerUpTimers.car.remaining > 0 ? 7.6 : 2.1),
      ),
      webglError: this.webglError,
      isNewRecord: this.isNewRecord,
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.08);
      const elapsed = this.clock.elapsedTime;

      if (this.phase === 'menu') {
        this.tickMenu(delta, elapsed);
      } else if (this.phase === 'playing') {
        this.tickPlaying(delta, elapsed);
      }

      this.updateSparks(delta);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 0);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleResize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (!this.isSoftwareGl) {
      const cap =
        this.settings.graphicsQuality === 'high'
          ? 2
          : this.settings.graphicsQuality === 'balanced'
            ? 1.5
            : 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.rigGeneration++;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);
      this.renderer.domElement.remove();
    }
    this.gltfRunner?.dispose();
    this.gltfCar?.dispose();
    this.runnerRig?.dispose();
    this.textures?.dispose();
    this.sharedDisposables.forEach((d) => d.dispose());
    this.renderer?.dispose();
  }
}
