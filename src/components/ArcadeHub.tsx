import {
  Car,
  Coins,
  Cpu,
  Crosshair,
  Gamepad2,
  Grid2x2,
  Music,
  Play,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {useState} from 'react';
import type {PlayerProgress} from '../game/types';
import {OfflineStatusNotice, PWAInstallButton} from './PWAControls';

export type GameId =
  | 'metro-sprint'
  | 'apex-nitro'
  | 'detective'
  | 'vector-arena'
  | 'neon-breaker'
  | 'skyline-flier'
  | 'circuit-flow'
  | 'pulse-tiles'
  | 'vault-2048'
  | 'pulse-snake';

type Category = 'all' | '3d' | 'mystery-puzzle' | 'arcade';

export interface GameCatalogEntry {
  id: GameId;
  title: string;
  genre: string;
  category: Exclude<Category, 'all'>;
  techLabel: string;
  description: string;
  accent: string;
  icon: typeof Play;
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'metro-sprint',
    title: 'Metro Sprint',
    genre: '3D Endless Runner',
    category: '3d',
    techLabel: 'WebGL 3D',
    description:
      'Sprint with Arcane-cyberpunk runners, climb subway ramps, and hop into a Getaway Coupe to smash obstacles.',
    accent: '#f59e0b',
    icon: Zap,
  },
  {
    id: 'apex-nitro',
    title: 'Apex Nitro 8',
    genre: '3D Street Racer',
    category: '3d',
    techLabel: 'WebGL 3D',
    description:
      'Asphalt-style nitro highway racing with clearcoat supercars, jump ramps, barrel rolls, and traffic takedowns.',
    accent: '#06b6d4',
    icon: Car,
  },
  {
    id: 'detective',
    title: 'Casefile Zero',
    genre: 'Detective Mystery',
    category: 'mystery-puzzle',
    techLabel: '4 Cases',
    description:
      'Scan forensic evidence, confront suspect alibis, and submit arrest warrants across 4 cyber-noir investigations.',
    accent: '#ec4899',
    icon: Search,
  },
  {
    id: 'vector-arena',
    title: 'Vector Drift Arena',
    genre: 'Top-Down Shooter',
    category: 'arcade',
    techLabel: '60 FPS',
    description:
      'Pilot an agile interceptor, dash through relentless waves, and clear escalating sectors.',
    accent: '#38bdf8',
    icon: Crosshair,
  },
  {
    id: 'neon-breaker',
    title: 'Hexa Core Breaker',
    genre: 'Arcade Breaker',
    category: 'arcade',
    techLabel: 'Multi-Stage',
    description:
      'Shatter reinforced cyber barriers with multi-ball drops and wide-deflector power-ups.',
    accent: '#a855f7',
    icon: Sparkles,
  },
  {
    id: 'skyline-flier',
    title: 'Skyline Flier',
    genre: 'Jetpack Glider',
    category: 'arcade',
    techLabel: 'Physics',
    description:
      'Thread the needle between steel city girders and collect aerial boost rings.',
    accent: '#f97316',
    icon: Rocket,
  },
  {
    id: 'circuit-flow',
    title: 'Circuit Flow',
    genre: 'Logic Conduit',
    category: 'mystery-puzzle',
    techLabel: 'Endless Grids',
    description:
      'Rotate hextech power conduits to bridge reactor energy from source to core.',
    accent: '#10b981',
    icon: Cpu,
  },
  {
    id: 'pulse-tiles',
    title: 'Pulse Tiles',
    genre: 'Rhythm Reflex',
    category: 'arcade',
    techLabel: 'Web Audio',
    description:
      'Strike 4-lane synth beats in rhythm with D / F / J / K or touch pads to build streak multipliers.',
    accent: '#e11d48',
    icon: Music,
  },
  {
    id: 'vault-2048',
    title: 'Vault 2048',
    genre: 'Tactical Merger',
    category: 'mystery-puzzle',
    techLabel: 'Undo Ready',
    description:
      'Slide and fuse matching energy cells toward 2048 with full undo and swipe support.',
    accent: '#eab308',
    icon: Grid2x2,
  },
  {
    id: 'pulse-snake',
    title: 'Pulse Snake DX',
    genre: 'Arena Snake',
    category: 'arcade',
    techLabel: 'Portal Mode',
    description:
      'Classic arcade snake upgraded with turbo boost, golden bonus orbs, and optional portal walls.',
    accent: '#22d3ee',
    icon: Gamepad2,
  },
];

