import {
  ArrowLeft,
  Car,
  Check,
  Coins,
  Crosshair,
  Flame,
  KeyRound,
  Lock,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {attachShowcaseEnvironment, buildContactShadowMesh} from '../game/environment';
import {
  createGltfCarInstance,
  createGltfRunnerInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type GltfRunnerInstance,
} from '../game/gltfAssets';
import {buildHoverboardMesh} from '../game/models';
import {buildCoastalParadiseStage} from '../game/scenery';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  HOVERBOARD_PACK_COST,
  HOVERBOARD_STYLES,
  KEY_PACK_AMOUNT,
  KEY_PACK_COST,
  MAX_UPGRADE_LEVEL,
  POWERUP_METADATA,
  WEAPON_DEFINITIONS,
  getPowerUpDuration,
  getUpgradeCost,
} from '../game/skins';
import type {PlayerProgress, PowerUpType, WeaponId} from '../game/types';
import {buildWeaponViewModel} from '../game/weapons3d';

type ArmoryTab = 'cars' | 'runners' | 'weapons' | 'boards';

interface ArmoryViewProps {
  progress: PlayerProgress;
  onSelectOrBuySkin: (skinId: string) => void;
  onSelectOrBuyCar: (carId: string) => void;
  onSelectOrBuyBoard: (boardId: string) => void;
  onBuyHoverboardPack: () => void;
  onBuyKeyPack?: () => void;
  onUpgradePowerUp: (type: PowerUpType) => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onUpgradeWeapon: (weaponId: WeaponId) => void;
  onLaunchRunner: () => void;
  onExit: () => void;
}

interface FireParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const HERO_TEXT_SHADOW =
  '[text-shadow:0_2px_16px_rgba(0,0,0,0.72),0_1px_4px_rgba(0,0,0,0.85)]';

