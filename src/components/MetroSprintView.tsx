import {
  ArrowLeft,
  Car,
  Coins,
  Home,
  Magnet,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {MetroRunnerEngine} from '../game/MetroRunnerEngine';
import {
  CHARACTER_SKINS,
  POWERUP_METADATA,
} from '../game/skins';
import {soundFX} from '../game/sound';
import type {LiveGameHUDState, PlayerProgress, PowerUpType} from '../game/types';
import {HangarDock} from './HangarDock';

const INITIAL_HUD: LiveGameHUDState = {
  phase: 'menu',
  score: 0,
  distance: 0,
  runCoins: 0,
  speedMultiplier: 1.0,
  scoreMultiplier: 1,
  activePowerUps: [],
  hoverboardRemaining: 0,
  hoverboardDuration: 15,
  isCarMode: false,
  carTakedowns: 0,
  webglError: null,
  isNewRecord: false,
};

interface MetroSprintViewProps {
  progress: PlayerProgress;
  onUpdateProgress: (updater: (prev: PlayerProgress) => PlayerProgress) => void;
  onSelectOrBuySkin: (skinId: string) => void;
  onSelectOrBuyBoard: (boardId: string) => void;
  onSelectOrBuyCar: (carId: string) => void;
  onBuyHoverboardPack: () => void;
  onUpgradePowerUp: (type: PowerUpType) => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

export function MetroSprintView({
  progress,
  onUpdateProgress,
  onSelectOrBuySkin,
  onSelectOrBuyBoard,
  onSelectOrBuyCar,
  onBuyHoverboardPack,
  onUpgradePowerUp,
  onToggleSound,
  onOpenSettings,
  onExit,
}: MetroSprintViewProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetroRunnerEngine | null>(null);
  const progressRef = useRef(progress);

  const [hud, setHud] = useState<LiveGameHUDState>(INITIAL_HUD);
  const [lastRunSummary, setLastRunSummary] = useState<{
    score: number;
    distance: number;
    coins: number;
  } | null>(null);

  const touchStartRef = useRef<{x: number; y: number; time: number; handled: boolean} | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  useEffect(() => {
    progressRef.current = progress;
    engineRef.current?.setCustomization(
      progress.selectedSkinId,
      progress.selectedBoardId,
      progress.selectedCarId,
      progress.upgrades,
      progress.highScore,
      progress.settings,
    );
  }, [progress]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new MetroRunnerEngine(container, {
      onHUDUpdate: (nextHud) => setHud(nextHud),
      onRunEnded: (summary) => {
        setLastRunSummary(summary);
        onUpdateProgress((prev) => ({
          ...prev,
          highScore: Math.max(prev.highScore, summary.score),
          bestDistance: Math.max(prev.bestDistance, summary.distance),
          coins: prev.coins + summary.coins,
        }));
      },
      onConsumeHoverboard: () => {
        if (progressRef.current.hoverboards <= 0) return false;
        onUpdateProgress((prev) => ({
          ...prev,
          hoverboards: Math.max(0, prev.hoverboards - 1),
        }));
        return true;
      },
    });

    engine.setCustomization(
      progressRef.current.selectedSkinId,
      progressRef.current.selectedBoardId,
      progressRef.current.selectedCarId,
      progressRef.current.upgrades,
      progressRef.current.highScore,
      progressRef.current.settings,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [onUpdateProgress]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const engine = engineRef.current;
      if (!engine) return;

      const phase = hud.phase;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing') engine.pauseRun();
        else if (phase === 'paused') engine.resumeRun();
        return;
      }

      if (phase === 'playing') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engine.moveLeft();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engine.moveRight();
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          e.preventDefault();
          engine.jump();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engine.roll();
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyB') {
          e.preventDefault();
          engine.activateHoverboard();
        }
      } else if ((phase === 'menu' || phase === 'gameover') && e.code === 'Enter') {
        e.preventDefault();
        engine.startNewRun();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hud.phase]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (hud.phase !== 'playing') return;
      const touch = e.touches[0];
      if (!touch) return;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: performance.now(),
        handled: false,
      };
    },
    [hud.phase],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (hud.phase !== 'playing') return;
      const start = touchStartRef.current;
      const touch = e.touches[0];
      if (!start || !touch || start.handled) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
        start.handled = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) engineRef.current?.moveLeft();
          else engineRef.current?.moveRight();
        } else {
          if (dy < 0) engineRef.current?.jump();
          else engineRef.current?.roll();
        }
      }
    },
    [hud.phase],
  );

  const handleTouchEnd = useCallback(() => {
    if (hud.phase !== 'playing') return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (start && !start.handled) {
      const now = performance.now();
      if (now - lastTapTimeRef.current < 320) {
        engineRef.current?.activateHoverboard();
        lastTapTimeRef.current = 0;
      } else {
        lastTapTimeRef.current = now;
      }
    }
  }, [hud.phase]);

  const handleStartRun = () => {
    setLastRunSummary(null);
    soundFX.playLaneSwitch();
    engineRef.current?.startNewRun();
  };

  const powerUpIcons: Record<PowerUpType, typeof Magnet> = {
    magnet: Magnet,
    jetpack: Rocket,
    sneakers: Zap,
    multiplier: Sparkles,
    car: Car,
  };

  const activeSkin =
    CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0b1020] text-slate-100"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud.webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b1020] p-6">
          <div className="max-w-md rounded-xl bg-slate-900 border border-slate-700 p-6 text-center shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-white">Metro Sprint</h1>
            <p className="mt-2 text-sm text-slate-300">{hud.webglError}</p>
          </div>
        </div>
      )}

      {hud.phase === 'menu' && (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
            <div className="pointer-events-auto flex items-center gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900/92 border border-slate-700/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Arcade Hub
              </button>
              <div className="font-display text-xl font-bold tracking-tight text-white hidden sm:block">
                Metro Sprint
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2.5">
              <div className="flex items-center gap-3 rounded-lg bg-slate-900/92 border border-slate-700/80 px-3.5 py-2 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-slate-200 tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>{progress.highScore.toLocaleString()}</span>
                </div>
                <span aria-hidden="true" className="text-slate-700">|</span>
                <div className="flex items-center gap-1.5 text-amber-300 tabular-nums">
                  <Coins className="w-3.5 h-3.5" />
                  <span>{progress.coins.toLocaleString()}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Settings"
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-900/92 border border-slate-700/80 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-cyan-300" />
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-900/92 border border-slate-700/80 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </header>

          <div className="pointer-events-none fixed top-16 left-4 sm:top-20 sm:left-6 z-10 hidden sm:block">
            <div className="text-xs font-medium text-slate-400">{activeSkin.faction}</div>
            <div className="font-display text-xl font-bold text-white">
              {activeSkin.name} · <span className="text-amber-400">{activeSkin.title}</span>
            </div>
          </div>

          <HangarDock
            progress={progress}
            onStartRun={handleStartRun}
            onSelectOrBuySkin={onSelectOrBuySkin}
            onSelectOrBuyBoard={onSelectOrBuyBoard}
            onSelectOrBuyCar={onSelectOrBuyCar}
            onBuyHoverboardPack={onBuyHoverboardPack}
            onUpgradePowerUp={onUpgradePowerUp}
          />
        </>
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between p-4 sm:p-5">
            <div className="rounded-lg bg-[#0b1020]/88 border border-slate-700/70 px-4 py-2.5">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </span>
                {hud.scoreMultiplier > 1 && (
                  <span className="font-display text-sm font-bold text-amber-400">
                    {hud.scoreMultiplier}X
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums">
                <span>{hud.distance} m</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{hud.speedMultiplier.toFixed(1)}x Pace</span>
                {hud.isCarMode && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-cyan-300 font-semibold">
                      Coupe Smashes: {hud.carTakedowns}
                    </span>
                  </>
                )}
                {hud.isNewRecord && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-amber-400 font-semibold">New Best</span>
                  </>
                )}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg bg-[#0b1020]/88 border border-slate-700/70 px-3 py-2 text-sm font-bold text-amber-300 tabular-nums">
                <Coins className="w-4 h-4" />
                <span>{hud.runCoins}</span>
              </div>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#0b1020]/88 border border-slate-700/70 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  hud.phase === 'playing'
                    ? engineRef.current?.pauseRun()
                    : engineRef.current?.resumeRun()
                }
                aria-label="Pause game"
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#0b1020]/88 border border-slate-700/70 text-white hover:bg-slate-800 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="pointer-events-none fixed bottom-4 left-4 z-20 flex flex-col gap-2">
            {hud.hoverboardRemaining > 0 && (
              <div className="w-44 rounded-lg bg-[#0b1020]/90 border border-cyan-500/60 px-3 py-2">
                <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    Hoverboard
                  </span>
                  <span className="tabular-nums">{hud.hoverboardRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-xs bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{
                      width: `${Math.min(100, (hud.hoverboardRemaining / hud.hoverboardDuration) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {hud.activePowerUps.map((p) => {
              const meta = POWERUP_METADATA[p.type];
              const Icon = powerUpIcons[p.type];
              const pct = Math.min(100, (p.remaining / p.duration) * 100);
              return (
                <div
                  key={p.type}
                  className="w-44 rounded-lg bg-[#0b1020]/90 border border-slate-700/80 px-3 py-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span className="flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" style={{color: meta.color}} />
                      {meta.shortLabel}
                    </span>
                    <span className="tabular-nums text-slate-300">{p.remaining.toFixed(1)}s</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-xs bg-slate-800 overflow-hidden">
                    <div
                      className="h-full"
                      style={{width: `${pct}%`, backgroundColor: meta.color}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-col items-end gap-1.5">
            <button
              type="button"
              disabled={progress.hoverboards <= 0 || hud.hoverboardRemaining > 0 || hud.isCarMode}
              onClick={() => engineRef.current?.activateHoverboard()}
              className="flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-900/90 disabled:text-slate-500 border border-cyan-300/40 disabled:border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
            >
              <Shield className="w-4 h-4" />
              <span>
                {hud.hoverboardRemaining > 0
                  ? 'Board Active'
                  : `Board (${progress.hoverboards})`}
              </span>
            </button>
          </div>
        </>
      )}

      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Run Paused</h2>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              Current Score {hud.score.toLocaleString()} · {hud.distance} m · {hud.runCoins} Coins
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeRun()}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-amber-500 hover:bg-amber-400 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Resume Run
              </button>
              <button
                type="button"
                onClick={handleStartRun}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 py-2.5 text-sm font-semibold text-slate-300 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Runner Hangar
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 py-2.5 text-sm font-semibold text-slate-400 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Arcade Hub
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Run Complete</h2>
              {hud.isNewRecord && (
                <span className="font-display text-xs font-bold text-amber-400">
                  New High Score
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-800 py-4">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="mt-0.5 font-display text-xl font-bold text-white tabular-nums">
                  {(lastRunSummary?.score ?? hud.score).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Distance</div>
                <div className="mt-0.5 font-display text-xl font-bold text-cyan-300 tabular-nums">
                  {lastRunSummary?.distance ?? hud.distance} m
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coins Earned</div>
                <div className="mt-0.5 font-display text-xl font-bold text-amber-300 tabular-nums">
                  +{lastRunSummary?.coins ?? hud.runCoins}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>All-Time Best: {progress.highScore.toLocaleString()}</span>
              <span>Total Bank: {progress.coins.toLocaleString()} Coins</span>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleStartRun}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Hangar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
