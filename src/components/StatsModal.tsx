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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl bg-[#070b14] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Operator Career Stats & Badges
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {unlockedBadges}/{BADGES.length} Achievement Badges Earned
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stats"
            className="rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 p-2 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Totals */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="rounded-xl bg-[#0b1120] border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-400">Total Distance Run</div>
            <div className="mt-1 font-display text-xl font-bold text-white">
              {progress.totalDistance.toLocaleString()} m
            </div>
          </div>
          <div className="rounded-xl bg-[#0b1120] border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-400">Cases Solved</div>
            <div className="mt-1 font-display text-xl font-bold text-blue-400">
              {progress.solvedCases.length}/4
            </div>
          </div>
          <div className="rounded-xl bg-[#0b1120] border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-400">FPS Eliminations</div>
            <div className="mt-1 font-display text-xl font-bold text-white">
              {progress.totalEliminations}
            </div>
          </div>
          <div className="rounded-xl bg-[#0b1120] border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-400">Race Wins & Smashes</div>
            <div className="mt-1 font-display text-xl font-bold text-sky-300">
              {progress.raceWins}W / {progress.totalTakedowns}T
            </div>
          </div>
        </div>

        {/* 3D Game High Scores */}
        <div className="mt-5 rounded-xl bg-[#0b1120] border border-white/12 p-4">
          <div className="text-xs font-bold text-blue-400 mb-3">
            3D Suite High Scores
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {gameScores.map((gs) => (
              <div
                key={gs.label}
                className="flex items-center justify-between rounded-lg bg-black/50 border border-white/10 px-3.5 py-2.5 text-xs"
              >
                <span className="font-semibold text-slate-300">{gs.label}</span>
                <span className="font-display font-bold text-white tabular-nums">{gs.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Badges */}
        <div className="mt-5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-400 mb-3">
            <Award className="w-4 h-4" />
            Achievement Badges
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BADGES.map((badge) => {
              const earned = badge.unlocked(progress);
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl p-3.5 border ${
                    earned
                      ? 'bg-blue-600/18 border-blue-400/70'
                      : 'bg-[#0b1120] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-white">
                      {badge.title}
                    </span>
                    {earned ? (
                      <CheckCircle2 className="w-4 h-4 text-blue-400" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{badge.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
