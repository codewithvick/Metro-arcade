import {Award, CheckCircle2, Lock, Trophy, X} from 'lucide-react';
import type {PlayerProgress} from '../game/types';

interface StatsModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

interface BadgeDef {
  id: string;
  title: string;
  desc: string;
  unlocked: (p: PlayerProgress) => boolean;
}

const BADGES: BadgeDef[] = [
  {
    id: 'runner-500',
    title: 'Viaduct Sprinter',
    desc: 'Reach 500 m total distance in Metro Sprint.',
    unlocked: (p) => p.totalDistance >= 500,
  },
  {
    id: 'runner-2500',
    title: 'Rail Phantom',
    desc: 'Reach 2,500 m total distance in Metro Sprint.',
    unlocked: (p) => p.totalDistance >= 2500,
  },
  {
    id: 'detective-1',
    title: 'Lead Investigator',
    desc: 'Solve your first Precinct 9 Casefile.',
    unlocked: (p) => p.solvedCases.length >= 1,
  },
  {
    id: 'detective-all',
    title: 'Master Detective',
    desc: 'Solve all 4 Precinct 9 investigations.',
    unlocked: (p) => p.solvedCases.length >= 4,
  },
  {
    id: 'fps-ace',
    title: 'Sector Sweeper',
    desc: 'Record 10 eliminations in Strike Protocol.',
    unlocked: (p) => p.totalEliminations >= 10,
  },
  {
    id: 'takedown-king',
    title: 'Highway Wrecker',
    desc: 'Trigger 8 traffic/coupe takedowns.',
    unlocked: (p) => p.totalTakedowns >= 8,
  },
  {
    id: 'gp-winner',
    title: 'Cobalt Champion',
    desc: 'Win a 3-lap race in Cobalt GP: Circuit 3D.',
    unlocked: (p) => p.raceWins >= 1,
  },
  {
    id: 'collector',
    title: 'Fleet Quartermaster',
    desc: 'Unlock at least 3 runners or 3 supercars.',
    unlocked: (p) => p.unlockedSkins.length >= 3 || p.unlockedCars.length >= 3,
  },
];

export function StatsModal({progress, onClose}: StatsModalProps) {
  const unlockedBadges = BADGES.filter((b) => b.unlocked(progress)).length;

  const gameScores = [
    {label: 'Metro Sprint 3D', value: progress.highScore.toLocaleString()},
    {label: 'Apex Nitro 8', value: (progress.gameScores['apex-nitro'] || 0).toLocaleString()},
    {label: 'Cobalt GP: Circuit 3D', value: (progress.gameScores['cobalt-gp'] || 0).toLocaleString()},
    {label: 'Strike Protocol FPS', value: (progress.gameScores['strike-fps'] || 0).toLocaleString()},
    {label: 'Casefile Zero 3D', value: `${progress.solvedCases.length}/4 Cases`},
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-5">
      <div className="w-full max-w-3xl max-h-[94vh] overflow-y-auto bg-[#081512] border-2 border-emerald-400 shadow-[6px_6px_0px_0px_#facc15] p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b-2 border-emerald-400/25">
          <div className="flex items-center gap-2.5">
            <div className="bg-amber-400 border-2 border-black p-1.5 shadow-[2px_2px_0px_0px_#10b981]">
              <Trophy className="w-5 h-5 text-black" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                Operator Career Stats &amp; Badges
              </h2>
              <p className="text-xs font-bold text-emerald-300 tabular-nums">
                {unlockedBadges}/{BADGES.length} Achievement Badges Earned
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stats"
            className="bg-rose-400 text-black hover:bg-rose-300 border-2 border-black shadow-[3px_3px_0px_0px_#facc15] p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Totals */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
          <div className="bg-cyan-300 text-black border-2 border-black shadow-[4px_4px_0px_0px_#facc15] p-3">
            <div className="text-[10px] font-extrabold uppercase text-cyan-950">Total Distance</div>
            <div className="mt-1 font-display text-xl font-bold">
              {progress.totalDistance.toLocaleString()} m
            </div>
          </div>
          <div className="bg-[#15102b] border-2 border-violet-400 shadow-[4px_4px_0px_0px_#000000] p-3">
            <div className="text-[10px] font-extrabold uppercase text-violet-300">Cases Solved</div>
            <div className="mt-1 font-display text-xl font-bold text-white">
              {progress.solvedCases.length}/4
            </div>
          </div>
          <div className="bg-[#1c130a] border-2 border-amber-400 shadow-[4px_4px_0px_0px_#000000] p-3">
            <div className="text-[10px] font-extrabold uppercase text-amber-300">Eliminations</div>
            <div className="mt-1 font-display text-xl font-bold text-white">
              {progress.totalEliminations}
            </div>
          </div>
          <div className="bg-emerald-400 text-black border-2 border-black shadow-[4px_4px_0px_0px_#f97316] p-3">
            <div className="text-[10px] font-extrabold uppercase text-emerald-950">Wins &amp; Smashes</div>
            <div className="mt-1 font-display text-xl font-bold">
              {progress.raceWins}W / {progress.totalTakedowns}T
            </div>
          </div>
        </div>

        {/* 3D Game High Scores */}
        <div className="mt-4 bg-[#0b1d17] border-2 border-emerald-400 shadow-[4px_4px_0px_0px_#000000] p-4">
          <div className="text-xs font-extrabold uppercase text-amber-300 mb-3">
            3D Suite High Scores
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {gameScores.map((gs) => (
              <div
                key={gs.label}
                className="flex items-center justify-between bg-black/75 border-2 border-emerald-400/50 px-3 py-2 text-xs"
              >
                <span className="font-bold text-slate-200">{gs.label}</span>
                <span className="font-display font-bold text-amber-300 tabular-nums">{gs.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Badges */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-300 mb-2.5">
            <Award className="w-4 h-4 text-amber-300" />
            Achievement Badges
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {BADGES.map((badge) => {
              const earned = badge.unlocked(progress);
              return (
                <div
                  key={badge.id}
                  className={`p-3.5 border-2 ${
                    earned
                      ? 'bg-amber-300 text-black border-black shadow-[4px_4px_0px_0px_#10b981]'
                      : 'bg-[#0b1d17] text-white border-white/40 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold uppercase">
                      {badge.title}
                    </span>
                    {earned ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-800" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                  <p className={`mt-1 text-xs ${earned ? 'text-black/80' : 'text-slate-400'}`}>
                    {badge.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
