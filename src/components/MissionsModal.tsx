import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  Play,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type {PlayerProgress} from '../game/types';
import {
  DAILY_BONUS_REWARD,
  createEmptyDailyState,
  getDailyMissions,
  getLocalDateKey,
  getResetCountdownLabel,
  type MissionGameLink,
} from '../game/missions';

interface MissionsModalProps {
  open: boolean;
  progress: PlayerProgress;
  onClose: () => void;
  onClaimMission: (missionId: string, reward: number) => void;
  onClaimDailyBonus: () => void;
  onLaunchGame: (gameLink: MissionGameLink) => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  open,
  progress,
  onClose,
  onClaimMission,
  onClaimDailyBonus,
  onLaunchGame,
}) => {
  const [countdown, setCountdown] = useState(getResetCountdownLabel);

  useEffect(() => {
    if (!open) return;
    setCountdown(getResetCountdownLabel());
    const id = window.setInterval(() => setCountdown(getResetCountdownLabel()), 30000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const today = getLocalDateKey();
  const daily =
    progress.dailyMissions?.dateKey === today ? progress.dailyMissions : createEmptyDailyState(today);
  const missions = getDailyMissions(today);

  const completedCount = missions.filter((m) => (daily.stats[m.metric] || 0) >= m.target).length;
  const allComplete = completedCount === missions.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center safe-p sm:p-4 bg-slate-950/55 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-3xl bg-slate-900/78 backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(2,6,23,0.55)] overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-sky-500/15 via-transparent to-amber-500/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/25">
              <Target className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white">Daily Missions</h2>
              <div className="flex items-center gap-3 text-xs text-slate-300 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-sky-300" />
                  Resets in {countdown}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                  <Flame className="w-3.5 h-3.5" />
                  Day {progress.loginStreak || 1} Streak
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close missions"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Daily All-Complete Bonus Banner */}
        <div className="mx-4 sm:mx-6 mt-3.5 sm:mt-5 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/18 via-orange-500/12 to-sky-500/15 border border-amber-300/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">Daily Completion Bonus</span>
                <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                  {completedCount}/{missions.length}
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                Complete all 5 daily missions to unlock +{DAILY_BONUS_REWARD} bonus coins.
              </p>
            </div>
          </div>

          {daily.bonusClaimed ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Claimed
            </span>
          ) : allComplete ? (
            <button
              onClick={onClaimDailyBonus}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Claim +{DAILY_BONUS_REWARD}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 text-amber-200 text-xs font-semibold tabular-nums shrink-0">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              +{DAILY_BONUS_REWARD}
            </span>
          )}
        </div>

        {/* Mission List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3.5 sm:py-4 space-y-2.5 sm:space-y-3">
          {missions.map((m) => {
            const current = Math.min(m.target, daily.stats[m.metric] || 0);
            const pct = Math.min(100, (current / m.target) * 100);
            const done = current >= m.target;
            const claimed = daily.claimedIds.includes(m.id);

            return (
              <div
                key={m.id}
                className="p-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.09] border border-white/10 transition flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">{m.title}</h3>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 tabular-nums shrink-0">
                      <Coins className="w-3.5 h-3.5" />+{m.reward}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">{m.description}</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: done
                            ? 'linear-gradient(90deg, #34d399, #10b981)'
                            : `linear-gradient(90deg, ${m.accent}, #38bdf8)`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-300 tabular-nums w-16 text-right">
                      {current}/{m.target}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  {claimed ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Done
                    </span>
                  ) : done ? (
                    <button
                      onClick={() => onClaimMission(m.id, m.reward)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 text-white text-xs font-bold shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition cursor-pointer"
                    >
                      Claim
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        onLaunchGame(m.gameLink);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-slate-950/35 shrink-0">
          <span>Progress updates automatically after every run.</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300 tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            {progress.coins.toLocaleString()} Coins
          </span>
        </div>
      </div>
    </div>
  );
};
