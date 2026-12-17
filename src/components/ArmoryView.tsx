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
import {buildShowroomStage} from '../game/scenery';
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
  const [testNitro, setTestNitro] = useState<boolean>(true);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{active: boolean; lastX: number}>({active: false, lastX: 0});
  const manualYawRef = useRef<number>(0.55);
  const testNitroRef = useRef<boolean>(true);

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

  // Live Bright Coastal 3D Showroom Turntable supporting Runners, Supercars, Tank, FPS Weapons & Hoverboards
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
    scene.background = new THREE.Color(0xbae6fd);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200,
    );

    if (tab === 'cars') {
      camera.position.set(2.4, 1.85, 5.4);
      camera.lookAt(0, 0.72, 0);
    } else if (tab === 'weapons') {
      camera.position.set(0.8, 1.45, 3.1);
      camera.lookAt(0, 1.0, 0);
    } else if (tab === 'boards') {
      camera.position.set(0.9, 1.55, 3.6);
      camera.lookAt(0, 0.85, 0);
    } else {
      camera.position.set(0.6, 1.65, 3.9);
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
    renderer.toneMappingExposure = 1.12;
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
        ? 0xf97316
        : tab === 'weapons'
          ? 0x10b981
          : tab === 'boards'
            ? 0x06b6d4
            : 0xf59e0b;
    buildShowroomStage(scene, track, tabAccentHex);

    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    const turntable = new THREE.Group();
    turntable.position.y = 0.08;
    turntable.rotation.y = manualYawRef.current;
    scene.add(turntable);

    // Fire Nitro Particles inside Car Showcase
    const fireParticles: FireParticle[] = [];
    if (tab === 'cars') {
      const pGeo = track(new THREE.BoxGeometry(0.14, 0.14, 0.24));
      const colors = [0xff4500, 0xf97316, 0xfacc15, 0xffffff];
      for (let i = 0; i < 18; i++) {
        const pMat = track(
          new THREE.MeshBasicMaterial({
            color: colors[i % colors.length],
            transparent: true,
            opacity: 0.9,
          }),
        );
        const mesh = new THREE.Mesh(pGeo, pMat);
        mesh.visible = false;
        turntable.add(mesh);
        fireParticles.push({mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.45});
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
      wRig.root.scale.setScalar(3.4);
      wRig.root.position.y = 1.05;
      weaponGroup = wRig.root;
      turntable.add(wRig.root);
    } else if (tab === 'boards') {
      const hb = buildHoverboardMesh(previewBoard, track);
      hb.scale.setScalar(1.48);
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
    let emitAccumulator = 0;
    let nextPIdx = 0;

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!dragRef.current.active) {
        manualYawRef.current += dt * 0.48;
      }
      turntable.rotation.y = manualYawRef.current;

      if (runnerInst) {
        runnerInst.updatePose('idle', dt, now / 1000, 0, 0);
      }

      if (hoverBoardGroup) {
        hoverBoardGroup.position.y = 0.85 + Math.sin(now * 0.004) * 0.08;
      }
      if (weaponGroup) {
        weaponGroup.position.y = 1.05 + Math.sin(now * 0.003) * 0.04;
      }

      if (carInst) {
        const flamesOn = testNitroRef.current;
        carInst.nitroFlames.visible = flamesOn;
        if (flamesOn) {
          carInst.nitroFlames.scale.z = 0.92 + Math.sin(now * 0.045) * 0.34;
          emitAccumulator += dt;
          if (emitAccumulator >= 0.03) {
            emitAccumulator = 0;
            const p = fireParticles[nextPIdx % fireParticles.length];
            nextPIdx++;
            if (p) {
              const sideX = nextPIdx % 2 === 0 ? -0.46 : 0.46;
              p.mesh.visible = true;
              p.mesh.position.set(
                sideX + (Math.random() - 0.5) * 0.14,
                0.45 + (Math.random() - 0.5) * 0.12,
                2.25,
              );
              p.mesh.scale.setScalar(1.0);
              p.vx = (Math.random() - 0.5) * 0.9;
              p.vy = 0.45 + Math.random() * 0.9;
              p.vz = 4.5 + Math.random() * 2.5;
              p.life = 0;
              p.maxLife = 0.38;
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
            const s = Math.max(0.08, 1 - p.life / p.maxLife);
            p.mesh.scale.setScalar(s);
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

  // Showcase Status Helpers
  const isSkinOwned = progress.unlockedSkins.includes(previewSkin.id);
  const isSkinEquipped = progress.selectedSkinId === previewSkin.id;
  const isCarOwned = progress.unlockedCars.includes(previewCar.id);
  const isCarEquipped = progress.selectedCarId === previewCar.id;
  const isBoardOwned = progress.unlockedBoards.includes(previewBoard.id);
  const isBoardEquipped = progress.selectedBoardId === previewBoard.id;
  const isWeaponEquipped = progress.selectedWeaponId === previewWeapon.id;

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#100b1e] text-white">
      {/* Neo-Brutalist Sticky Header */}
      <header className="shrink-0 z-20 bg-[#140e26] border-b-2 border-amber-400 px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 bg-white text-black border-2 border-black shadow-[3px_3px_0px_0px_#f59e0b] active:translate-x-[2px] active:translate-y-[2px] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-amber-600" />
              <span>Hub</span>
            </button>
            <div>
              <h1 className="font-display text-base sm:text-xl font-bold uppercase tracking-wide text-white leading-none">
                Cobalt Armory &amp; Garage
              </h1>
              <p className="text-[11px] text-amber-300 hidden sm:block [@media(max-height:500px)]:hidden mt-0.5">
                Tap any card to preview live in 3D · Drag turntable to inspect
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-amber-400 border-2 border-black shadow-[3px_3px_0px_0px_#ffffff] px-3 py-1.5 text-xs font-extrabold text-black tabular-nums">
              <Coins className="w-3.5 h-3.5 text-black" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onLaunchRunner}
              className="flex items-center gap-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-black shadow-[3px_3px_0px_0px_#facc15] active:translate-x-[2px] active:translate-y-[2px] px-3.5 py-1.5 text-xs font-extrabold uppercase text-black cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-black" />
              <span className="hidden sm:inline">Deploy Runner</span>
              <span className="sm:hidden">Play</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Split Grid (Handles Mobile Portrait, Mobile Landscape side-by-side, and Desktop!) */}
      <main className="flex-1 min-h-0 max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 [@media(max-height:500px)]:py-2 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-5 overflow-y-auto md:overflow-hidden">
        {/* Left: Live 3D Bright Coastal Showroom Viewport */}
        <section
          className={`md:col-span-5 flex flex-col bg-[#140e26] border-2 border-white overflow-hidden shrink-0 md:h-full ${
            tab === 'cars'
              ? 'shadow-[5px_5px_0px_0px_#f97316]'
              : tab === 'weapons'
                ? 'shadow-[5px_5px_0px_0px_#10b981]'
                : tab === 'boards'
                  ? 'shadow-[5px_5px_0px_0px_#06b6d4]'
                  : 'shadow-[5px_5px_0px_0px_#f59e0b]'
          }`}
        >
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
            className="relative h-56 sm:h-72 md:flex-1 md:min-h-[220px] [@media(max-height:500px)]:h-40 w-full bg-[#bae6fd] cursor-grab active:cursor-grabbing"
          >
            {/* Overlay Controls on Showroom */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <div className="bg-[#140e26] border-2 border-amber-400 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <RotateCw className="w-3 h-3 text-amber-300" />
                Drag 360° Preview
              </div>

              {tab === 'cars' && (
                <button
                  type="button"
                  onClick={() => setTestNitro((prev) => !prev)}
                  className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-extrabold uppercase border-2 cursor-pointer transition-colors ${
                    testNitro
                      ? 'bg-orange-500 border-black text-black shadow-[2px_2px_0px_0px_#facc15]'
                      : 'bg-[#140e26] border-orange-400 text-orange-300'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  {testNitro ? 'Fire Nitro ON' : 'Test Fire Nitro'}
                </button>
              )}
            </div>
          </div>

          {/* Previewed Item Spec & Unlock / Equip Action Bar */}
          <div className="p-3 sm:p-4 border-t-2 border-white bg-[#140e26] flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-extrabold uppercase tracking-wider ${
                    tab === 'cars'
                      ? 'text-orange-400'
                      : tab === 'weapons'
                        ? 'text-emerald-400'
                        : tab === 'boards'
                          ? 'text-cyan-400'
                          : 'text-amber-300'
                  }`}
                >
                  {tab === 'cars'
                    ? previewCar.category
                    : tab === 'weapons'
                      ? previewWeapon.role
                      : tab === 'boards'
                        ? 'Hoverboard Deck'
                        : previewSkin.faction}
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white truncate">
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
                  className={`shrink-0 px-3.5 py-2 text-xs font-extrabold uppercase border-2 cursor-pointer ${
                    isSkinEquipped
                      ? 'bg-emerald-400 text-black border-black'
                      : 'bg-amber-400 hover:bg-amber-300 text-black border-black shadow-[3px_3px_0px_0px_#ec4899]'
                  }`}
                >
                  {isSkinEquipped
                    ? 'Equipped'
                    : isSkinOwned
                      ? 'Equip'
                      : `Unlock ${previewSkin.cost}c`}
                </button>
              )}

              {tab === 'cars' && (
                <button
                  type="button"
                  onClick={() => onSelectOrBuyCar(previewCar.id)}
                  className={`shrink-0 px-3.5 py-2 text-xs font-extrabold uppercase border-2 cursor-pointer ${
                    isCarEquipped
                      ? 'bg-emerald-400 text-black border-black'
                      : 'bg-orange-500 hover:bg-orange-400 text-black border-black shadow-[3px_3px_0px_0px_#facc15]'
                  }`}
                >
                  {isCarEquipped
                    ? 'Equipped'
                    : isCarOwned
                      ? 'Equip'
                      : `Unlock ${previewCar.cost}c`}
                </button>
              )}

              {tab === 'weapons' && (
                <button
                  type="button"
                  onClick={() => onSelectWeapon(previewWeapon.id)}
                  className={`shrink-0 px-3.5 py-2 text-xs font-extrabold uppercase border-2 cursor-pointer ${
                    isWeaponEquipped
                      ? 'bg-amber-300 text-black border-black'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-black border-black shadow-[3px_3px_0px_0px_#facc15]'
                  }`}
                >
                  {isWeaponEquipped ? 'Equipped' : 'Equip Primary'}
                </button>
              )}

              {tab === 'boards' && (
                <button
                  type="button"
                  onClick={() => onSelectOrBuyBoard(previewBoard.id)}
                  className={`shrink-0 px-3.5 py-2 text-xs font-extrabold uppercase border-2 cursor-pointer ${
                    isBoardEquipped
                      ? 'bg-emerald-400 text-black border-black'
                      : 'bg-cyan-400 hover:bg-cyan-300 text-black border-black shadow-[3px_3px_0px_0px_#facc15]'
                  }`}
                >
                  {isBoardEquipped
                    ? 'Equipped'
                    : isBoardOwned
                      ? 'Equip'
                      : `Unlock ${previewBoard.cost}c`}
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-300 leading-snug hidden sm:block [@media(max-height:500px)]:hidden">
              {tab === 'cars'
                ? previewCar.modelId === 'tank'
                  ? 'Heavy 120mm armored battle tank with reactive front ram wedge and twin Fire Nitro turbine thrusters.'
                  : 'Clearcoat 3D racing machine with real Fire Nitro afterburners ready for Apex Nitro 8 & Cobalt GP.'
                : tab === 'weapons'
                  ? previewWeapon.description
                  : tab === 'boards'
                    ? 'Custom 3D hoverboard deck ready for emergency shield saves and aerial rail grinds.'
                    : 'Skeletal-rigged 3D runner built for hurdles, 360° parkour somersaults, and highway takeovers.'}
            </p>
          </div>
        </section>

        {/* Right: Category Tabs & Neo-Brutalist Loadout Grid */}
        <section className="md:col-span-7 flex flex-col gap-3 min-h-0 md:h-full">
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#140e26] border-2 border-white p-1.5 shadow-[4px_4px_0px_0px_#ec4899]">
            {[
              {id: 'runners', label: '3D Runners', icon: UserCheck, activeCls: 'bg-amber-400 text-black border-black shadow-[2px_2px_0px_0px_#ec4899]'},
              {id: 'cars', label: 'Cars & Tank', icon: Car, activeCls: 'bg-orange-500 text-black border-black shadow-[2px_2px_0px_0px_#facc15]'},
              {id: 'weapons', label: 'FPS Rifles', icon: Crosshair, activeCls: 'bg-emerald-400 text-black border-black shadow-[2px_2px_0px_0px_#facc15]'},
              {id: 'boards', label: 'Boards & Tech', icon: Shield, activeCls: 'bg-cyan-400 text-black border-black shadow-[2px_2px_0px_0px_#facc15]'},
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as ArmoryTab)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-extrabold uppercase border-2 transition-transform cursor-pointer ${
                    active
                      ? item.activeCls
                      : 'bg-[#1d1436] text-slate-200 border-transparent hover:border-amber-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 md:overflow-y-auto pr-0.5 pb-2">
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
                      className={`p-3.5 text-left border-2 transition-transform cursor-pointer ${
                        previewing
                          ? 'bg-amber-300 text-black border-black shadow-[5px_5px_0px_0px_#ec4899]'
                          : 'bg-[#18112b] text-white border-amber-400/50 hover:border-amber-300 shadow-[4px_4px_0px_0px_#000000]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            previewing ? 'text-pink-700' : 'text-amber-300'
                          }`}
                        >
                          {skin.faction}
                        </span>
                        <div className="flex items-center gap-1">
                          <span
                            className="w-3.5 h-3.5 border-2 border-black"
                            style={{backgroundColor: skin.primaryColor}}
                          />
                          <span
                            className="w-3.5 h-3.5 border-2 border-black"
                            style={{backgroundColor: skin.accentColor}}
                          />
                        </div>
                      </div>
                      <div className="mt-1 font-display text-lg font-bold uppercase">
                        {skin.name}
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          previewing ? 'text-black/75' : 'text-slate-300'
                        }`}
                      >
                        {skin.title}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-extrabold uppercase ${
                            previewing ? 'text-pink-700' : 'text-slate-400'
                          }`}
                        >
                          {previewing ? '● Previewing 3D' : 'Tap to Preview'}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewSkinId(skin.id);
                            onSelectOrBuySkin(skin.id);
                          }}
                          className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border-2 cursor-pointer ${
                            selected
                              ? 'bg-emerald-400 text-black border-black'
                              : unlocked
                                ? 'bg-amber-400 text-black border-black hover:bg-amber-300'
                                : canBuy
                                  ? 'bg-pink-500 text-black border-black hover:bg-pink-400'
                                  : 'bg-slate-800 text-slate-400 border-slate-600'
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
                              <Lock className="w-3 h-3" /> {skin.cost}c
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
                      className={`p-3.5 text-left border-2 transition-transform cursor-pointer ${
                        previewing
                          ? 'bg-orange-400 text-black border-black shadow-[5px_5px_0px_0px_#facc15]'
                          : 'bg-[#1f1210] text-white border-orange-400/50 hover:border-orange-300 shadow-[4px_4px_0px_0px_#000000]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            previewing ? 'text-black/80' : 'text-orange-300'
                          }`}
                        >
                          {car.category}
                        </span>
                        <span
                          className="w-4 h-4 border-2 border-black"
                          style={{backgroundColor: car.bodyColor}}
                        />
                      </div>
                      <div className="mt-1 font-display text-lg font-bold uppercase">
                        {car.name}
                      </div>
                      {car.modelId === 'tank' && (
                        <div
                          className={`text-[11px] font-bold ${
                            previewing ? 'text-red-900' : 'text-amber-300'
                          }`}
                        >
                          120mm Turret · Heavy Ram Armor
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-extrabold uppercase ${
                            previewing ? 'text-black' : 'text-slate-400'
                          }`}
                        >
                          {previewing ? '● Previewing 3D' : 'Tap to Preview'}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewCarId(car.id);
                            onSelectOrBuyCar(car.id);
                          }}
                          className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border-2 cursor-pointer ${
                            selected
                              ? 'bg-emerald-400 text-black border-black'
                              : unlocked || canBuy
                                ? 'bg-amber-300 text-black border-black hover:bg-amber-200'
                                : 'bg-slate-800 text-slate-400 border-slate-600'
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
                              <Lock className="w-3 h-3" /> {car.cost}c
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
                      className={`p-4 border-2 transition-colors cursor-pointer ${
                        previewing
                          ? 'bg-emerald-300 text-black border-black shadow-[5px_5px_0px_0px_#facc15]'
                          : 'bg-[#0b1b16] text-white border-emerald-400/50 hover:border-emerald-300 shadow-[4px_4px_0px_0px_#000000]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[10px] font-extrabold uppercase ${
                              previewing ? 'text-emerald-950' : 'text-emerald-300'
                            }`}
                          >
                            {weapon.role} · Tier {lvl}/{MAX_UPGRADE_LEVEL}
                          </div>
                          <div className="font-display text-lg font-bold uppercase">
                            {weapon.name}
                          </div>
                          <p
                            className={`mt-1 text-xs ${
                              previewing ? 'text-black/80' : 'text-slate-300'
                            }`}
                          >
                            {weapon.description}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-bold tabular-nums">
                            <span>DMG: {boostedDamage}</span>
                            <span>MAG: {weapon.magSize}</span>
                            <span>RELOAD: {weapon.reloadSec}s</span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 min-w-[136px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewWeaponId(weapon.id);
                              onSelectWeapon(weapon.id);
                            }}
                            className={`py-2 px-3 text-xs font-extrabold uppercase border-2 cursor-pointer ${
                              selected
                                ? 'bg-amber-300 text-black border-black'
                                : 'bg-emerald-400 hover:bg-emerald-300 text-black border-black shadow-[2px_2px_0px_0px_#000000]'
                            }`}
                          >
                            {selected ? 'Primary Equipped' : 'Equip Primary'}
                          </button>
                          <button
                            type="button"
                            disabled={lvl >= MAX_UPGRADE_LEVEL || progress.coins < upgradeCost}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpgradeWeapon(weapon.id);
                            }}
                            className="bg-[#140e26] text-amber-300 border-2 border-amber-400 hover:bg-amber-400 hover:text-black disabled:opacity-45 py-1.5 px-3 text-[11px] font-extrabold uppercase cursor-pointer disabled:cursor-not-allowed tabular-nums"
                          >
                            {lvl >= MAX_UPGRADE_LEVEL
                              ? 'Max Barrel'
                              : `Upgrade · ${upgradeCost}c`}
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
                <div className="flex flex-wrap items-center justify-between gap-3 bg-cyan-300 text-black border-2 border-black shadow-[4px_4px_0px_0px_#facc15] p-3.5">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase text-cyan-950">
                      Hoverboard Stockpile: {progress.hoverboards}
                    </div>
                    <div className="font-display text-base font-bold uppercase">
                      Emergency Collision Shield
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={progress.coins < HOVERBOARD_PACK_COST}
                    onClick={onBuyHoverboardPack}
                    className="bg-amber-400 hover:bg-amber-300 disabled:bg-slate-400 text-black border-2 border-black shadow-[3px_3px_0px_0px_#000000] px-4 py-2 text-xs font-extrabold uppercase cursor-pointer disabled:cursor-not-allowed tabular-nums"
                  >
                    Buy +1 Board ({HOVERBOARD_PACK_COST}c)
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
                        className={`p-3.5 text-left border-2 cursor-pointer ${
                          previewing
                            ? 'bg-cyan-300 text-black border-black shadow-[5px_5px_0px_0px_#facc15]'
                            : 'bg-[#0b1824] text-white border-cyan-400/50 hover:border-cyan-300 shadow-[4px_4px_0px_0px_#000000]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-display text-sm font-bold uppercase">
                            {board.name}
                          </div>
                          <span
                            className="w-4 h-4 border-2 border-black"
                            style={{backgroundColor: board.stripeColor}}
                          />
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-extrabold uppercase ${
                              previewing ? 'text-cyan-950' : 'text-slate-400'
                            }`}
                          >
                            {previewing ? '● Previewing 3D' : 'Tap to Preview'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewBoardId(board.id);
                              onSelectOrBuyBoard(board.id);
                            }}
                            className={`px-2.5 py-1 text-[11px] font-extrabold uppercase border-2 cursor-pointer tabular-nums ${
                              selected
                                ? 'bg-emerald-400 text-black border-black'
                                : 'bg-amber-300 text-black border-black hover:bg-amber-200'
                            }`}
                          >
                            {selected ? 'Equipped' : unlocked ? 'Equip' : `${board.cost}c`}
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
                        className="flex items-center justify-between gap-3 bg-[#0b1824] border-2 border-cyan-400/50 shadow-[3px_3px_0px_0px_#000000] px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-white">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>{meta.label}</span>
                          </div>
                          <div className="text-[11px] text-slate-300 tabular-nums">
                            Lv.{level}/{MAX_UPGRADE_LEVEL} · Duration {duration.toFixed(1)}s
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={level >= MAX_UPGRADE_LEVEL || progress.coins < cost}
                          onClick={() => onUpgradePowerUp(type)}
                          className="bg-amber-300 text-black border-2 border-black shadow-[2px_2px_0px_0px_#06b6d4] hover:bg-amber-200 disabled:bg-slate-700 disabled:text-slate-400 px-3 py-1.5 text-xs font-extrabold uppercase cursor-pointer disabled:cursor-not-allowed tabular-nums"
                        >
                          {level >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Upgrade · ${cost}c`}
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