export function ArmoryView({
  progress,
  onSelectOrBuySkin,
  onSelectOrBuyCar,
  onSelectOrBuyBoard,
  onBuyHoverboardPack,
  onBuyKeyPack,
  onUpgradePowerUp,
  onSelectWeapon,
  onUpgradeWeapon,
  onLaunchRunner,
  onExit,
}: ArmoryViewProps) {
  const [tab, setTab] = useState<ArmoryTab>('cars');
  const [previewSkinId, setPreviewSkinId] = useState<string>(progress.selectedSkinId);
  const [previewCarId, setPreviewCarId] = useState<string>(progress.selectedCarId);
  const [previewWeaponId, setPreviewWeaponId] = useState<WeaponId>(progress.selectedWeaponId);
  const [previewBoardId, setPreviewBoardId] = useState<string>(progress.selectedBoardId);
  const [testNitro, setTestNitro] = useState<boolean>(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{active: boolean; lastX: number}>({active: false, lastX: 0});
  // Local car nose is -Z: Math.PI - 0.56 presents the aggressive front 3/4 view immediately
  const manualYawRef = useRef<number>(Math.PI - 0.56);
  const testNitroRef = useRef<boolean>(false);

  useEffect(() => {
    testNitroRef.current = testNitro;
  }, [testNitro]);

  // Reset starting yaw nicely when switching categories so cars face front 3/4 and runners face viewer
  useEffect(() => {
    if (tab === 'cars') {
      manualYawRef.current = Math.PI - 0.56;
    } else if (tab === 'runners') {
      manualYawRef.current = 0.28;
    } else {
      manualYawRef.current = -0.35;
    }
  }, [tab]);

  const previewSkin =
    CHARACTER_SKINS.find((s) => s.id === previewSkinId) || CHARACTER_SKINS[0];
  const previewCar = CAR_STYLES.find((c) => c.id === previewCarId) || CAR_STYLES[0];
  const previewWeapon =
    WEAPON_DEFINITIONS.find((w) => w.id === previewWeaponId) || WEAPON_DEFINITIONS[0];
  const previewBoard =
    HOVERBOARD_STYLES.find((b) => b.id === previewBoardId) || HOVERBOARD_STYLES[0];

  // Full-Viewport Sunlit Coastal 3D Showroom Showcase
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    preloadOfflineModels();

    const isSoftwareGl = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const isMobileViewport = container.clientWidth < 768;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileViewport,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    setWebglUnavailable(false);
    setContextLost(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcbe9fa);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      300,
    );

    const getTurntableOffsetX = () => {
      const w = container.clientWidth;
      if (w >= 1280) return -1.55;
      if (w >= 1024) return -1.25;
      return 0;
    };

    const positionCamera = () => {
      const w = container.clientWidth;
      const isNarrow = w < 1024;
      const ox = getTurntableOffsetX();

      if (tab === 'cars') {
        const isTank = previewCar.modelId === 'tank';
        const isKeke = previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo';
        const distScale = isNarrow ? 1.15 : 1.0;
        const camY = isTank ? 1.85 : isKeke ? 1.56 : 1.34;
        const camZ = (isTank ? 8.8 : isKeke ? 7.2 : 7.05) * distScale;
        const camX = ox + (isTank ? 3.5 : 3.05) * distScale;
        camera.position.set(camX, camY, camZ);
        camera.lookAt(ox + (isNarrow ? 0 : 0.2), isNarrow ? 0.15 : 0.45, 0);
      } else if (tab === 'weapons') {
        camera.position.set(ox + 1.05, 1.35, isNarrow ? 4.4 : 4.0);
        camera.lookAt(ox, isNarrow ? 0.85 : 1.02, 0);
      } else if (tab === 'boards') {
        camera.position.set(ox + 0.9, 1.55, isNarrow ? 4.4 : 4.05);
        camera.lookAt(ox, isNarrow ? 0.65 : 0.85, 0);
      } else {
        camera.position.set(ox + 0.5, 1.65, isNarrow ? 4.9 : 4.45);
        camera.lookAt(ox, isNarrow ? 0.72 : 0.96, 0);
      }
    };
    positionCamera();

    const dprCap = isSoftwareGl ? 1 : isMobileViewport ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    let disposed = false;
    let pageHidden = document.hidden;
    const onVisibilityChange = () => {
      pageHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const envHandle = attachShowcaseEnvironment(renderer, scene, () => disposed);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const stageVariant =
      tab === 'weapons' ? 'tactical' : tab === 'runners' ? 'urban' : 'circuit';
    const coastal = buildCoastalParadiseStage(scene, track, 0xfacc15, maxAnisotropy, stageVariant);

    scene.add(new THREE.HemisphereLight(0x93d4ff, 0xc8a46e, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff5e0, 2.85);
    keyLight.position.set(12, 13, 10);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      const shadowSize = isMobileViewport ? 1024 : 2048;
      keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -5.5;
      keyLight.shadow.bias = -0.0003;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 2.6;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60b8ff, 1.0);
    rimLight.position.set(-9, 5, -7);
    scene.add(rimLight);

    const turntable = new THREE.Group();
    turntable.position.set(getTurntableOffsetX(), 0, 0);
    turntable.rotation.y = manualYawRef.current;
    keyLight.target = turntable;
    scene.add(turntable);

    // Optional Nitro Flame Particle Preview
    const fireParticles: FireParticle[] = [];
    if (tab === 'cars') {
      const pGeo = track(new THREE.BoxGeometry(0.12, 0.12, 0.22));
      const colors = [0x38bdf8, 0x0ea5e9, 0xf97316, 0xfacc15];
      for (let i = 0; i < 16; i++) {
        const pMat = track(
          new THREE.MeshBasicMaterial({
            color: colors[i % colors.length],
            transparent: true,
            opacity: 0.85,
          }),
        );
        const mesh = new THREE.Mesh(pGeo, pMat);
        mesh.visible = false;
        turntable.add(mesh);
        fireParticles.push({mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4});
      }
    }

    let runnerInst: GltfRunnerInstance | null = null;
    let carInst: GltfCarInstance | null = null;
    let hoverBoardGroup: THREE.Group | null = null;
    let weaponGroup: THREE.Group | null = null;

    if (tab === 'cars') {
      createGltfCarInstance(previewCar)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          carInst = inst;
          inst.nitroFlames.visible = testNitroRef.current;
          turntable.add(inst.root);
          const shadowW =
            previewCar.modelId === 'tank'
              ? 3.8
              : previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo'
                ? 2.2
                : 3.0;
          const shadowL =
            previewCar.modelId === 'tank'
              ? 6.4
              : previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo'
                ? 3.9
                : 5.55;
          turntable.add(buildContactShadowMesh(track, shadowW, shadowL, 0.65));
        })
        .catch(() => {});
    } else if (tab === 'weapons') {
      const wRig = buildWeaponViewModel(previewWeapon.id, track, false);
      const wScale =
        previewWeapon.id === 'lr50-rail' ? 1.95 : previewWeapon.id === 'vx9-smg' ? 2.4 : 2.18;
      wRig.root.scale.setScalar(wScale);
      wRig.root.position.set(0, 1.06, 0);
      wRig.root.rotation.y = Math.PI * 0.44;
      weaponGroup = wRig.root;
      turntable.add(wRig.root);
    } else if (tab === 'boards') {
      const hb = buildHoverboardMesh(previewBoard, track);
      hb.scale.setScalar(1.45);
      hb.position.y = 0.85;
      hb.rotation.x = 0.22;
      hoverBoardGroup = hb;
      turntable.add(hb);
    } else {
      createGltfRunnerInstance(previewSkin)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          runnerInst = inst;
          turntable.add(inst.root);
          turntable.add(buildContactShadowMesh(track, 1.2, 1.2, 0.5));
        })
        .catch(() => {});
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      turntable.position.x = getTurntableOffsetX();
      positionCamera();
      if (!isSoftwareGl) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2));
      }
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let last = performance.now();
    const start = last;
    let emitAccumulator = 0;
    let nextPIdx = 0;

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      const elapsed = (now - start) / 1000;
      last = now;

      if (!pageHidden && !contextLost) {
        coastal.update(elapsed, dt);

        if (!dragRef.current.active) {
          manualYawRef.current += dt * 0.24;
        }
        turntable.rotation.y = manualYawRef.current;

        if (runnerInst) runnerInst.updatePose('idle', dt, elapsed, 0, 0);
        if (hoverBoardGroup) hoverBoardGroup.position.y = 0.85 + Math.sin(now * 0.004) * 0.08;
        if (weaponGroup) weaponGroup.position.y = 1.05 + Math.sin(now * 0.003) * 0.04;

        if (carInst) {
          const flamesOn = testNitroRef.current;
          carInst.nitroFlames.visible = flamesOn;
          if (flamesOn) {
            carInst.nitroFlames.scale.z = 0.92 + Math.sin(now * 0.045) * 0.28;
            emitAccumulator += dt;
            if (emitAccumulator >= 0.035) {
              emitAccumulator = 0;
              const p = fireParticles[nextPIdx % fireParticles.length];
              nextPIdx++;
              if (p) {
                const sideX = nextPIdx % 2 === 0 ? -0.36 : 0.36;
                p.mesh.visible = true;
                p.mesh.position.set(
                  sideX + (Math.random() - 0.5) * 0.1,
                  0.42 + (Math.random() - 0.5) * 0.1,
                  2.25,
                );
                p.mesh.scale.setScalar(1.0);
                p.vx = (Math.random() - 0.5) * 0.7;
                p.vy = 0.3 + Math.random() * 0.6;
                p.vz = 4.2 + Math.random() * 2.2;
                p.life = 0;
                p.maxLife = 0.36;
              }
            }
          }
          for (const p of fireParticles) {
            if (!p.mesh.visible) continue;
            p.life += dt;
            if (p.life >= p.maxLife) {
              p.mesh.visible = false;
            } else {
              p.mesh.position.x += p.vx * dt;
              p.mesh.position.y += p.vy * dt;
              p.mesh.position.z += p.vz * dt;
              p.mesh.scale.setScalar(Math.max(0.08, 1 - p.life / p.maxLife));
            }
          }
        }

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (st === gl.UNSIGNALED) rafId = window.setTimeout(poll, 5);
            else {
              if (sync) gl.deleteSync(sync);
              rafId = window.setTimeout(loop, 80);
            }
          };
          rafId = window.setTimeout(poll, 5);
        } else {
          rafId = window.setTimeout(loop, 80);
        }
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (isSoftwareGl) rafId = window.setTimeout(loop, 0);
    else rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      runnerInst?.dispose();
      carInst?.dispose();
      disposables.forEach((d) => d.dispose());
      envHandle.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [tab, previewSkin, previewCar, previewWeapon, previewBoard]);

  const isSkinOwned = progress.unlockedSkins.includes(previewSkin.id);
  const isSkinEquipped = progress.selectedSkinId === previewSkin.id;
  const isCarOwned = progress.unlockedCars.includes(previewCar.id);
  const isCarEquipped = progress.selectedCarId === previewCar.id;
  const isBoardOwned = progress.unlockedBoards.includes(previewBoard.id);
  const isBoardEquipped = progress.selectedBoardId === previewBoard.id;
  const isWeaponEquipped = progress.selectedWeaponId === previewWeapon.id;

  const activeCategoryKicker =
    tab === 'cars'
      ? previewCar.category
      : tab === 'weapons'
        ? previewWeapon.role
        : tab === 'boards'
          ? 'HOVERBOARD DECK'
          : previewSkin.faction;

  const activeTitle =
    tab === 'cars'
      ? previewCar.name
      : tab === 'weapons'
        ? previewWeapon.name
        : tab === 'boards'
          ? previewBoard.name
          : `${previewSkin.name} · ${previewSkin.title}`;

  const activeDescription =
    tab === 'cars'
      ? previewCar.modelId === 'lambo'
        ? 'Mid-engine V12 wedge supercar with clearcoat bodywork, swan-neck GT wing, and forged multi-spoke wheels.'
        : previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo'
          ? 'Agile 3-wheel delta auto-rickshaw built with custom canopy roof, twin headlamps, and nimble cornering.'
          : previewCar.modelId === 'formula'
            ? 'Open-wheel championship racer with halo cockpit protection, front splitter wings, slick tires, and DRS rear aero.'
            : previewCar.modelId === 'buggy'
              ? 'Coastal beach dune buggy featuring a tubular roll cage, knobby tires, and exposed rear engine headers.'
              : previewCar.modelId === 'rally'
                ? 'Widebody WRC-inspired rally coupe with 4-lamp LED pod, twin-plane spoiler, and gold alloy wheels.'
                : previewCar.modelId === 'tank'
                  ? 'Heavy armored battle tank with reactive front ram wedge and twin thrusters.'
                  : 'Glossy clearcoat racing vehicle ready for Cobalt GP 3D and Apex Nitro 8.'
      : tab === 'weapons'
        ? previewWeapon.description
        : tab === 'boards'
          ? 'Custom 3D hoverboard deck ready for emergency collision shields and aerial grinds.'
          : 'Rigged 3D runner built for hurdles, 360° parkour rolls, and coastal metro sprints.';

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0f172a] text-white font-sans select-none">
      {/* Full-Viewport Live Draggable 3D Showroom */}
      <div
        ref={stageRef}
        onPointerDown={(e) => {
          dragRef.current = {active: true, lastX: e.clientX};
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          dragRef.current.lastX = e.clientX;
          manualYawRef.current += dx * 0.011;
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Graceful WebGL fallback */}
      {(webglUnavailable || contextLost) && (
        <div className="pointer-events-none absolute inset-0 bg-[#142033] flex items-center justify-center">
          <div className="text-center px-6">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#FACC15]">
              {contextLost ? 'Restoring 3D Showroom' : '3D Preview Unavailable'}
            </div>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              Select and equip your vehicles, runners, and upgrades from the catalog panel.
            </p>
          </div>
        </div>
      )}

      {/* Flat AAA Console Foreground Overlay */}
      <div className="relative z-20 flex flex-col w-full h-full pointer-events-none">
        {/* Slim Borderless Top Bar */}
        <header className="pointer-events-auto shrink-0 safe-pt safe-px sm:px-8 sm:py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className={`flex items-center gap-1.5 py-1 text-xs font-bold uppercase tracking-[0.12em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Hub</span>
            </button>

            <div className={`flex items-center gap-2 min-w-0 ${HERO_TEXT_SHADOW}`}>
              <h1 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.14em] text-white whitespace-nowrap">
                GARAGE &amp; ARMORY
              </h1>
              <span className="hidden md:inline text-xs font-semibold uppercase tracking-[0.1em] text-white/75 whitespace-nowrap">
                · {CAR_STYLES.length} VEHICLES
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            <div
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white tabular-nums ${HERO_TEXT_SHADOW}`}
              title="Coins"
            >
              <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>

            <div
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white tabular-nums ${HERO_TEXT_SHADOW}`}
              title="Revive Keys"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{progress.keys ?? 5}</span>
            </div>

            <button
              type="button"
              onClick={onLaunchRunner}
              className="inline-flex items-center gap-2 bg-[#FACC15] hover:bg-[#fde047] active:bg-[#eab308] text-black px-5 sm:px-6 py-2 text-xs font-extrabold uppercase tracking-[0.14em] transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-black" />
              <span>Play</span>
            </button>
          </div>
        </header>

        {/* Main Split Area: Left Open 3D Stage + Floating Unboxed Spec | Right Sleek Flat Console Catalog */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row justify-end lg:justify-between">
          {/* Left Open Stage Footer — Unboxed Typography over 3D Road/Sky */}
          <section className="flex-1 min-h-0 flex flex-col justify-end safe-px sm:px-8 pb-4 lg:pb-8">
            <div className="pointer-events-auto max-w-md">
              <div
                className={`flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FACC15] ${HERO_TEXT_SHADOW}`}
              >
                <span>{activeCategoryKicker}</span>
                <span className="text-white/45">·</span>
                <span className="inline-flex items-center gap-1 text-white/80 font-semibold">
                  <RotateCw className="w-3 h-3" /> Drag 360°
                </span>
              </div>

              <h2
                className={`mt-1 text-2xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-[0.02em] text-white leading-[0.98] ${HERO_TEXT_SHADOW}`}
              >
                {activeTitle}
              </h2>

              <p
                className={`mt-2 text-xs sm:text-sm font-medium text-white/95 leading-relaxed hidden sm:block ${HERO_TEXT_SHADOW}`}
              >
                {activeDescription}
              </p>

              {/* Primary Action Row — ONE solid flat #FACC15 CTA + clean outline controls */}
              <div className="mt-3.5 sm:mt-5 flex flex-wrap items-center gap-2.5">
                {tab === 'cars' && (
                  <button
                    type="button"
                    onClick={() => onSelectOrBuyCar(previewCar.id)}
                    className={`inline-flex items-center gap-2 px-7 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition cursor-pointer ${
                      isCarEquipped
                        ? 'bg-[rgba(15,17,21,0.78)] border border-[#FACC15] text-[#FACC15]'
                        : 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                    }`}
                  >
                    {isCarEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </>
                    ) : isCarOwned ? (
                      'Equip Vehicle'
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Unlock · {previewCar.cost}
                      </>
                    )}
                  </button>
                )}

                {tab === 'runners' && (
                  <button
                    type="button"
                    onClick={() => onSelectOrBuySkin(previewSkin.id)}
                    className={`inline-flex items-center gap-2 px-7 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition cursor-pointer ${
                      isSkinEquipped
                        ? 'bg-[rgba(15,17,21,0.78)] border border-[#FACC15] text-[#FACC15]'
                        : 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                    }`}
                  >
                    {isSkinEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </>
                    ) : isSkinOwned ? (
                      'Equip Runner'
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Unlock · {previewSkin.cost}
                      </>
                    )}
                  </button>
                )}

                {tab === 'weapons' && (
                  <button
                    type="button"
                    onClick={() => onSelectWeapon(previewWeapon.id)}
                    className={`inline-flex items-center gap-2 px-7 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition cursor-pointer ${
                      isWeaponEquipped
                        ? 'bg-[rgba(15,17,21,0.78)] border border-[#FACC15] text-[#FACC15]'
                        : 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                    }`}
                  >
                    {isWeaponEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </>
                    ) : (
                      'Equip Weapon'
                    )}
                  </button>
                )}

                {tab === 'boards' && (
                  <button
                    type="button"
                    onClick={() => onSelectOrBuyBoard(previewBoard.id)}
                    className={`inline-flex items-center gap-2 px-7 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition cursor-pointer ${
                      isBoardEquipped
                        ? 'bg-[rgba(15,17,21,0.78)] border border-[#FACC15] text-[#FACC15]'
                        : 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                    }`}
                  >
                    {isBoardEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </>
                    ) : isBoardOwned ? (
                      'Equip Deck'
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Unlock · {previewBoard.cost}
                      </>
                    )}
                  </button>
                )}

                {tab === 'cars' && (
                  <button
                    type="button"
                    onClick={() => setTestNitro((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] border transition cursor-pointer ${
                      testNitro
                        ? 'bg-white text-black border-white'
                        : `border-white/75 text-white hover:bg-white/10 ${HERO_TEXT_SHADOW}`
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>{testNitro ? 'Nitro Active' : 'Test Nitro'}</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Right Flat AAA Console Catalog Drawer */}
          <aside className="pointer-events-auto w-full lg:w-[460px] xl:w-[500px] h-[52vh] lg:h-full bg-[rgba(15,17,21,0.78)] backdrop-blur-md border-t lg:border-t-0 lg:border-l border-white/15 flex flex-col shrink-0">
            {/* Minimal Horizontal Underline Category Tabs */}
            <div className="shrink-0 flex items-center border-b border-white/12 px-4 sm:px-6 overflow-x-auto no-scrollbar">
              {[
                {id: 'cars', label: `Vehicles (${CAR_STYLES.length})`, icon: Car},
                {id: 'runners', label: 'Runners', icon: UserCheck},
                {id: 'weapons', label: 'Rifles', icon: Crosshair},
                {id: 'boards', label: 'Tech & Keys', icon: Shield},
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as ArmoryTab)}
                    className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-3.5 text-[11px] font-bold uppercase tracking-[0.1em] whitespace-nowrap shrink-0 border-b-2 transition cursor-pointer ${
                      active
                        ? 'text-white border-[#FACC15]'
                        : 'text-[#A1A1AA] border-transparent hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Flat Catalog List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 safe-pb">
              {tab === 'cars' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CAR_STYLES.map((car) => {
                    const unlocked = progress.unlockedCars.includes(car.id);
                    const selected = progress.selectedCarId === car.id;
                    const previewing = previewCar.id === car.id;
                    const canBuy = progress.coins >= car.cost;
                    return (
                      <div
                        key={car.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setPreviewCarId(car.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setPreviewCarId(car.id);
                        }}
                        className={`relative p-3.5 border transition cursor-pointer flex flex-col justify-between gap-3 ${
                          previewing
                            ? 'bg-white/[0.11] border-[#FACC15]'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A1A1AA] truncate">
                              {car.category}
                            </span>
                            <span
                              className="w-2.5 h-2.5 shrink-0 border border-white/30"
                              style={{backgroundColor: car.bodyColor}}
                            />
                          </div>
                          <div className="mt-1 text-sm font-bold text-white truncate">
                            {car.name}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${
                              previewing ? 'text-[#FACC15]' : 'text-[#A1A1AA]'
                            }`}
                          >
                            {previewing ? 'Viewing' : 'Inspect'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewCarId(car.id);
                              onSelectOrBuyCar(car.id);
                            }}
                            className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer tabular-nums ${
                              selected
                                ? 'text-[#FACC15] border border-[#FACC15]/60'
                                : unlocked
                                  ? 'bg-white/12 hover:bg-white text-white hover:text-black'
                                  : canBuy
                                    ? 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                                    : 'bg-white/5 text-white/35 cursor-not-allowed'
                            }`}
                          >
                            {selected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3" /> Active
                              </span>
                            ) : unlocked ? (
                              'Equip'
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Lock className="w-2.5 h-2.5" /> {car.cost}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'runners' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CHARACTER_SKINS.map((skin) => {
                    const unlocked = progress.unlockedSkins.includes(skin.id);
                    const selected = progress.selectedSkinId === skin.id;
                    const previewing = previewSkin.id === skin.id;
                    const canBuy = progress.coins >= skin.cost;
                    return (
                      <div
                        key={skin.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setPreviewSkinId(skin.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setPreviewSkinId(skin.id);
                        }}
                        className={`p-3.5 border transition cursor-pointer flex flex-col justify-between gap-3 ${
                          previewing
                            ? 'bg-white/[0.11] border-[#FACC15]'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A1A1AA]">
                              {skin.faction}
                            </span>
                            <div className="flex items-center gap-1">
                              <span
                                className="w-2.5 h-2.5 border border-white/30"
                                style={{backgroundColor: skin.primaryColor}}
                              />
                              <span
                                className="w-2.5 h-2.5 border border-white/30"
                                style={{backgroundColor: skin.accentColor}}
                              />
                            </div>
                          </div>
                          <div className="mt-1 text-sm font-bold text-white">{skin.name}</div>
                          <div className="text-[11px] text-[#A1A1AA]">{skin.title}</div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${
                              previewing ? 'text-[#FACC15]' : 'text-[#A1A1AA]'
                            }`}
                          >
                            {previewing ? 'Viewing' : 'Inspect'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewSkinId(skin.id);
                              onSelectOrBuySkin(skin.id);
                            }}
                            className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer tabular-nums ${
                              selected
                                ? 'text-[#FACC15] border border-[#FACC15]/60'
                                : unlocked
                                  ? 'bg-white/12 hover:bg-white text-white hover:text-black'
                                  : canBuy
                                    ? 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                                    : 'bg-white/5 text-white/35 cursor-not-allowed'
                            }`}
                          >
                            {selected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3" /> Active
                              </span>
                            ) : unlocked ? (
                              'Equip'
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Lock className="w-2.5 h-2.5" /> {skin.cost}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'weapons' && (
                <div className="space-y-2.5">
                  {WEAPON_DEFINITIONS.map((weapon) => {
                    const lvl = progress.weaponUpgrades[weapon.id] || 0;
                    const upgradeCost = getUpgradeCost(lvl);
                    const selected = progress.selectedWeaponId === weapon.id;
                    const previewing = previewWeapon.id === weapon.id;
                    const boostedDamage = Math.round(weapon.damage * (1 + lvl * 0.14));
                    return (
                      <div
                        key={weapon.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setPreviewWeaponId(weapon.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setPreviewWeaponId(weapon.id);
                        }}
                        className={`p-4 border transition cursor-pointer ${
                          previewing
                            ? 'bg-white/[0.11] border-[#FACC15]'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A1A1AA]">
                              {weapon.role} · Tier {lvl}/{MAX_UPGRADE_LEVEL}
                            </div>
                            <div className="text-sm font-bold text-white mt-0.5">
                              {weapon.name}
                            </div>
                            <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold text-white/80 tabular-nums">
                              <span>DMG {boostedDamage}</span>
                              <span className="text-white/25">|</span>
                              <span>MAG {weapon.magSize}</span>
                              <span className="text-white/25">|</span>
                              <span>RLD {weapon.reloadSec}s</span>
                            </div>
                          </div>

                          <div className="flex flex-col gap-1.5 min-w-[118px]">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewWeaponId(weapon.id);
                                onSelectWeapon(weapon.id);
                              }}
                              className={`py-1.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer ${
                                selected
                                  ? 'text-[#FACC15] border border-[#FACC15]/60'
                                  : 'bg-[#FACC15] hover:bg-[#fde047] text-black'
                              }`}
                            >
                              {selected ? 'Equipped' : 'Equip'}
                            </button>
                            <button
                              type="button"
                              disabled={lvl >= MAX_UPGRADE_LEVEL || progress.coins < upgradeCost}
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpgradeWeapon(weapon.id);
                              }}
                              className="bg-white/10 hover:bg-white/20 disabled:opacity-35 py-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-white cursor-pointer disabled:cursor-not-allowed tabular-nums"
                            >
                              {lvl >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Up · ${upgradeCost}`}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'boards' && (
                <div className="space-y-4">
                  {/* Consumables: Revive Keys & Hoverboards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {onBuyKeyPack && (
                      <div className="p-3.5 border border-[#FACC15]/40 bg-white/[0.04] flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FACC15]">
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Revive Keys · {progress.keys ?? 5}</span>
                          </div>
                          <div className="mt-1 text-xs font-semibold text-white">
                            Continue runs after a crash
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={progress.coins < KEY_PACK_COST}
                          onClick={onBuyKeyPack}
                          className="w-full bg-[#FACC15] hover:bg-[#fde047] disabled:bg-white/10 disabled:text-white/35 text-black py-2 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer disabled:cursor-not-allowed tabular-nums"
                        >
                          Buy +{KEY_PACK_AMOUNT} Keys · {KEY_PACK_COST}
                        </button>
                      </div>
                    )}

                    <div className="p-3.5 border border-white/15 bg-white/[0.04] flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
                          <Shield className="w-3.5 h-3.5 text-[#FACC15]" />
                          <span>Hoverboards · {progress.hoverboards}</span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-white">
                          Emergency collision shield
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={progress.coins < HOVERBOARD_PACK_COST}
                        onClick={onBuyHoverboardPack}
                        className="w-full bg-white/15 hover:bg-white hover:text-black disabled:opacity-35 text-white py-2 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer disabled:cursor-not-allowed tabular-nums"
                      >
                        Buy +1 Board · {HOVERBOARD_PACK_COST}
                      </button>
                    </div>
                  </div>

                  {/* Hoverboard Deck Styles */}
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-2">
                      Hoverboard Decks
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {HOVERBOARD_STYLES.map((board) => {
                        const unlocked = progress.unlockedBoards.includes(board.id);
                        const selected = progress.selectedBoardId === board.id;
                        const previewing = previewBoard.id === board.id;
                        return (
                          <div
                            key={board.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setPreviewBoardId(board.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') setPreviewBoardId(board.id);
                            }}
                            className={`p-3 border transition cursor-pointer ${
                              previewing
                                ? 'bg-white/[0.11] border-[#FACC15]'
                                : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold text-white truncate">
                                {board.name}
                              </div>
                              <span
                                className="w-2.5 h-2.5 shrink-0 border border-white/30"
                                style={{backgroundColor: board.stripeColor}}
                              />
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                                {previewing ? 'Viewing' : 'Inspect'}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewBoardId(board.id);
                                  onSelectOrBuyBoard(board.id);
                                }}
                                className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider transition cursor-pointer tabular-nums ${
                                  selected
                                    ? 'text-[#FACC15] border border-[#FACC15]/60'
                                    : 'bg-white/12 hover:bg-white text-white hover:text-black'
                                }`}
                              >
                                {selected ? 'Active' : unlocked ? 'Equip' : board.cost}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Power-Up Duration Upgrades */}
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-2">
                      Power-Up Upgrades
                    </div>
                    <div className="divide-y divide-white/10 border border-white/10">
                      {(Object.keys(POWERUP_METADATA) as PowerUpType[]).map((type) => {
                        const meta = POWERUP_METADATA[type];
                        const level = progress.upgrades[type] || 0;
                        const cost = getUpgradeCost(level);
                        const duration = getPowerUpDuration(type, level);
                        return (
                          <div
                            key={type}
                            className="flex items-center justify-between gap-3 bg-white/[0.02] px-3.5 py-2.5"
                          >
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                                <Sparkles className="w-3 h-3 text-[#FACC15]" />
                                <span>{meta.label}</span>
                              </div>
                              <div className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                                Lv.{level}/{MAX_UPGRADE_LEVEL} · {duration.toFixed(1)}s
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={level >= MAX_UPGRADE_LEVEL || progress.coins < cost}
                              onClick={() => onUpgradePowerUp(type)}
                              className="bg-white/10 hover:bg-[#FACC15] hover:text-black disabled:opacity-35 text-white px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed tabular-nums transition"
                            >
                              {level >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Up · ${cost}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
