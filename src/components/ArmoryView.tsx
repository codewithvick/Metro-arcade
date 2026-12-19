import {
  ArrowLeft,
  Car,
  Check,
  Coins,
  Crosshair,
  Flame,
  Lock,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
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
  MAX_UPGRADE_LEVEL,
  POWERUP_METADATA,
  WEAPON_DEFINITIONS,
  getPowerUpDuration,
  getUpgradeCost,
} from '../game/skins';
import type {PlayerProgress, PowerUpType, WeaponId} from '../game/types';
import {buildWeaponViewModel} from '../game/weapons3d';

type ArmoryTab = 'runners' | 'cars' | 'weapons' | 'boards';

interface ArmoryViewProps {
  progress: PlayerProgress;
  onSelectOrBuySkin: (skinId: string) => void;
  onSelectOrBuyCar: (carId: string) => void;
  onSelectOrBuyBoard: (boardId: string) => void;
  onBuyHoverboardPack: () => void;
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

export function ArmoryView({
  progress,
  onSelectOrBuySkin,
  onSelectOrBuyCar,
  onSelectOrBuyBoard,
  onBuyHoverboardPack,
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

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{active: boolean; lastX: number}>({active: false, lastX: 0});
  const manualYawRef = useRef<number>(-0.55);
  const testNitroRef = useRef<boolean>(false);

  useEffect(() => {
    testNitroRef.current = testNitro;
  }, [testNitro]);

  const previewSkin =
    CHARACTER_SKINS.find((s) => s.id === previewSkinId) || CHARACTER_SKINS[0];
  const previewCar = CAR_STYLES.find((c) => c.id === previewCarId) || CAR_STYLES[0];
  const previewWeapon =
    WEAPON_DEFINITIONS.find((w) => w.id === previewWeaponId) || WEAPON_DEFINITIONS[0];
  const previewBoard =
    HOVERBOARD_STYLES.find((b) => b.id === previewBoardId) || HOVERBOARD_STYLES[0];

  // Live Golden-Hour Coastal 3D Garage Showcase
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    preloadOfflineModels();

    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260,
    );

    if (tab === 'cars') {
      if (previewCar.modelId === 'tank') {
        camera.position.set(3.9, 2.55, 7.6);
        camera.lookAt(0, 0.92, -0.35);
      } else if (previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo') {
        camera.position.set(2.9, 2.0, 6.2);
        camera.lookAt(0, 1.02, 0);
      } else {
        camera.position.set(2.7, 1.92, 6.0);
        camera.lookAt(0, 0.72, 0);
      }
    } else if (tab === 'weapons') {
      camera.position.set(1.15, 1.35, 3.85);
      camera.lookAt(0, 1.05, 0);
    } else if (tab === 'boards') {
      camera.position.set(1.0, 1.6, 3.9);
      camera.lookAt(0, 0.85, 0);
    } else {
      camera.position.set(0.6, 1.65, 4.35);
      camera.lookAt(0, 0.98, 0);
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const tabAccentHex =
      tab === 'cars'
        ? 0x0ea5e9
        : tab === 'weapons'
          ? 0x10b981
          : tab === 'boards'
            ? 0x06b6d4
            : 0xf59e0b;
    const coastal = buildCoastalParadiseStage(scene, track, tabAccentHex);

    scene.add(new THREE.HemisphereLight(0x9bd6ff, 0xe8c48d, 1.28));
    const keyLight = new THREE.DirectionalLight(0xfff1d0, 2.5);
    keyLight.position.set(12, 14, 10);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rimLight.position.set(-8, 6, -7);
    scene.add(rimLight);

    const turntable = new THREE.Group();
    turntable.position.y = 0.02;
    turntable.rotation.y = manualYawRef.current;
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

    let disposed = false;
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
        })
        .catch(() => {});
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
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

      coastal.update(elapsed, dt);

