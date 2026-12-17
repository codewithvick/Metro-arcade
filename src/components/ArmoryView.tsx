import {
  ArrowLeft,
  Car,
  Check,
  Coins,
  Crosshair,
  Lock,
  Play,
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
  type GltfCarInstance,
  type GltfRunnerInstance,
} from '../game/gltfAssets';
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
  const [tab, setTab] = useState<ArmoryTab>('runners');
  const stageRef = useRef<HTMLDivElement | null>(null);

  const activeSkin =
    CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];
  const activeCar = CAR_STYLES.find((c) => c.id === progress.selectedCarId) || CAR_STYLES[0];
  const activeWeapon =
    WEAPON_DEFINITIONS.find((w) => w.id === progress.selectedWeaponId) || WEAPON_DEFINITIONS[0];

  // Live 3D Turntable Viewport showing selected Runner or Supercar
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );
    camera.position.set(0, tab === 'cars' ? 2.1 : 1.7, tab === 'cars' ? 5.6 : 4.2);
    camera.lookAt(0, tab === 'cars' ? 0.65 : 0.95, 0);

    const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x090f1d, 1.4);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 7, 5);
    scene.add(key);

    // Pedestal Turntable
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.55, 0.22, 32),
      new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.7, roughness: 0.25}),
    );
    plinth.position.y = -0.11;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.26, 40),
      new THREE.MeshBasicMaterial({color: 0x38bdf8, side: THREE.DoubleSide}),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const turntable = new THREE.Group();
    scene.add(turntable);

    let disposed = false;
    let runnerInst: GltfRunnerInstance | null = null;
    let carInst: GltfCarInstance | null = null;

    if (tab === 'cars') {
      createGltfCarInstance(activeCar)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          carInst = inst;
          turntable.add(inst.root);
        })
        .catch(() => {});
    } else {
      createGltfRunnerInstance(activeSkin)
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
    const loop = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      turntable.rotation.y += dt * 0.55;
      if (runnerInst) {
        runnerInst.updatePose('idle', dt, now / 1000, 0, 0);
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      runnerInst?.dispose();
      carInst?.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [tab, activeSkin, activeCar]);

  return (
    <div className="w-full h-full overflow-y-auto bg-[#060912] text-white">
      <header className="sticky top-0 z-20 bg-[#060912]/95 border-b border-white/10 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Arcade Hub
            </button>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                Cobalt Armory & Garage
              </h1>
              <p className="text-[11px] text-slate-400">
                Customize 3D runners, supercar fleet, hoverboards, and FPS weapons
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] border border-white/15 px-3 py-2 text-xs font-bold text-white tabular-nums">
              <Coins className="w-3.5 h-3.5 text-blue-400" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onLaunchRunner}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              Deploy Runner
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Live 3D Turntable Studio */}
        <section className="lg:col-span-5 flex flex-col rounded-xl bg-[#0b1120] border border-white/12 overflow-hidden">
          <div ref={stageRef} className="relative h-72 sm:h-88 w-full bg-[#060a14]" />
          <div className="p-5 border-t border-white/10">
            <div className="text-xs font-semibold text-blue-400">
              {tab === 'cars'
                ? activeCar.category
                : tab === 'weapons'
                  ? activeWeapon.role
                  : activeSkin.faction}
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {tab === 'cars'
                ? activeCar.name
                : tab === 'weapons'
                  ? activeWeapon.name
                  : `${activeSkin.name} · ${activeSkin.title}`}
            </h2>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              {tab === 'cars'
                ? 'Equipped for Metro Sprint Car Boost, Apex Nitro 8, and Cobalt GP.'
                : tab === 'weapons'
                  ? activeWeapon.description
                  : 'Rigged skeletal 3D character ready for parkour leaps, 360 rolls, and hoverboard glides.'}
            </p>
          </div>
        </section>

        {/* Right: Category Tabs & Loadout Grid */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl bg-[#0b1120] border border-white/12 p-1.5">
            {[
              {id: 'runners', label: '3D Runners', icon: UserCheck},
              {id: 'cars', label: 'Supercars', icon: Car},
              {id: 'weapons', label: 'FPS Rifles', icon: Crosshair},
              {id: 'boards', label: 'Boards & Tech', icon: Shield},
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as ArmoryTab)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 px-2 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'runners' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHARACTER_SKINS.map((skin) => {
                const unlocked = progress.unlockedSkins.includes(skin.id);
                const selected = progress.selectedSkinId === skin.id;
                const canBuy = progress.coins >= skin.cost;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => onSelectOrBuySkin(skin.id)}
                    className={`rounded-xl p-4 text-left border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-600/18 border-blue-400'
                        : 'bg-[#0b1120] border-white/12 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-blue-400">
                        {skin.faction}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3 h-3 rounded-xs border border-white/30"
                          style={{backgroundColor: skin.primaryColor}}
                        />
                        <span
                          className="w-3 h-3 rounded-xs border border-white/30"
                          style={{backgroundColor: skin.accentColor}}
                        />
                      </div>
                    </div>
                    <div className="mt-1 font-display text-lg font-bold text-white">
                      {skin.name}
                    </div>
                    <div className="text-xs text-slate-400">{skin.title}</div>
                    <div className="mt-3 text-xs font-bold">
                      {selected ? (
                        <span className="inline-flex items-center gap-1 text-blue-400">
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </span>
                      ) : unlocked ? (
                        <span className="text-white">Select Runner</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            canBuy ? 'text-sky-300' : 'text-slate-500'
                          }`}
                        >
                          <Lock className="w-3 h-3" /> Unlock · {skin.cost} Coins
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'cars' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CAR_STYLES.map((car) => {
                const unlocked = progress.unlockedCars.includes(car.id);
                const selected = progress.selectedCarId === car.id;
                const canBuy = progress.coins >= car.cost;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectOrBuyCar(car.id)}
                    className={`rounded-xl p-4 text-left border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-600/18 border-blue-400'
                        : 'bg-[#0b1120] border-white/12 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-blue-400">
                        {car.category}
                      </span>
                      <span
                        className="w-4 h-4 rounded-xs border border-white/30"
                        style={{backgroundColor: car.bodyColor}}
                      />
                    </div>
                    <div className="mt-1 font-display text-lg font-bold text-white">
                      {car.name}
                    </div>
                    <div className="mt-3 text-xs font-bold">
                      {selected ? (
                        <span className="inline-flex items-center gap-1 text-blue-400">
                          <Check className="w-3.5 h-3.5" /> Active Vehicle
                        </span>
                      ) : unlocked ? (
                        <span className="text-white">Equip Supercar</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            canBuy ? 'text-sky-300' : 'text-slate-500'
                          }`}
                        >
                          <Lock className="w-3 h-3" /> Unlock · {car.cost} Coins
                        </span>
                      )}
                    </div>
                  </button>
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
                const boostedDamage = Math.round(weapon.damage * (1 + lvl * 0.14));
                return (
                  <div
                    key={weapon.id}
                    className={`rounded-xl p-4 border transition-colors ${
                      selected
                        ? 'bg-blue-600/18 border-blue-400'
                        : 'bg-[#0b1120] border-white/12'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-blue-400">
                          {weapon.role} · Tier {lvl}/{MAX_UPGRADE_LEVEL}
                        </div>
                        <div className="font-display text-lg font-bold text-white">
                          {weapon.name}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{weapon.description}</p>
                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-300 tabular-nums">
                          <span>Damage: {boostedDamage}</span>
                          <span>Mag: {weapon.magSize}</span>
                          <span>Reload: {weapon.reloadSec}s</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 min-w-[140px]">
                        <button
                          type="button"
                          onClick={() => onSelectWeapon(weapon.id)}
                          className={`rounded-lg py-2 px-3 text-xs font-bold cursor-pointer ${
                            selected
                              ? 'bg-white text-black'
                              : 'bg-blue-600 hover:bg-blue-500 text-white'
                          }`}
                        >
                          {selected ? 'Primary Equipped' : 'Equip Primary'}
                        </button>
                        <button
                          type="button"
                          disabled={lvl >= MAX_UPGRADE_LEVEL || progress.coins < upgradeCost}
                          onClick={() => onUpgradeWeapon(weapon.id)}
                          className="rounded-lg bg-black border border-white/15 hover:border-blue-400 disabled:opacity-45 py-1.5 px-3 text-[11px] font-bold text-white cursor-pointer disabled:cursor-not-allowed tabular-nums"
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
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0b1120] border border-white/12 p-4">
                <div>
                  <div className="text-xs font-semibold text-blue-400">
                    Hoverboard Stockpile: {progress.hoverboards}
                  </div>
                  <div className="font-display text-base font-bold text-white">
                    Emergency Collision Shield
                  </div>
                </div>
                <button
                  type="button"
                  disabled={progress.coins < HOVERBOARD_PACK_COST}
                  onClick={onBuyHoverboardPack}
                  className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed tabular-nums"
                >
                  Buy +1 Board ({HOVERBOARD_PACK_COST} Coins)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {HOVERBOARD_STYLES.map((board) => {
                  const unlocked = progress.unlockedBoards.includes(board.id);
                  const selected = progress.selectedBoardId === board.id;
                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => onSelectOrBuyBoard(board.id)}
                      className={`rounded-xl p-3.5 text-left border cursor-pointer ${
                        selected
                          ? 'bg-blue-600/18 border-blue-400'
                          : 'bg-[#0b1120] border-white/12 hover:border-white/30'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-white">{board.name}</div>
                      <div className="mt-1 text-xs font-semibold text-blue-300 tabular-nums">
                        {selected ? 'Equipped' : unlocked ? 'Select' : `${board.cost} Coins`}
                      </div>
                    </button>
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
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#0b1120] border border-white/12 px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                          <span>{meta.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          Lv.{level}/{MAX_UPGRADE_LEVEL} · Duration {duration.toFixed(1)}s
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={level >= MAX_UPGRADE_LEVEL || progress.coins < cost}
                        onClick={() => onUpgradePowerUp(type)}
                        className="rounded-lg bg-white text-black hover:bg-slate-200 disabled:bg-slate-800 disabled:text-slate-500 px-3 py-1.5 text-xs font-bold cursor-pointer disabled:cursor-not-allowed tabular-nums"
                      >
                        {level >= MAX_UPGRADE_LEVEL ? 'Maxed' : `Upgrade · ${cost}c`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
