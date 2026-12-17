import {
  Car,
  ChevronDown,
  ChevronUp,
  Coins,
  Magnet,
  Play,
  Rocket,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import {useState} from 'react';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  HOVERBOARD_PACK_COST,
  HOVERBOARD_STYLES,
  MAX_UPGRADE_LEVEL,
  POWERUP_METADATA,
  getPowerUpDuration,
  getUpgradeCost,
} from '../game/skins';
import type {PlayerProgress, PowerUpType} from '../game/types';

type HangarTab = 'skins' | 'cars' | 'boards' | 'upgrades';

interface HangarDockProps {
  progress: PlayerProgress;
  onStartRun: () => void;
  onSelectOrBuySkin: (skinId: string) => void;
  onSelectOrBuyBoard: (boardId: string) => void;
  onSelectOrBuyCar: (carId: string) => void;
  onBuyHoverboardPack: () => void;
  onUpgradePowerUp: (type: PowerUpType) => void;
}

export function HangarDock({
  progress,
  onStartRun,
  onSelectOrBuySkin,
  onSelectOrBuyBoard,
  onSelectOrBuyCar,
  onBuyHoverboardPack,
  onUpgradePowerUp,
}: HangarDockProps) {
  const [activeTab, setActiveTab] = useState<HangarTab>('skins');
  const [collapsed, setCollapsed] = useState(false);

  const powerUpIcons: Record<PowerUpType, typeof Magnet> = {
    magnet: Magnet,
    jetpack: Rocket,
    sneakers: Zap,
    multiplier: Sparkles,
    car: Car,
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3">
      <div className="pointer-events-auto mb-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-1.5 rounded-lg bg-slate-900/92 border border-slate-700/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {collapsed ? 'Show Hangar' : 'Hide Hangar'}
        </button>

        <button
          type="button"
          onClick={onStartRun}
          className="flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold tracking-wide text-slate-950 shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-slate-950" />
          Start Run
        </button>
      </div>

      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[960px] rounded-xl bg-[#0b1020]/94 border border-slate-700/80 p-3 sm:p-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('skins')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'skins'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Arcane Runners
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cars')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'cars'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Getaway Cars
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('boards')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'boards'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Hoverboards
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('upgrades')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'upgrades'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Power-Up Tech
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span>Arrows / Swipe to Steer</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Shift / Double-Tap for Board</span>
            </div>
          </div>

          {activeTab === 'skins' && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {CHARACTER_SKINS.map((skin) => {
                const isUnlocked = progress.unlockedSkins.includes(skin.id);
                const isSelected = progress.selectedSkinId === skin.id;
                const canAfford = progress.coins >= skin.cost;

                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => onSelectOrBuySkin(skin.id)}
                    className={`flex flex-col items-start justify-between rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/95 border-amber-400'
                        : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{backgroundColor: skin.primaryColor}}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{backgroundColor: skin.secondaryColor}}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{backgroundColor: skin.accentColor}}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {skin.faction}
                      </span>
                    </div>

                    <div className="mt-2">
                      <div className="font-display text-sm font-bold text-white leading-tight">
                        {skin.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[120px]">
                        {skin.title}
                      </div>
                    </div>

                    <div className="mt-2.5 w-full">
                      {isSelected ? (
                        <div className="text-[11px] font-semibold text-amber-400">Active</div>
                      ) : isUnlocked ? (
                        <div className="text-[11px] font-semibold text-cyan-300">Select</div>
                      ) : (
                        <div
                          className={`flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                            canAfford ? 'text-amber-300' : 'text-slate-500'
                          }`}
                        >
                          <Coins className="w-3 h-3" />
                          <span>{skin.cost}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'cars' && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CAR_STYLES.map((car) => {
                const isUnlocked = progress.unlockedCars.includes(car.id);
                const isSelected = progress.selectedCarId === car.id;
                const canAfford = progress.coins >= car.cost;

                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectOrBuyCar(car.id)}
                    className={`flex flex-col justify-between rounded-lg p-3 text-left border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/95 border-cyan-400'
                        : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-3 rounded-xs" style={{backgroundColor: car.bodyColor}} />
                        <span className="w-4 h-3 rounded-xs" style={{backgroundColor: car.accentColor}} />
                      </div>
                      <Car className="w-4 h-4 text-cyan-300" />
                    </div>
                    <div className="mt-2 font-display text-sm font-bold text-white">{car.name}</div>
                    <div className="text-[11px] text-slate-400">
                      Pick up blue Coupe tokens to smash through trains
                    </div>
                    <div className="mt-2 text-[11px] font-semibold tabular-nums">
                      {isSelected ? (
                        <span className="text-cyan-300">Active Car</span>
                      ) : isUnlocked ? (
                        <span className="text-slate-300">Equip</span>
                      ) : (
                        <span className={canAfford ? 'text-amber-300' : 'text-slate-500'}>
                          {car.cost} Coins
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'boards' && (
            <div className="mt-3 flex flex-col sm:flex-row items-stretch gap-3">
              <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {HOVERBOARD_STYLES.map((board) => {
                  const isUnlocked = progress.unlockedBoards.includes(board.id);
                  const isSelected = progress.selectedBoardId === board.id;
                  const canAfford = progress.coins >= board.cost;

                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => onSelectOrBuyBoard(board.id)}
                      className={`flex flex-col justify-between rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/95 border-cyan-400'
                          : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-4 h-2.5 rounded-sm border border-white/20"
                          style={{backgroundColor: board.deckColor}}
                        />
                        <span
                          className="w-4 h-2.5 rounded-sm"
                          style={{backgroundColor: board.stripeColor}}
                        />
                      </div>
                      <div className="mt-2 font-display text-sm font-bold text-white">
                        {board.name}
                      </div>
                      <div className="mt-2 text-[11px] font-semibold tabular-nums">
                        {isSelected ? (
                          <span className="text-cyan-300">Active Deck</span>
                        ) : isUnlocked ? (
                          <span className="text-slate-300">Equip</span>
                        ) : (
                          <span className={canAfford ? 'text-amber-300' : 'text-slate-500'}>
                            {board.cost} Coins
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="sm:w-56 flex flex-col justify-between rounded-lg bg-slate-900/90 border border-slate-800 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Shield className="w-4 h-4 text-cyan-400" />
                    <span>Shield Charges</span>
                  </div>
                  <span className="font-display text-base font-bold text-cyan-300 tabular-nums">
                    {progress.hoverboards}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Absorbs 1 fatal crash when active during a run.
                </p>
                <button
                  type="button"
                  disabled={progress.coins < HOVERBOARD_PACK_COST}
                  onClick={onBuyHoverboardPack}
                  className="mt-2 w-full rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 py-1.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
                >
                  Buy +1 Shield · {HOVERBOARD_PACK_COST} Coins
                </button>
              </div>
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {(['car', 'magnet', 'jetpack', 'sneakers', 'multiplier'] as PowerUpType[]).map((type) => {
                const meta = POWERUP_METADATA[type];
                const level = progress.upgrades[type] || 0;
                const isMax = level >= MAX_UPGRADE_LEVEL;
                const cost = getUpgradeCost(level);
                const canAfford = !isMax && progress.coins >= cost;
                const duration = getPowerUpDuration(type, level);
                const Icon = powerUpIcons[type];

                return (
                  <div
                    key={type}
                    className="flex flex-col justify-between rounded-lg bg-slate-900/80 border border-slate-800 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Icon className="w-4 h-4" style={{color: meta.color}} />
                        <span className="font-display text-xs font-bold text-white">
                          {meta.label}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                        {duration}s
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-1">
                      {Array.from({length: MAX_UPGRADE_LEVEL}).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 flex-1 rounded-xs ${
                            idx < level ? 'bg-amber-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onUpgradePowerUp(type)}
                      className="mt-2.5 w-full rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 py-1.5 text-xs font-semibold text-amber-300 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
                    >
                      {isMax ? 'Max Level' : `Upgrade · ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
