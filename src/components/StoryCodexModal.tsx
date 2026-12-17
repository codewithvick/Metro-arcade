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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-5">
      <div className="w-full max-w-4xl max-h-[94vh] overflow-y-auto bg-[#070b14] border-2 border-white shadow-[6px_6px_0px_0px_#2563eb] p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b-2 border-white/20">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                Protocol: Cobalt Zero — Campaign Dossier
              </h2>
              <p className="text-xs font-bold text-blue-300 tabular-nums">
                {unlockedCount}/{STORY_CHAPTERS.length} Acts Decrypted across the 3D Suite
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Story Codex"
            className="bg-white text-black hover:bg-blue-50 border-2 border-black shadow-[3px_3px_0px_0px_#2563eb] p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4">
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
                  className={`w-full p-3 text-left border-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white text-black border-black shadow-[4px_4px_0px_0px_#2563eb]'
                      : 'bg-[#0b1120] text-white border-white/70 hover:border-blue-400 shadow-[3px_3px_0px_0px_#000000]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-extrabold uppercase">
                    <span
                      className={
                        selected ? 'text-blue-700' : unlocked ? 'text-blue-400' : 'text-slate-500'
                      }
                    >
                      {ch.chapterNumber}
                    </span>
                    {unlocked ? (
                      <Unlock className={`w-3.5 h-3.5 ${selected ? 'text-black' : 'text-sky-400'}`} />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold uppercase">
                    {ch.title}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      selected ? 'text-slate-700' : 'text-slate-400'
                    }`}
                  >
                    {ch.operationTag}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Details */}
          <div className="md:col-span-7 bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-extrabold uppercase text-blue-400">
                {activeChapter.chapterNumber} · {activeChapter.operationTag}
              </div>
              <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold uppercase text-white">
                {activeChapter.title}
              </h3>

              {activeUnlocked ? (
                <>
                  <p className="mt-3 text-sm text-slate-200 leading-relaxed">
                    {activeChapter.summary}
                  </p>

                  <div className="mt-4 bg-black border-2 border-blue-500 shadow-[3px_3px_0px_0px_#2563eb] p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-blue-400">
                        <Radio className="w-3.5 h-3.5" />
                        Intercepted Telemetry Log
                      </span>
                      <button
                        type="button"
                        onClick={handlePlayTransmission}
                        className="bg-blue-600 hover:bg-blue-500 border-2 border-white px-2.5 py-1 text-[11px] font-extrabold uppercase text-white cursor-pointer"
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
                <div className="mt-5 bg-black border-2 border-white/50 p-6 text-center">
                  <Lock className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="mt-2 font-display text-base font-bold uppercase text-white">
                    Encrypted Field Act
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Requirement: {activeChapter.unlockRequirementLabel}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3.5 border-t-2 border-white/15 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-slate-300">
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
                className="flex items-center gap-2 bg-white text-black hover:bg-blue-50 border-2 border-black shadow-[3px_3px_0px_0px_#2563eb] px-4 py-2 text-xs font-extrabold uppercase cursor-pointer"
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