      if (!dragRef.current.active) {
        manualYawRef.current += dt * 0.36;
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
      runnerInst?.dispose();
      carInst?.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      pmrem.dispose();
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

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 text-white font-sans">
      {/* Sleek Glassmorphic Header */}
      <header className="shrink-0 z-20 bg-slate-950/55 backdrop-blur-md border-b border-white/10 safe-pt safe-px sm:px-6 sm:py-3 [@media(max-height:520px)]:py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Hub</span>
            </button>
            <div>
              <h1 className="text-base sm:text-xl font-bold tracking-tight text-white leading-none">
                Armory &amp; Garage
              </h1>
              <p className="text-[11px] text-slate-300 hidden sm:block mt-0.5">
                Drag turntable to inspect 3D models · {CAR_STYLES.length} vehicles including Formula, Buggy &amp; Kekes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-bold text-white tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onLaunchRunner}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-lg shadow-sky-500/25 hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Split Grid */}
      <main className="flex-1 min-h-0 max-w-7xl w-full mx-auto safe-px safe-pb sm:px-6 py-3 sm:py-4 grid grid-cols-1 md:grid-cols-12 [@media(max-height:520px)]:grid-cols-12 gap-3 sm:gap-4 overflow-y-auto md:overflow-hidden [@media(max-height:520px)]:overflow-hidden">
        {/* Left: Live Coastal 3D Showroom Viewport */}
        <section className="md:col-span-5 [@media(max-height:520px)]:col-span-5 flex flex-col rounded-3xl bg-white/[0.06] backdrop-blur-md border border-white/15 shadow-2xl overflow-hidden shrink-0 md:h-full [@media(max-height:520px)]:h-full">
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              dragRef.current = {active: true, lastX: e.clientX};
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              dragRef.current.lastX = e.clientX;
              manualYawRef.current += dx * 0.012;
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
            }}
            className="relative h-52 sm:h-68 md:flex-1 md:min-h-[200px] [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:h-auto w-full bg-sky-200 cursor-grab active:cursor-grabbing"
          >
            <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <div className="rounded-full bg-slate-950/50 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-medium text-white flex items-center gap-1.5">
                <RotateCw className="w-3 h-3 text-sky-300" />
                Drag 360° Preview
              </div>

              {tab === 'cars' && (
                <button
                  type="button"
                  onClick={() => setTestNitro((prev) => !prev)}
                  className={`pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md border cursor-pointer transition ${
                    testNitro
                      ? 'bg-sky-500/85 border-sky-300 text-white shadow-lg shadow-sky-500/30'
                      : 'bg-slate-950/50 border-white/20 text-slate-200 hover:bg-slate-900/70'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  {testNitro ? 'Nitro ON' : 'Test Nitro'}
                </button>
              )}
            </div>
          </div>

          {/* Item Spec & Action Footer */}
          <div className="p-4 bg-slate-950/55 border-t border-white/10 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-sky-300">
                  {tab === 'cars'
                    ? previewCar.category
                    : tab === 'weapons'
                      ? previewWeapon.role
                      : tab === 'boards'
                        ? 'Hoverboard Deck'
                        : previewSkin.faction}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                  {tab === 'cars'
                    ? previewCar.name
                    : tab === 'weapons'
                      ? previewWeapon.name
                      : tab === 'boards'
                        ? previewBoard.name
                        : `${previewSkin.name} · ${previewSkin.title}`}
                </h2>
              </div>

              {tab === 'runners' && (
                <button
                  type="button"
                  onClick={() => onSelectOrBuySkin(previewSkin.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    isSkinEquipped
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                      : 'bg-gradient-to-r from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/25 hover:scale-105'
                  }`}
                >
                  {isSkinEquipped
                    ? 'Equipped'
                    : isSkinOwned
                      ? 'Equip'
                      : `Unlock ${previewSkin.cost}`}
                </button>
              )}

              {tab === 'cars' && (
                <button
                  type="button"
                  onClick={() => onSelectOrBuyCar(previewCar.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    isCarEquipped
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                      : 'bg-gradient-to-r from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/25 hover:scale-105'
                  }`}
                >
                  {isCarEquipped
                    ? 'Equipped'
                    : isCarOwned
                      ? 'Equip'
                      : `Unlock ${previewCar.cost}`}
                </button>
              )}

              {tab === 'weapons' && (
                <button
                  type="button"
                  onClick={() => onSelectWeapon(previewWeapon.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    isWeaponEquipped
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                      : 'bg-gradient-to-r from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/25 hover:scale-105'
                  }`}
                >
                  {isWeaponEquipped ? 'Equipped' : 'Equip'}
                </button>
              )}

              {tab === 'boards' && (
                <button
                  type="button"
                  onClick={() => onSelectOrBuyBoard(previewBoard.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    isBoardEquipped
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                      : 'bg-gradient-to-r from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/25 hover:scale-105'
                  }`}
                >
                  {isBoardEquipped
                    ? 'Equipped'
                    : isBoardOwned
                      ? 'Equip'
                      : `Unlock ${previewBoard.cost}`}
                </button>
              )}
            </div>

            <p className="text-xs text-slate-300 leading-relaxed hidden sm:block">
              {tab === 'cars'
                ? previewCar.modelId === 'keke' || previewCar.modelId === 'keke-turbo'
                  ? 'Agile 3-wheel delta auto-rickshaw built with custom canopy roof, twin headlamps, and nimble cornering.'
                  : previewCar.modelId === 'formula'
                    ? 'Open-wheel championship racer with halo cockpit protection, front splitter wings, slick tires, and DRS rear aero.'
                    : previewCar.modelId === 'buggy'
                      ? 'Coastal beach dune buggy featuring a tubular roll cage, knobby tires, and rear exposed engine headers.'
                      : previewCar.modelId === 'rally'
                        ? 'Widebody WRC-inspired rally coupe with 4-lamp LED pod, twin-plane spoiler, and gold alloy wheels.'
                        : previewCar.modelId === 'tank'
                          ? 'Heavy armored battle tank with reactive front ram wedge and twin thrusters.'
                          : 'Glossy clearcoat racing vehicle ready for Cobalt GP 3D and Apex Nitro 8.'
                : tab === 'weapons'
                  ? previewWeapon.description
                  : tab === 'boards'
                    ? 'Custom 3D hoverboard deck ready for emergency shield saves and aerial grinds.'
                    : 'Rigged 3D runner built for hurdles, 360° parkour rolls, and coastal metro sprints.'}
            </p>
          </div>
        </section>

        {/* Right: Category Tabs & Sleek Glass Grid */}
        <section className="md:col-span-7 [@media(max-height:520px)]:col-span-7 flex flex-col gap-3 min-h-0 md:h-full [@media(max-height:520px)]:h-full">
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-1">
            {[
              {id: 'cars', label: `Vehicles (${CAR_STYLES.length})`, icon: Car},
              {id: 'runners', label: 'Runners', icon: UserCheck},
              {id: 'weapons', label: 'Rifles', icon: Crosshair},
              {id: 'boards', label: 'Boards & Tech', icon: Shield},
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as ArmoryTab)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 md:overflow-y-auto [@media(max-height:520px)]:overflow-y-auto pr-1 pb-2">
            {tab === 'runners' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CHARACTER_SKINS.map((skin) => {
                  const unlocked = progress.unlockedSkins.includes(skin.id);
                  const selected = progress.selectedSkinId === skin.id;
                  const previewing = previewSkin.id === skin.id;
                  const canBuy = progress.coins >= skin.cost;
                  return (
                    <div
                      key={skin.id}
                      onClick={() => setPreviewSkinId(skin.id)}
                      className={`rounded-2xl p-4 border transition cursor-pointer ${
                        previewing
                          ? 'bg-white/[0.14] border-sky-400/60 shadow-lg shadow-sky-500/10'
                          : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-sky-300">
                          {skin.faction}
                        </span>
                        <div className="flex items-center gap-1">
                          <span
                            className="w-3 h-3 rounded-full border border-white/30"
                            style={{backgroundColor: skin.primaryColor}}
                          />
                          <span
                            className="w-3 h-3 rounded-full border border-white/30"
                            style={{backgroundColor: skin.accentColor}}
                          />
                        </div>
                      </div>
                      <div className="mt-1 text-base font-bold text-white">{skin.name}</div>
                      <div className="text-xs text-slate-300">{skin.title}</div>

                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {previewing ? 'Previewing' : 'Tap to preview'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewSkinId(skin.id);
                            onSelectOrBuySkin(skin.id);
                          }}
                          className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            selected
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : unlocked
                                ? 'bg-white/15 hover:bg-white/25 text-white'
                                : canBuy
                                  ? 'bg-sky-500 hover:bg-sky-400 text-white'
                                  : 'bg-white/5 text-slate-500'
                          }`}
                        >
                          {selected ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Equipped
                            </span>
                          ) : unlocked ? (
                            'Select'
                          ) : (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Lock className="w-3 h-3" /> {skin.cost}
                            </span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'cars' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CAR_STYLES.map((car) => {
                  const unlocked = progress.unlockedCars.includes(car.id);
                  const selected = progress.selectedCarId === car.id;
                  const previewing = previewCar.id === car.id;
                  const canBuy = progress.coins >= car.cost;
                  return (
                    <div
                      key={car.id}
                      onClick={() => setPreviewCarId(car.id)}
                      className={`rounded-2xl p-4 border transition cursor-pointer ${
                        previewing
                          ? 'bg-white/[0.14] border-sky-400/60 shadow-lg shadow-sky-500/10'
                          : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-sky-300">
                          {car.category}
                        </span>
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{backgroundColor: car.bodyColor}}
                        />
                      </div>
                      <div className="mt-1 text-base font-bold text-white">{car.name}</div>

                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {previewing ? 'Previewing' : 'Tap to preview'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewCarId(car.id);
                            onSelectOrBuyCar(car.id);
                          }}
                          className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            selected
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : unlocked
                                ? 'bg-white/15 hover:bg-white/25 text-white'
                                : canBuy
                                  ? 'bg-sky-500 hover:bg-sky-400 text-white'
                                  : 'bg-white/5 text-slate-500'
                          }`}
                        >
                          {selected ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Active
                            </span>
                          ) : unlocked ? (
                            'Equip'
                          ) : (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Lock className="w-3 h-3" /> {car.cost}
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
              <div className="space-y-3">
                {WEAPON_DEFINITIONS.map((weapon) => {
                  const lvl = progress.weaponUpgrades[weapon.id] || 0;
                  const upgradeCost = getUpgradeCost(lvl);
                  const selected = progress.selectedWeaponId === weapon.id;
                  const previewing = previewWeapon.id === weapon.id;
                  const boostedDamage = Math.round(weapon.damage * (1 + lvl * 0.14));
                  return (
                    <div
                      key={weapon.id}
                      onClick={() => setPreviewWeaponId(weapon.id)}
                      className={`rounded-2xl p-4 border transition cursor-pointer ${
                        previewing
                          ? 'bg-white/[0.14] border-sky-400/60 shadow-lg shadow-sky-500/10'
                          : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-emerald-300">
                            {weapon.role} · Tier {lvl}/{MAX_UPGRADE_LEVEL}
                          </div>
                          <div className="text-base font-bold text-white mt-0.5">
                            {weapon.name}
                          </div>
                          <p className="mt-1 text-xs text-slate-300">{weapon.description}</p>
                          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-200 tabular-nums">
                            <span>DMG {boostedDamage}</span>
                            <span>MAG {weapon.magSize}</span>
                            <span>RLD {weapon.reloadSec}s</span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 min-w-[132px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewWeaponId(weapon.id);
                              onSelectWeapon(weapon.id);
                            }}
                            className={`rounded-full py-1.5 px-3 text-xs font-bold transition cursor-pointer ${
                              selected
                                ? 'bg-emerald-500/25 text-emerald-300'
                                : 'bg-sky-500 hover:bg-sky-400 text-white'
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
                            className="rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 py-1.5 px-3 text-[11px] font-semibold text-amber-300 cursor-pointer disabled:cursor-not-allowed tabular-nums"
                          >
                            {lvl >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Upgrade · ${upgradeCost}`}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'boards' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-sky-500/20 to-cyan-500/15 border border-sky-400/25 p-4">
                  <div>
                    <div className="text-[11px] font-semibold text-sky-300">
                      Hoverboard Stockpile: {progress.hoverboards}
                    </div>
                    <div className="text-sm font-bold text-white">Emergency Collision Shield</div>
                  </div>
                  <button
                    type="button"
                    disabled={progress.coins < HOVERBOARD_PACK_COST}
                    onClick={onBuyHoverboardPack}
                    className="rounded-full bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white px-4 py-2 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed tabular-nums"
                  >
                    Buy +1 ({HOVERBOARD_PACK_COST})
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {HOVERBOARD_STYLES.map((board) => {
                    const unlocked = progress.unlockedBoards.includes(board.id);
                    const selected = progress.selectedBoardId === board.id;
                    const previewing = previewBoard.id === board.id;
                    return (
                      <div
                        key={board.id}
                        onClick={() => setPreviewBoardId(board.id)}
                        className={`rounded-2xl p-4 border transition cursor-pointer ${
                          previewing
                            ? 'bg-white/[0.14] border-sky-400/60'
                            : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.09]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-bold text-white">{board.name}</div>
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30"
                            style={{backgroundColor: board.stripeColor}}
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">
                            {previewing ? 'Previewing' : 'Tap to preview'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewBoardId(board.id);
                              onSelectOrBuyBoard(board.id);
                            }}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer tabular-nums ${
                              selected
                                ? 'bg-emerald-500/25 text-emerald-300'
                                : 'bg-white/15 hover:bg-white/25 text-white'
                            }`}
                          >
                            {selected ? 'Equipped' : unlocked ? 'Equip' : `${board.cost}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {(Object.keys(POWERUP_METADATA) as PowerUpType[]).map((type) => {
                    const meta = POWERUP_METADATA[type];
                    const level = progress.upgrades[type] || 0;
                    const cost = getUpgradeCost(level);
                    const duration = getPowerUpDuration(type, level);
                    return (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.05] border border-white/10 px-4 py-3"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>{meta.label}</span>
                          </div>
                          <div className="text-[11px] text-slate-300 tabular-nums mt-0.5">
                            Lv.{level}/{MAX_UPGRADE_LEVEL} · {duration.toFixed(1)}s duration
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={level >= MAX_UPGRADE_LEVEL || progress.coins < cost}
                          onClick={() => onUpgradePowerUp(type)}
                          className="rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 text-amber-300 px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed tabular-nums"
                        >
                          {level >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Upgrade · ${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
