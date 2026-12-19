import {useState} from 'react';
import {Award, CheckCircle2, Coins, Lock, Sparkles, Trophy, X} from 'lucide-react';
import type {PlayerProgress} from '../game/types';
import {ACHIEVEMENTS, type AchievementDef} from '../game/missions';

interface StatsModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onClaimAchievement?: (achievementId: string, reward: number) => void;
}

const CATEGORIES: Array<'All' | AchievementDef['category']> = [
  'All',
  'Racing',
  'Action',
  'Collection',
  'Mastery',
];

export function StatsModal({progress, onClose, onClaimAchievement}: StatsModalProps) {
  const [category, setCategory] = useState<'All' | AchievementDef['category']>('All');
  const claimedSet = new Set(progress.claimedAchievements || []);

  const unlockedCount = ACHIEVEMENTS.filter((a) => a.getValue(progress) >= a.target).length;
  const filtered =
    category === 'All' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === category);

  const gameScores = [
    {label: 'Metro Sprint 3D', value: progress.highScore.toLocaleString(), accent: '#38bdf8'},
    {label: 'Apex Nitro 8', value: (progress.gameScores['apex-nitro'] || 0).toLocaleString(), accent: '#f97316'},
    {label: 'Cobalt GP 3D', value: (progress.gameScores['cobalt-gp'] || 0).toLocaleString(), accent: '#06b6d4'},
    {label: 'Strike Protocol', value: (progress.gameScores['strike-fps'] || 0).toLocaleString(), accent: '#ef4444'},
    {label: 'Casefile Zero 3D', value: `${progress.solvedCases.length}/4 Solved`, accent: '#10b981'},
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center safe-p sm:p-4 bg-slate-950/55 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(2,6,23,0.55)] overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-500/15 via-transparent to-sky-500/15 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate">Career Stats &amp; Achievements</h2>
              <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                {unlockedCount}/{ACHIEVEMENTS.length} Achievements Unlocked
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stats"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
          {/* Career Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
              <div className="text-[11px] font-medium text-sky-300">Total Distance</div>
              <div className="mt-1 text-xl font-bold text-white">
                {progress.totalDistance.toLocaleString()} m
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
              <div className="text-[11px] font-medium text-emerald-300">Race Wins</div>
              <div className="mt-1 text-xl font-bold text-white">{progress.raceWins}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
              <div className="text-[11px] font-medium text-orange-300">Takedowns</div>
              <div className="mt-1 text-xl font-bold text-white">{progress.totalTakedowns}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
              <div className="text-[11px] font-medium text-rose-300">Eliminations</div>
              <div className="mt-1 text-xl font-bold text-white">{progress.totalEliminations}</div>
            </div>
          </div>

          {/* Best Scores Strip */}
          <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
            <div className="text-xs font-semibold text-slate-300 mb-3">Mode Best Scores</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {gameScores.map((gs) => (
                <div
                  key={gs.label}
                  className="flex items-center justify-between rounded-xl bg-white/[0.05] border border-white/[0.08] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-200 font-medium">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{backgroundColor: gs.accent}}
                    />
                    {gs.label}
                  </span>
                  <span className="font-bold text-white tabular-nums">{gs.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Achievement Filters */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Award className="w-4 h-4 text-amber-300" />
                Achievements
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                          : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.14]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((ach) => {
                const rawVal = ach.getValue(progress);
                const val = Math.min(ach.target, rawVal);
                const pct = Math.min(100, (val / ach.target) * 100);
                const unlocked = rawVal >= ach.target;
                const claimed = claimedSet.has(ach.id);

                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl p-4 border transition ${
                      unlocked
                        ? 'bg-gradient-to-br from-white/[0.11] to-white/[0.05] border-white/20'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{ach.title}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                            {ach.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">{ach.description}</p>
                      </div>
                      {claimed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : unlocked ? (
                        <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: unlocked ? '#34d399' : ach.accent,
                          }}
                        />
                      </div>
                      <span className="text-[11px] text-slate-300 tabular-nums font-medium">
                        {val.toLocaleString()}/{ach.target.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 tabular-nums">
                        <Coins className="w-3.5 h-3.5" />+{ach.reward} Coins
                      </span>

                      {claimed ? (
                        <span className="text-[11px] font-semibold text-emerald-300">Claimed</span>
                      ) : unlocked && onClaimAchievement ? (
                        <button
                          type="button"
                          onClick={() => onClaimAchievement(ach.id, ach.reward)}
                          className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[11px] font-bold hover:scale-105 active:scale-95 transition cursor-pointer"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {unlocked ? 'Unlocked' : 'In Progress'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
