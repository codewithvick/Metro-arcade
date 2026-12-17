import {RotateCcw, Sliders, Volume2, VolumeX, X} from 'lucide-react';
import {useState} from 'react';
import {SKY_THEME_CONFIG} from '../game/skins';
import type {GameSettings, GraphicsQuality, SkyTheme} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  soundEnabled: boolean;
  onUpdateSettings: (next: GameSettings) => void;
  onToggleSound: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  soundEnabled,
  onUpdateSettings,
  onToggleSound,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">Game Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg bg-slate-800 hover:bg-slate-700 p-1.5 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">
              3D WebGL Graphics Quality
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['high', 'balanced', 'performance'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({...settings, graphicsQuality: q})}
                  className={`rounded-lg py-2 text-xs font-semibold border capitalize transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Skyline Atmosphere */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">
              3D City Skyline & Lighting
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SKY_THEME_CONFIG) as SkyTheme[]).map((themeKey) => (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onUpdateSettings({...settings, skyTheme: themeKey})}
                  className={`rounded-lg py-2 px-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.skyTheme === themeKey
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {SKY_THEME_CONFIG[themeKey].label}
                </button>
              ))}
            </div>
          </div>

          {/* Sound Volume */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">Audio & Synth SFX</span>
              <button
                type="button"
                onClick={onToggleSound}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 cursor-pointer"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Enabled
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" /> Muted
                  </>
                )}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.soundVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({...settings, soundVolume: Number(e.target.value) / 100})
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Camera Shake */}
          <div className="flex items-center justify-between rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-semibold text-white">Dynamic Camera Shake</div>
              <div className="text-[11px] text-slate-400">
                Impact feedback during car takedowns and crashes
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({...settings, cameraShake: !settings.cameraShake})}
              className={`rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
                settings.cameraShake
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.cameraShake ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Reset Save */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">Offline Local Storage Save</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-rose-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Progress
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="rounded-md bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
