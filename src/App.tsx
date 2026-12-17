import {useCallback, useEffect, useState} from 'react';
import {ArcadeHub, type GameId} from './components/ArcadeHub';
import {ArmoryView} from './components/ArmoryView';
import {MetroSprintView} from './components/MetroSprintView';
import {SettingsModal} from './components/SettingsModal';
import {StatsModal} from './components/StatsModal';
import {StoryCodexModal} from './components/StoryCodexModal';
import {preloadOfflineModels} from './game/gltfAssets';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  HOVERBOARD_PACK_COST,
  HOVERBOARD_STYLES,
  MAX_UPGRADE_LEVEL,
  getUpgradeCost,
  loadProgress,
  saveProgress,
} from './game/skins';
import {soundFX} from './game/sound';
import type {GameSettings, PlayerProgress, PowerUpType, WeaponId} from './game/types';
import {ApexNitro8} from './games/ApexNitro8';
import {CallOfStrikeFPS} from './games/CallOfStrikeFPS';
import {CircuitRace3D} from './games/CircuitRace3D';
import {DetectiveGame} from './games/DetectiveGame';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [showArmory, setShowArmory] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    preloadOfflineModels();
  }, []);

  useEffect(() => {
    saveProgress(progress);
    soundFX.setEnabled(progress.soundEnabled);
    soundFX.setVolume(progress.settings.soundVolume);
  }, [progress]);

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

  const handleSelectWeapon = useCallback((weaponId: WeaponId) => {
    soundFX.playLaneSwitch();
    setProgress((prev) => ({...prev, selectedWeaponId: weaponId}));
  }, []);

  const handleUpgradeWeapon = useCallback((weaponId: WeaponId) => {
    setProgress((prev) => {
      const level = prev.weaponUpgrades[weaponId] || 0;
      if (level >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(level);
      if (prev.coins < cost) return prev;
      soundFX.playUnlock();
      return {
        ...prev,
        coins: prev.coins - cost,
        weaponUpgrades: {
          ...prev.weaponUpgrades,
          [weaponId]: level + 1,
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
      weaponUpgrades: {...DEFAULT_PROGRESS.weaponUpgrades},
      settings: {...DEFAULT_SETTINGS},
      gameScores: {},
      solvedCases: [],
    });
    soundFX.playLaneSwitch();
  }, []);

  const exitToHub = useCallback(() => {
    setActiveGame(null);
    setShowArmory(false);
  }, []);

  return (
    <div className="w-full h-full bg-[#060912] text-white">
      {!activeGame && !showArmory && (
        <ArcadeHub
          progress={progress}
          onSelectGame={(id) => {
            setShowArmory(false);
            setActiveGame(id);
          }}
          onOpenArmory={() => setShowArmory(true)}
          onOpenStory={() => setShowStory(true)}
          onOpenStats={() => setShowStats(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {showArmory && !activeGame && (
        <ArmoryView
          progress={progress}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onSelectOrBuyBoard={handleSelectOrBuyBoard}
          onBuyHoverboardPack={handleBuyHoverboardPack}
          onUpgradePowerUp={handleUpgradePowerUp}
          onSelectWeapon={handleSelectWeapon}
          onUpgradeWeapon={handleUpgradeWeapon}
          onLaunchRunner={() => {
            setShowArmory(false);
            setActiveGame('metro-sprint');
          }}
          onExit={() => setShowArmory(false)}
        />
      )}

      {activeGame === 'metro-sprint' && (
        <MetroSprintView
          progress={progress}
          onUpdateProgress={setProgress}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => setShowSettings(true)}
          onOpenArmory={() => {
            setActiveGame(null);
            setShowArmory(true);
          }}
          onOpenStory={() => setShowStory(true)}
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
          onFinishRun={(score, coinsEarned, distanceMeters, takedowns) =>
            setProgress((prev) => ({
              ...prev,
              coins: prev.coins + coinsEarned,
              totalDistance: prev.totalDistance + distanceMeters,
              totalTakedowns: prev.totalTakedowns + takedowns,
              gameScores: {
                ...prev.gameScores,
                'apex-nitro': Math.max(prev.gameScores['apex-nitro'] || 0, score),
              },
            }))
          }
          onExit={exitToHub}
        />
      )}

      {activeGame === 'cobalt-gp' && (
        <CircuitRace3D
          bestScore={progress.gameScores['cobalt-gp'] || 0}
          coins={progress.coins}
          unlockedCars={progress.unlockedCars}
          selectedCarId={progress.selectedCarId}
          settings={progress.settings}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onFinishRun={(score, coinsEarned, distanceMeters, wonRace) =>
            setProgress((prev) => ({
              ...prev,
              coins: prev.coins + coinsEarned,
              totalDistance: prev.totalDistance + distanceMeters,
              raceWins: prev.raceWins + (wonRace ? 1 : 0),
              gameScores: {
                ...prev.gameScores,
                'cobalt-gp': Math.max(prev.gameScores['cobalt-gp'] || 0, score),
              },
            }))
          }
          onExit={exitToHub}
        />
      )}

      {activeGame === 'strike-fps' && (
        <CallOfStrikeFPS
          bestScore={progress.gameScores['strike-fps'] || 0}
          coins={progress.coins}
          selectedWeaponId={progress.selectedWeaponId}
          weaponUpgrades={progress.weaponUpgrades}
          settings={progress.settings}
          onSelectWeapon={handleSelectWeapon}
          onOpenSettings={() => setShowSettings(true)}
          onFinishRun={(score, coinsEarned, eliminations) =>
            setProgress((prev) => ({
              ...prev,
              coins: prev.coins + coinsEarned,
              totalEliminations: prev.totalEliminations + eliminations,
              gameScores: {
                ...prev.gameScores,
                'strike-fps': Math.max(prev.gameScores['strike-fps'] || 0, score),
              },
            }))
          }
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

      {showStory && (
        <StoryCodexModal
          progress={progress}
          onLaunchGame={(id) => {
            setShowArmory(false);
            setActiveGame(id);
          }}
          onClose={() => setShowStory(false)}
        />
      )}

      {showStats && (
        <StatsModal progress={progress} onClose={() => setShowStats(false)} />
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
