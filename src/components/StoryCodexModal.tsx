import {BookOpen, Lock, Play, Radio, Unlock, X} from 'lucide-react';
import {useState} from 'react';
import {STORY_CHAPTERS} from '../game/story';
import {soundFX} from '../game/sound';
import type {PlayerProgress} from '../game/types';
import type {GameId} from './ArcadeHub';

interface StoryCodexModalProps {
  progress: PlayerProgress;
  onLaunchGame: (id: GameId) => void;
  onClose: () => void;
}

export function StoryCodexModal({
  progress,
  onLaunchGame,
  onClose,
}: StoryCodexModalProps) {
  const [activeId, setActiveId] = useState(STORY_CHAPTERS[0].id);

  const unlockedCount = STORY_CHAPTERS.filter((c) => c.isUnlocked(progress)).length;
  const activeChapter =
    STORY_CHAPTERS.find((c) => c.id === activeId) || STORY_CHAPTERS[0];
  const activeUnlocked = activeChapter.isUnlocked(progress);

  const handlePlayTransmission = () => {
    soundFX.playBeepSequence([420, 560, 740, 560], 0.08, 0.08);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center safe-p sm:p-4 bg-slate-950/55 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(2,6,23,0.55)] overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-500/15 via-transparent to-sky-500/15 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-400 to-sky-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Story Dossier</h2>
              <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                {unlockedCount}/{STORY_CHAPTERS.length} Acts Decrypted
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Story Codex"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
          {/* Chapter List */}
          <div className="md:col-span-5 space-y-2.5">
            {STORY_CHAPTERS.map((ch) => {
              const unlocked = ch.isUnlocked(progress);
              const selected = ch.id === activeChapter.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveId(ch.id)}
                  className={`w-full p-4 rounded-2xl text-left border transition cursor-pointer ${
                    selected
                      ? 'bg-white/[0.14] border-sky-400/60 shadow-lg shadow-sky-500/10'
                      : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.09]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className={selected ? 'text-sky-300' : unlocked ? 'text-amber-300' : 'text-slate-400'}>
                      {ch.chapterNumber}
                    </span>
                    {unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  <div className="mt-1 text-sm font-bold text-white">{ch.title}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{ch.operationTag}</div>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Details */}
          <div className="md:col-span-7 rounded-2xl bg-white/[0.05] border border-white/10 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-sky-300">
                {activeChapter.chapterNumber} · {activeChapter.operationTag}
              </div>
              <h3 className="mt-1.5 text-2xl font-bold text-white">{activeChapter.title}</h3>

              {activeUnlocked ? (
                <>
                  <p className="mt-3 text-sm text-slate-200 leading-relaxed">
                    {activeChapter.summary}
                  </p>

                  <div className="mt-4 rounded-2xl bg-slate-950/50 border border-white/10 p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Radio className="w-3.5 h-3.5" />
                        Intercepted Telemetry Log
                      </span>
                      <button
                        type="button"
                        onClick={handlePlayTransmission}
                        className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition cursor-pointer"
                      >
                        Play Signal
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 italic leading-relaxed">
                      {activeChapter.transmissionLog}
                    </p>
                  </div>
                </>
              ) : (
                <div className="mt-6 rounded-2xl bg-slate-950/40 border border-white/10 p-8 text-center">
                  <Lock className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="mt-2.5 text-base font-bold text-white">Encrypted Field Act</div>
                  <p className="mt-1 text-xs text-slate-300">
                    Requirement: {activeChapter.unlockRequirementLabel}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-300">
                {activeUnlocked ? 'Signal Verified · Ready to deploy' : activeChapter.unlockRequirementLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchGame(activeChapter.linkedGame);
                }}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-500/25 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Deploy Mission
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
