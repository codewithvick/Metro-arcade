import {
  ArrowLeft,
  Coins,
  Flame,
  Gauge,
  Play,
  RotateCcw,
  Shield,
  Trophy,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildCyberCar, type CyberCarRig} from '../game/models';
import {CAR_STYLES, SKY_THEME_CONFIG} from '../game/skins';
import {soundFX} from '../game/sound';
import {createProceduralTextures} from '../game/textures';
import type {GameSettings} from '../game/types';

interface ApexNitro8Props {
  bestScore: number;
  coins: number;
  unlockedCars: string[];
  selectedCarId: string;
  settings: GameSettings;
  onSelectOrBuyCar: (carId: string) => void;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

interface TrafficCar {
  x: number;
  z: number;
  speed: number;
  nearMissed: boolean;
  flying: boolean;
  vx: number;
  vy: number;
  rotSpeed: number;
  mesh: THREE.Group;
}

interface RoadObject {
  kind: 'ramp' | 'nitro' | 'coin';
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
}

const ROAD_LANES = [-4.2, -1.4, 1.4, 4.2];

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3600; i++) {
    const x = (i * 67) % 512;
    const y = (i * 193) % 512;
    const v = 18 + (i % 20);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer shoulder lines
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);

  // Center double amber line
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(248, 0, 5, 512);
  ctx.fillRect(259, 0, 5, 512);

  // Dashed lane lines
  ctx.fillStyle = '#e2e8f0';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(132, y, 6, 32);
    ctx.fillRect(374, y, 6, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

export function ApexNitro8({
  bestScore,
  coins,
  unlockedCars,
  selectedCarId,
  settings,
  onSelectOrBuyCar,
  onFinishRun,
  onExit,
}: ApexNitro8Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({
    kmh: 180,
    nitro: 100,
    shields: 3,
    score: 0,
    runCoins: 0,
    takedowns: 0,
    stunts: 0,
    eventText: '',
  });

  const keysRef = useRef({left: false, right: false, nitro: false, brake: false});
  const phaseRef = useRef<'menu' | 'playing' | 'gameover'>('menu');
  const selectedCarRef = useRef(selectedCarId);
  const settingsRef = useRef(settings);
  const startTriggerRef = useRef<(() => void) | null>(null);
  const rebuildCarRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    selectedCarRef.current = selectedCarId;
    rebuildCarRef.current?.();
  }, [selectedCarId]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.nitro = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.brake = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.nitro = false;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.brake = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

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

    const theme = SKY_THEME_CONFIG[settingsRef.current.skyTheme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.skyHex);
    scene.fog = new THREE.FogExp2(theme.skyHex, 0.0095);

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.2, 240);
    camera.position.set(0, 3.3, 7.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(theme.hemiSky, 0x0f172a, 0.85));
    const dirLight = new THREE.DirectionalLight(theme.keyColor, 1.9);
    dirLight.position.set(16, 28, 12);
    dirLight.castShadow = !isSoftwareGl;
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(theme.rimColor, 0.9);
    rimLight.position.set(-14, 10, -20);
    scene.add(rimLight);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const roadTex = track(createRoadTexture(maxAniso));
    const procTextures = createProceduralTextures(maxAniso);

    // Highway Segment Pool (12m wide asphalt + guardrails + skyline)
    const segLength = 28;
    const segCount = 8;
    const segments: THREE.Group[] = [];
    const roadMat = track(new THREE.MeshStandardMaterial({map: roadTex, roughness: 0.42, metalness: 0.2}));
    const railMat = track(new THREE.MeshStandardMaterial({color: 0x64748b, roughness: 0.35, metalness: 0.75}));
    const pylonGlowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
    const facadeMats = [
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeA, roughness: 0.7})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeB, roughness: 0.65})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeC, roughness: 0.68})),
    ];

    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Group();
      const asphalt = new THREE.Mesh(track(new THREE.PlaneGeometry(12.2, segLength)), roadMat);
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.receiveShadow = true;
      seg.add(asphalt);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.75, segLength)), railMat);
        rail.position.set(side * 6.3, 0.375, 0);
        seg.add(rail);

        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 4.5, 0.18)), railMat);
        pylon.position.set(side * 6.6, 2.25, 0);
        seg.add(pylon);

        const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.12, 0.22)), pylonGlowMat);
        lamp.position.set(side * 6.0, 4.5, 0);
        seg.add(lamp);

        const h = 16 + ((i + (side > 0 ? 3 : 0)) % 4) * 6;
        const bldg = new THREE.Mesh(
          track(new THREE.BoxGeometry(8, h, segLength * 0.9)),
          facadeMats[(i + (side > 0 ? 1 : 0)) % 3],
        );
        bldg.position.set(side * 14.5, h / 2, 0);
        seg.add(bldg);
      }

      seg.position.z = 12 - i * segLength;
      scene.add(seg);
      segments.push(seg);
    }

    // Player Car Rig
    let playerCar: CyberCarRig | null = null;
    let carDisposables: Array<{dispose: () => void}> = [];

    const buildPlayer = () => {
      if (playerCar) {
        scene.remove(playerCar.root);
        carDisposables.forEach((d) => d.dispose());
        carDisposables = [];
      }
      const style = CAR_STYLES.find((c) => c.id === selectedCarRef.current) || CAR_STYLES[0];
      playerCar = buildCyberCar(style, (item) => {
        carDisposables.push(item);
        return item;
      });
      scene.add(playerCar.root);
    };
    buildPlayer();
    rebuildCarRef.current = buildPlayer;

    // Entities
    let traffic: TrafficCar[] = [];
    let roadObjects: RoadObject[] = [];
    let nextSpawnZ = -48;

    let playerX = 0;
    let playerY = 0;
    let playerVy = 0;
    let barrelRollAngle = 0;
    let isAirborne = false;
    let speed = 52; // internal units/s (~210 km/h)
    let nitro = 100;
    let shields = 3;
    let score = 0;
    let runCoins = 0;
    let takedowns = 0;
    let stunts = 0;
    let invuln = 0;
    let shake = 0;
    let eventText = '';
    let eventTimer = 0;
    let hudTick = 0;

    const clearEntities = () => {
      traffic.forEach((t) => scene.remove(t.mesh));
      roadObjects.forEach((o) => scene.remove(o.mesh));
      traffic = [];
      roadObjects = [];
    };

    const spawnWave = () => {
      const openLane = Math.floor(Math.random() * 4);
      const trafficColors = [0x64748b, 0x3b82f6, 0x10b981, 0xf97316, 0xa855f7];

      for (let lane = 0; lane < 4; lane++) {
        const x = ROAD_LANES[lane];
        if (lane === openLane) {
          const r = Math.random();
          if (r < 0.32) {
            // Spawn Jump Ramp!
            const rampGroup = new THREE.Group();
            const rampMat = track(new THREE.MeshStandardMaterial({color: 0xf59e0b, roughness: 0.3, metalness: 0.7}));
            const deck = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.25, 5.2)), rampMat);
            deck.rotation.x = 0.24;
            deck.position.y = 0.65;
            rampGroup.add(deck);
            const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.08, 4.8)), pylonGlowMat);
            strip.rotation.x = 0.24;
            strip.position.y = 0.8;
            rampGroup.add(strip);
            rampGroup.position.set(x, 0, nextSpawnZ);
            scene.add(rampGroup);
            roadObjects.push({kind: 'ramp', x, y: 0, z: nextSpawnZ, mesh: rampGroup});
          } else if (r < 0.65) {
            // Spawn Nitro Bottle
            const nGroup = new THREE.Group();
            const bottle = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 12)),
              track(new THREE.MeshStandardMaterial({color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.8, roughness: 0.2})),
            );
            bottle.position.y = 0.8;
            nGroup.add(bottle);
            nGroup.position.set(x, 0, nextSpawnZ);
            scene.add(nGroup);
            roadObjects.push({kind: 'nitro', x, y: 0.8, z: nextSpawnZ, mesh: nGroup});
          } else {
            // Spawn Coin
            const cGroup = new THREE.Group();
            const coin = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16)),
              track(new THREE.MeshStandardMaterial({color: 0xfbbf24, metalness: 0.9, roughness: 0.18})),
            );
            coin.rotation.x = Math.PI / 2;
            coin.position.y = 0.8;
            cGroup.add(coin);
            cGroup.position.set(x, 0, nextSpawnZ);
            scene.add(cGroup);
            roadObjects.push({kind: 'coin', x, y: 0.8, z: nextSpawnZ, mesh: cGroup});
          }
          continue;
        }

        if (Math.random() < 0.58) {
          // Spawn AI Traffic Sedan
          const tGroup = new THREE.Group();
          const col = trafficColors[Math.floor(Math.random() * trafficColors.length)];
          const bodyMat = track(new THREE.MeshStandardMaterial({color: col, metalness: 0.6, roughness: 0.28}));
          const darkMat = track(new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.4}));
          const tailMat = track(new THREE.MeshBasicMaterial({color: 0xef4444}));

          const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.65, 4.1)), bodyMat);
          chassis.position.y = 0.58;
          chassis.castShadow = true;
          tGroup.add(chassis);

          const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.5, 2.0)), darkMat);
          cabin.position.y = 1.12;
          tGroup.add(cabin);

          const tail = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.14, 0.1)), tailMat);
          tail.position.set(0, 0.68, 2.06);
          tGroup.add(tail);

          tGroup.position.set(x, 0, nextSpawnZ);
          scene.add(tGroup);
          traffic.push({
            x,
            z: nextSpawnZ,
            speed: 22 + Math.random() * 14,
            nearMissed: false,
            flying: false,
            vx: 0,
            vy: 0,
            rotSpeed: 0,
            mesh: tGroup,
          });
        }
      }
      nextSpawnZ -= 32;
    };

    const startRun = () => {
      clearEntities();
      playerX = 0;
      playerY = 0;
      playerVy = 0;
      barrelRollAngle = 0;
      isAirborne = false;
      speed = 50;
      nitro = 100;
      shields = 3;
      score = 0;
      runCoins = 0;
      takedowns = 0;
      stunts = 0;
      invuln = 0;
      shake = 0;
      nextSpawnZ = -48;
      eventText = '';
      while (nextSpawnZ > -170) spawnWave();
      setPhase('playing');
      soundFX.playCarRev();
    };
    startTriggerRef.current = startRun;

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const setEvent = (msg: string) => {
      eventText = msg;
      eventTimer = 1.4;
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (phaseRef.current === 'menu') {
        if (playerCar) {
          playerCar.root.position.set(0, 0, 0);
          playerCar.root.rotation.set(0, elapsed * 0.45, 0);
          playerCar.nitroFlames.visible = false;
        }
        camera.position.set(0, 2.3, 5.8);
        camera.fov = 52;
        camera.updateProjectionMatrix();
        camera.lookAt(0, 0.75, 0);
      } else if (phaseRef.current === 'playing' && playerCar) {
        const k = keysRef.current;
        const boosting = k.nitro && nitro > 2;
        if (boosting) {
          nitro = Math.max(0, nitro - delta * 26);
        } else {
          nitro = Math.min(100, nitro + delta * 6);
        }

        const targetSpeed = boosting ? 92 : k.brake ? 36 : Math.min(72, 50 + score * 0.0015);
        speed = THREE.MathUtils.damp(speed, targetSpeed, 4.5, delta);

        const steerInput = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        const prevX = playerX;
        playerX = THREE.MathUtils.clamp(playerX + steerInput * delta * 12.5, -5.0, 5.0);
        const latVel = (playerX - prevX) / Math.max(delta, 0.001);

        // Air physics & barrel roll
        if (isAirborne) {
          playerVy -= 26 * delta;
          playerY += playerVy * delta;
          barrelRollAngle += delta * 9.5;
          if (playerY <= 0) {
            playerY = 0;
            playerVy = 0;
            isAirborne = false;
            barrelRollAngle = 0;
            shake = 0.3;
          }
        }

        if (invuln > 0) invuln = Math.max(0, invuln - delta);
        if (shake > 0) shake = Math.max(0, shake - delta * 2.5);
        if (eventTimer > 0) {
          eventTimer -= delta;
          if (eventTimer <= 0) eventText = '';
        }

        const dMove = speed * delta;
        score += dMove * (boosting ? 2.2 : 1.1);

        for (const seg of segments) {
          seg.position.z += dMove;
          if (seg.position.z > segLength + 4) seg.position.z -= segCount * segLength;
        }

        nextSpawnZ += dMove;
        while (nextSpawnZ > -170) spawnWave();

        // Update road objects
        for (let i = roadObjects.length - 1; i >= 0; i--) {
          const obj = roadObjects[i];
          obj.z += dMove;
          obj.mesh.position.z = obj.z;
          if (obj.kind !== 'ramp') obj.mesh.rotation.y += delta * 3;

          if (obj.z > 14) {
            scene.remove(obj.mesh);
            roadObjects.splice(i, 1);
            continue;
          }

          if (Math.abs(obj.x - playerX) < 1.55 && Math.abs(obj.z) < 2.2 && playerY < 1.6) {
            if (obj.kind === 'ramp' && !isAirborne) {
              isAirborne = true;
              playerVy = 12.5;
              stunts += 1;
              score += 400;
              nitro = Math.min(100, nitro + 25);
              setEvent('AIR STUNT +400');
              soundFX.playJump();
            } else if (obj.kind === 'nitro') {
              nitro = Math.min(100, nitro + 40);
              score += 120;
              setEvent('NITRO REFILL');
              soundFX.playPowerUp();
              scene.remove(obj.mesh);
              roadObjects.splice(i, 1);
            } else if (obj.kind === 'coin') {
              runCoins += 2;
              score += 50;
              soundFX.playCoin();
              scene.remove(obj.mesh);
              roadObjects.splice(i, 1);
            }
          }
        }

        // Update AI Traffic & Takedowns
        for (let i = traffic.length - 1; i >= 0; i--) {
          const t = traffic[i];
          if (t.flying) {
            t.x += t.vx * delta;
            t.vy -= 28 * delta;
            t.mesh.position.x = t.x;
            t.mesh.position.y = Math.max(0, t.mesh.position.y + t.vy * delta);
            t.mesh.position.z += dMove * 0.4;
            t.mesh.rotation.x += t.rotSpeed * delta;
            t.mesh.rotation.z += t.rotSpeed * delta;
            if (t.mesh.position.z > 18) {
              scene.remove(t.mesh);
              traffic.splice(i, 1);
            }
            continue;
          }

          t.z += (speed - t.speed) * delta;
          t.mesh.position.z = t.z;

          if (t.z > 16) {
            scene.remove(t.mesh);
            traffic.splice(i, 1);
            continue;
          }

          const dx = Math.abs(t.x - playerX);
          const dz = Math.abs(t.z);

          // Near miss check
          if (!t.nearMissed && dz < 2.2 && dx >= 1.85 && dx < 3.1 && playerY < 1.5) {
            t.nearMissed = true;
            score += 100;
            nitro = Math.min(100, nitro + 12);
            setEvent('NEAR MISS +100');
            soundFX.playTone(680, 0.1, 'triangle');
          }

          // Collision check
          if (dx < 1.75 && dz < 3.7 && playerY < 1.4) {
            if (boosting) {
              // TAKEDOWN!
              t.flying = true;
              t.vx = (t.x >= playerX ? 1 : -1) * 14;
              t.vy = 14;
              t.rotSpeed = 7;
              takedowns += 1;
              score += 250;
              runCoins += 3;
              shake = 0.55;
              setEvent('TAKEDOWN +250');
              soundFX.playShieldBreak();
            } else if (invuln <= 0) {
              shields -= 1;
              invuln = 1.6;
              shake = 0.8;
              speed = Math.max(30, speed * 0.6);
              setEvent('HULL IMPACT');
              soundFX.playCrash();
              scene.remove(t.mesh);
              traffic.splice(i, 1);
              if (shields <= 0) {
                phaseRef.current = 'gameover';
                setPhase('gameover');
                onFinishRun(Math.floor(score), runCoins);
                break;
              }
            }
          }
        }

        // Update Player Car transform
        playerCar.root.position.set(playerX, playerY, 0);
        playerCar.root.visible = invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0;
        playerCar.root.rotation.z = isAirborne
          ? barrelRollAngle
          : THREE.MathUtils.clamp(-latVel * 0.02, -0.18, 0.18);
        playerCar.root.rotation.y = THREE.MathUtils.clamp(-latVel * 0.022, -0.22, 0.22);
        playerCar.nitroFlames.visible = boosting;
        if (boosting) {
          playerCar.nitroFlames.scale.z = 0.9 + Math.sin(elapsed * 45) * 0.35;
        }
        for (const w of playerCar.wheels) {
          w.rotation.x -= delta * speed * 0.85;
        }

        // Dynamic Chase Camera
        const sX = settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        const sY = settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.72 + sX, 9, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 3.2 + playerY * 0.65 + sY, 8, delta);
        camera.position.z = boosting ? 7.9 : 7.0;
        camera.fov = THREE.MathUtils.damp(camera.fov, boosting ? 78 : 60 + (speed - 45) * 0.25, 5, delta);
        camera.updateProjectionMatrix();
        camera.lookAt(playerX * 0.45, playerY + 0.95, -14);

        hudTick += delta;
        if (hudTick >= 0.06) {
          hudTick = 0;
          setHud({
            kmh: Math.round(speed * 4.1),
            nitro: Math.round(nitro),
            shields,
            score: Math.floor(score),
            runCoins,
            takedowns,
            stunts,
            eventText,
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
      window.removeEventListener('resize', onResize);
      renderer.domElement.remove();
      carDisposables.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
      procTextures.dispose();
      renderer.dispose();
    };
  }, [onFinishRun]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1020] text-slate-100">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between p-4">
        <button
          type="button"
          onClick={onExit}
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Arcade Hub
        </button>

        {phase === 'playing' && (
          <div className="flex items-center gap-4 rounded-lg bg-[#0b1020]/90 border border-slate-700 px-4 py-2">
            <div className="flex items-center gap-1.5 font-display text-lg font-bold text-white tabular-nums">
              <Gauge className="w-4 h-4 text-cyan-400" />
              <span>{hud.kmh} KM/H</span>
            </div>
            <span aria-hidden="true" className="text-slate-700">|</span>
            <div className="font-display text-lg font-bold text-amber-400 tabular-nums">
              {hud.score.toLocaleString()}
            </div>
            <span aria-hidden="true" className="text-slate-700">|</span>
            <div className="flex items-center gap-1 text-sm font-bold text-cyan-300 tabular-nums">
              <Shield className="w-4 h-4" />
              <span>{hud.shields}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 rounded-lg bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-semibold tabular-nums">
          <span className="flex items-center gap-1 text-slate-200">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            {bestScore.toLocaleString()}
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <Coins className="w-3.5 h-3.5" />
            {coins.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Live Event Callout */}
      {phase === 'playing' && hud.eventText && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20 font-display text-xl font-bold tracking-wider text-amber-300">
          {hud.eventText}
        </div>
      )}

      {/* Playing Nitro Gauge & Touch Controls */}
      {phase === 'playing' && (
        <>
          <div className="pointer-events-none fixed bottom-5 left-5 z-20 w-52 rounded-lg bg-[#0b1020]/90 border border-slate-700 p-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Flame className="w-4 h-4" />
                NITRO BOOST
              </span>
              <span className="tabular-nums text-white">{hud.nitro}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-xs bg-slate-800 overflow-hidden">
              <div className="h-full bg-cyan-400" style={{width: `${hud.nitro}%`}} />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>Takedowns: {hud.takedowns}</span>
              <span>Stunts: {hud.stunts}</span>
            </div>
          </div>

          {/* Touch & Click Steering Pad */}
          <div className="pointer-events-auto fixed bottom-5 right-5 z-20 flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="w-12 h-12 rounded-lg bg-slate-900/90 border border-slate-700 font-display font-bold text-white active:bg-slate-700 cursor-pointer"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.nitro = true)}
              onPointerUp={() => (keysRef.current.nitro = false)}
              onPointerLeave={() => (keysRef.current.nitro = false)}
              className="px-4 h-12 rounded-lg bg-cyan-500 hover:bg-cyan-400 font-display text-xs font-bold text-slate-950 cursor-pointer"
            >
              NITRO
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="w-12 h-12 rounded-lg bg-slate-900/90 border border-slate-700 font-display font-bold text-white active:bg-slate-700 cursor-pointer"
            >
              ▶
            </button>
          </div>
        </>
      )}

      {/* Garage Menu */}
      {phase === 'menu' && (
        <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-3xl rounded-xl bg-[#0b1020]/94 border border-slate-700 p-4 sm:p-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Apex Nitro 8</h2>
              <p className="text-xs text-slate-400">
                A / D or Arrows to Steer · Space / Shift for Nitro Takedowns & Air Ramps
              </p>
            </div>
            <button
              type="button"
              onClick={() => startTriggerRef.current?.()}
              className="flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Launch Race
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CAR_STYLES.map((car) => {
              const owned = unlockedCars.includes(car.id);
              const active = selectedCarId === car.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectOrBuyCar(car.id)}
                  className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-amber-400'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-4 h-3 rounded-xs" style={{backgroundColor: car.bodyColor}} />
                    <span className="w-4 h-3 rounded-xs" style={{backgroundColor: car.accentColor}} />
                  </div>
                  <div className="mt-1.5 font-display text-sm font-bold text-white">{car.name}</div>
                  <div className="mt-1 text-[11px] font-semibold tabular-nums">
                    {active ? (
                      <span className="text-amber-400">Selected</span>
                    ) : owned ? (
                      <span className="text-cyan-300">Owned</span>
                    ) : (
                      <span className={coins >= car.cost ? 'text-amber-300' : 'text-slate-500'}>
                        {car.cost} Coins
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Race Finished</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-800 py-4">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Takedowns</div>
                <div className="font-display text-xl font-bold text-cyan-300 tabular-nums">
                  {hud.takedowns}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coins</div>
                <div className="font-display text-xl font-bold text-amber-300 tabular-nums">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => startTriggerRef.current?.()}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Race Again
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="flex-1 rounded-lg bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Garage
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
