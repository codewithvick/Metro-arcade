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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl bg-[#070b14] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Protocol: Cobalt Zero — Campaign Dossier
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {unlockedCount}/{STORY_CHAPTERS.length} Acts Decrypted across the 3D Suite
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Story Codex"
            className="rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 p-2 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-5">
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
                  className={`w-full rounded-xl p-3.5 text-left border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-600/20 border-blue-400'
                      : 'bg-[#0b1120] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className={unlocked ? 'text-blue-400' : 'text-slate-500'}>
                      {ch.chapterNumber}
                    </span>
                    {unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-sky-400" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-white">
                    {ch.title}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{ch.operationTag}</div>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Details */}
          <div className="md:col-span-7 rounded-xl bg-[#0b1120] border border-white/12 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold text-blue-400">
                {activeChapter.chapterNumber} · {activeChapter.operationTag}
              </div>
              <h3 className="mt-1 font-display text-2xl font-bold text-white">
                {activeChapter.title}
              </h3>

              {activeUnlocked ? (
                <>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    {activeChapter.summary}
                  </p>

                  <div className="mt-5 rounded-xl bg-black/70 border border-blue-500/35 p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-blue-400">
                        <Radio className="w-3.5 h-3.5" />
                        Intercepted Telemetry Audio Log
                      </span>
                      <button
                        type="button"
                        onClick={handlePlayTransmission}
                        className="rounded-md bg-blue-600 hover:bg-blue-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Play Signal
                      </button>
                    </div>
                    <p className="text-xs text-slate-200 italic leading-relaxed">
                      {activeChapter.transmissionLog}
                    </p>
                  </div>
                </>
              ) : (
                <div className="mt-6 rounded-xl bg-black/60 border border-white/10 p-6 text-center">
                  <Lock className="w-8 h-8 text-slate-500 mx-auto" />
                  <div className="mt-2 font-display text-base font-bold text-white">
                    Encrypted Field Act
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Requirement: {activeChapter.unlockRequirementLabel}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400">
                {activeUnlocked
                  ? 'Signal Verified · Ready to deploy'
                  : activeChapter.unlockRequirementLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchGame(activeChapter.linkedGame);
                }}
                className="flex items-center gap-2 rounded-lg bg-white text-black hover:bg-slate-200 px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
                Deploy Mission
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
