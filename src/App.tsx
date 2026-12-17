import {useCallback, useEffect, useState} from 'react';
import {ArcadeHub, type GameId} from './components/ArcadeHub';
import {MetroSprintView} from './components/MetroSprintView';
import {SettingsModal} from './components/SettingsModal';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  DEFAULT_PROGRESS,
  HOVERBOARD_PACK_COST,
  HOVERBOARD_STYLES,
  MAX_UPGRADE_LEVEL,
  getUpgradeCost,
  loadProgress,
  saveProgress,
} from './game/skins';
import {soundFX} from './game/sound';
import type {GameSettings, PlayerProgress, PowerUpType} from './game/types';
import {ApexNitro8} from './games/ApexNitro8';
import {CircuitMatch} from './games/CircuitMatch';
import {DetectiveGame} from './games/DetectiveGame';
import {NeonBreaker} from './games/NeonBreaker';
import {PulseSnake} from './games/PulseSnake';
import {ShadowTiles} from './games/ShadowTiles';
import {SkylineFlier} from './games/SkylineFlier';
import {Vault2048} from './games/Vault2048';
import {VectorArena} from './games/VectorArena';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    saveProgress(progress);
    soundFX.setEnabled(progress.soundEnabled);
    soundFX.setVolume(progress.settings.soundVolume);
  }, [progress]);

  const handleFinishArcadeGame = useCallback(
    (gameId: string, score: number, coinsEarned: number) => {
      setProgress((prev) => ({
        ...prev,
        coins: prev.coins + coinsEarned,
        gameScores: {
          ...prev.gameScores,
          [gameId]: Math.max(prev.gameScores[gameId] || 0, score),
        },
      }));
    },
    [],
  );

  const handleCaseSolved = useCallback(
    (caseId: string, scoreEarned: number, coinsEarned: number) => {
      setProgress((prev) => ({
        ...prev,
        coins: prev.coins + coinsEarned,
        solvedCases: prev.solvedCases.includes(caseId)
          ? prev.solvedCases
          : [...prev.solvedCases, caseId],
        gameScores: {
          ...prev.gameScores,
          detective: Math.max(prev.gameScores.detective || 0, scoreEarned),
        },
      }));
    },
    [],
  );

  const handleSelectOrBuySkin = useCallback((skinId: string) => {
    const skin = CHARACTER_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    setProgress((prev) => {
      if (prev.unlockedSkins.includes(skinId)) {
        soundFX.playLaneSwitch();
        return {...prev, selectedSkinId: skinId};
      }
      if (prev.coins >= skin.cost) {
        soundFX.playUnlock();
        return {
          ...prev,
          coins: prev.coins - skin.cost,
          unlockedSkins: [...prev.unlockedSkins, skinId],
          selectedSkinId: skinId,
        };
      }
      return prev;
    });
  }, []);

  const handleSelectOrBuyBoard = useCallback((boardId: string) => {
    const board = HOVERBOARD_STYLES.find((b) => b.id === boardId);
    if (!board) return;
    setProgress((prev) => {
      if (prev.unlockedBoards.includes(boardId)) {
        soundFX.playLaneSwitch();
        return {...prev, selectedBoardId: boardId};
      }
      if (prev.coins >= board.cost) {
        soundFX.playUnlock();
        return {
          ...prev,
          coins: prev.coins - board.cost,
          unlockedBoards: [...prev.unlockedBoards, boardId],
          selectedBoardId: boardId,
        };
      }
      return prev;
    });
  }, []);

  const handleSelectOrBuyCar = useCallback((carId: string) => {
    const car = CAR_STYLES.find((c) => c.id === carId);
    if (!car) return;
    setProgress((prev) => {
      if (prev.unlockedCars.includes(carId)) {
        soundFX.playLaneSwitch();
        return {...prev, selectedCarId: carId};
      }
      if (prev.coins >= car.cost) {
        soundFX.playUnlock();
        return {
          ...prev,
          coins: prev.coins - car.cost,
          unlockedCars: [...prev.unlockedCars, carId],
          selectedCarId: carId,
        };
      }
      return prev;
    });
  }, []);

  const handleBuyHoverboardPack = useCallback(() => {
    setProgress((prev) => {
      if (prev.coins < HOVERBOARD_PACK_COST) return prev;
      soundFX.playUnlock();
      return {
        ...prev,
        coins: prev.coins - HOVERBOARD_PACK_COST,
        hoverboards: prev.hoverboards + 1,
      };
    });
  }, []);

  const handleUpgradePowerUp = useCallback((type: PowerUpType) => {
    setProgress((prev) => {
      const level = prev.upgrades[type] || 0;
      if (level >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(level);
      if (prev.coins < cost) return prev;
      soundFX.playUnlock();
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [type]: level + 1,
        },
      };
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }, []);

  const handleUpdateSettings = useCallback((nextSettings: GameSettings) => {
    setProgress((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress({
      ...DEFAULT_PROGRESS,
      upgrades: {...DEFAULT_PROGRESS.upgrades},
      settings: {...DEFAULT_PROGRESS.settings},
      gameScores: {},
      solvedCases: [],
    });
    soundFX.playLaneSwitch();
  }, []);

  const exitToHub = useCallback(() => setActiveGame(null), []);

  return (
    <div className="w-full h-full bg-[#0b1020] text-slate-100">
      {!activeGame && (
        <ArcadeHub
          progress={progress}
          onSelectGame={setActiveGame}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {activeGame === 'metro-sprint' && (
        <MetroSprintView
          progress={progress}
          onUpdateProgress={setProgress}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onSelectOrBuyBoard={handleSelectOrBuyBoard}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onBuyHoverboardPack={handleBuyHoverboardPack}
          onUpgradePowerUp={handleUpgradePowerUp}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => setShowSettings(true)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'apex-nitro' && (
        <ApexNitro8
          bestScore={progress.gameScores['apex-nitro'] || 0}
          coins={progress.coins}
          unlockedCars={progress.unlockedCars}
          selectedCarId={progress.selectedCarId}
          settings={progress.settings}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onFinishRun={(s, c) => handleFinishArcadeGame('apex-nitro', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'detective' && (
        <DetectiveGame
          solvedCases={progress.solvedCases}
          coins={progress.coins}
          onCaseSolved={handleCaseSolved}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'vector-arena' && (
        <VectorArena
          bestScore={progress.gameScores['vector-arena'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('vector-arena', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'neon-breaker' && (
        <NeonBreaker
          bestScore={progress.gameScores['neon-breaker'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('neon-breaker', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'skyline-flier' && (
        <SkylineFlier
          bestScore={progress.gameScores['skyline-flier'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('skyline-flier', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'circuit-flow' && (
        <CircuitMatch
          bestScore={progress.gameScores['circuit-flow'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('circuit-flow', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'pulse-tiles' && (
        <ShadowTiles
          bestScore={progress.gameScores['pulse-tiles'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('pulse-tiles', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'vault-2048' && (
        <Vault2048
          bestScore={progress.gameScores['vault-2048'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('vault-2048', s, c)}
          onExit={exitToHub}
        />
      )}

      {activeGame === 'pulse-snake' && (
        <PulseSnake
          bestScore={progress.gameScores['pulse-snake'] || 0}
          coins={progress.coins}
          onFinishRun={(s, c) => handleFinishArcadeGame('pulse-snake', s, c)}
          onExit={exitToHub}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={progress.settings}
          soundEnabled={progress.soundEnabled}
          onUpdateSettings={handleUpdateSettings}
          onToggleSound={handleToggleSound}
          onResetProgress={handleResetProgress}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