interface ArcadeHubProps {
  progress: PlayerProgress;
  onSelectGame: (id: GameId) => void;
  onOpenSettings: () => void;
}

export function ArcadeHub({progress, onSelectGame, onOpenSettings}: ArcadeHubProps) {
  const [category, setCategory] = useState<Category>('all');

  const filtered =
    category === 'all'
      ? GAME_CATALOG
      : GAME_CATALOG.filter((g) => g.category === category);

  const getScore = (id: GameId) => {
    if (id === 'metro-sprint') return progress.highScore;
    if (id === 'detective') return progress.solvedCases.length;
    return progress.gameScores[id] || 0;
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-[#0b1020] text-slate-100">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-20 bg-[#0b1020]/95 border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Metro Arcade 10
            </div>
            <OfflineStatusNotice />
          </div>

          {/* Category Filter Segmented Bar */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            {[
              {id: 'all', label: 'All 10 Games'},
              {id: '3d', label: '3D Action'},
              {id: 'mystery-puzzle', label: 'Detective & Puzzle'},
              {id: 'arcade', label: 'Arcade'},
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id as Category)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Primary Action & Coin Bank */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs font-bold text-amber-300 tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-cyan-300" />
              Settings
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* Hero Spotlight Row */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <span>Featured 3D Runner</span>
                <span aria-hidden="true">·</span>
                <span>Arcane Cyberpunk Skins & Car Getaway</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
                Metro Sprint
              </h1>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Dash across elevated metro rails, unlock Arcane-inspired cyberpunk runners, climb train roofs, and hijack a Getaway Coupe to smash barriers at double speed.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
              <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums">
                <span>Best: {progress.highScore.toLocaleString()}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Skins: {progress.unlockedSkins.length}/6</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectGame('metro-sprint')}
                className="flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Play Metro Sprint
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 border border-slate-800 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <span>Featured 3D Racer</span>
                <span aria-hidden="true">·</span>
                <span>Asphalt-Style Nitro & Stunts</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
                Apex Nitro 8
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Hit 350+ KM/H in clearcoat 3D supercars, launch off highway ramps into barrel rolls, and trigger Nitro Takedowns against highway traffic.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
              <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums">
                <span>Best: {(progress.gameScores['apex-nitro'] || 0).toLocaleString()}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Cars: {progress.unlockedCars.length}/4</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectGame('apex-nitro')}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Play Apex Nitro 8
              </button>
            </div>
          </div>
        </section>

        {/* All 10 Offline Games Grid */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-white">
              Offline Game Library ({filtered.length})
            </h2>
            <span className="text-xs text-slate-400">
              All coins and high scores save locally for offline play
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((game) => {
              const Icon = game.icon;
              const best = getScore(game.id);
              return (
                <div
                  key={game.id}
                  className="flex flex-col justify-between rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-600 p-4 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center border border-white/10"
                        style={{backgroundColor: `${game.accent}20`}}
                      >
                        <Icon className="w-5 h-5" style={{color: game.accent}} />
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                        <span>{game.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.techLabel}</span>
                      </div>
                    </div>

                    <h3 className="mt-3 font-display text-lg font-bold text-white">
                      {game.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                      {game.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1 text-xs font-semibold text-slate-300 tabular-nums">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {game.id === 'detective'
                          ? `${best}/4 Cases`
                          : `Best ${best.toLocaleString()}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectGame(game.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 px-3.5 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
