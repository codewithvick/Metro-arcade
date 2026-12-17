import {
  Database,
  Gamepad2,
  Monitor,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {DEFAULT_SETTINGS, SKY_THEME_CONFIG} from '../game/skins';
import type {GameSettings, GraphicsQuality, SkyTheme} from '../game/types';

type SettingsTab = 'controls' | 'graphics' | 'audio' | 'data';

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
  const [tab, setTab] = useState<SettingsTab>('controls');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl bg-[#070b14] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                System Settings & Controls
              </h2>
              <p className="text-[11px] text-slate-400">
                Customize sensitivity, FOV, graphics, sky lighting, and local storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 p-2 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl bg-[#0b1120] border border-white/12 p-1.5">
          {[
            {id: 'controls', label: 'Controls & Aim', icon: Gamepad2},
            {id: 'graphics', label: '3D Graphics', icon: Monitor},
            {id: 'audio', label: 'Audio', icon: Volume2},
            {id: 'data', label: 'Save Data', icon: Database},
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as SettingsTab)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-5">
          {tab === 'controls' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#0b1120] border border-white/12 p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-white mb-2">
                    <span>FPS Mouse Sensitivity</span>
                    <span className="text-blue-400 tabular-nums">
                      {settings.mouseSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={250}
                    value={Math.round(settings.mouseSensitivity * 100)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        mouseSensitivity: Number(e.target.value) / 100,
                      })
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                    <span>Precision 0.2x</span>
                    <span>Fast 2.5x</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b1120] border border-white/12 p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-white mb-2">
                    <span>Touch & Steering Sensitivity</span>
                    <span className="text-blue-400 tabular-nums">
                      {settings.touchSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={220}
                    value={Math.round(settings.touchSensitivity * 100)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        touchSensitivity: Number(e.target.value) / 100,
                      })
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                    <span>Steady 0.4x</span>
                    <span>Responsive 2.2x</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0b1120] border border-white/12 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-white mb-2">
                  <span>Camera Field of View (FOV)</span>
                  <span className="text-blue-400 tabular-nums">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={95}
                  value={settings.fov}
                  onChange={(e) =>
                    onUpdateSettings({...settings, fov: Number(e.target.value)})
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>60° Narrow</span>
                  <span>75° Standard</span>
                  <span>95° Wide</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    key: 'invertY' as const,
                    title: 'Invert Y-Axis',
                    sub: 'FPS look pitch',
                    val: settings.invertY,
                  },
                  {
                    key: 'autoSprint' as const,
                    title: 'Auto-Sprint',
                    sub: 'Strike FPS movement',
                    val: settings.autoSprint,
                  },
                  {
                    key: 'showControlsHints' as const,
                    title: 'Control Prompts',
                    sub: 'On-screen button hints',
                    val: settings.showControlsHints,
                  },
                ].map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({...settings, [toggle.key]: !toggle.val})
                    }
                    className="flex items-center justify-between rounded-xl bg-[#0b1120] border border-white/12 px-3.5 py-3 text-left cursor-pointer hover:border-white/25"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{toggle.title}</div>
                      <div className="text-[10px] text-slate-400">{toggle.sub}</div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                        toggle.val ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {toggle.val ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-black/50 border border-white/10 p-4">
                <div className="text-xs font-bold text-blue-400 mb-2">
                  Universal Controls Reference
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>
                    <strong className="text-white">Metro Sprint 3D:</strong> A/D Steer · W/Space
                    Jump · S Roll · Shift Board
                  </div>
                  <div>
                    <strong className="text-white">Apex Nitro / Cobalt GP:</strong> A/D Steer ·
                    Space/W Nitro · S Brake
                  </div>
                  <div>
                    <strong className="text-white">Strike Protocol FPS:</strong> WASD Move · Mouse
                    Aim/Fire · Right-Click ADS · R Reload · 1/2/3 Weapon
                  </div>
                  <div>
                    <strong className="text-white">Casefile Zero 3D:</strong> Click 3D Evidence ·
                    Drag Orbit Room
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-bold text-white mb-2">
                  3D WebGL Rendering Quality
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'balanced', 'performance'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, graphicsQuality: q})}
                      className={`rounded-lg py-2.5 text-xs font-bold border capitalize transition-colors cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-blue-600 text-white border-blue-400'
                          : 'bg-[#0b1120] text-slate-300 border-white/12 hover:border-white/30'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-white mb-2">
                  City Skyline & Atmosphere Theme
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(SKY_THEME_CONFIG) as SkyTheme[]).map((themeKey) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, skyTheme: themeKey})}
                      className={`rounded-lg py-2.5 px-2 text-xs font-bold border transition-colors cursor-pointer ${
                        settings.skyTheme === themeKey
                          ? 'bg-white text-black border-white'
                          : 'bg-[#0b1120] text-slate-300 border-white/12 hover:border-white/30'
                      }`}
                    >
                      {SKY_THEME_CONFIG[themeKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#0b1120] border border-white/12 px-4 py-3">
                <div>
                  <div className="text-xs font-bold text-white">Dynamic Camera Shake</div>
                  <div className="text-[11px] text-slate-400">
                    Impact feedback during takedowns, gunfire, and crashes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({...settings, cameraShake: !settings.cameraShake})
                  }
                  className={`rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    settings.cameraShake
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.cameraShake ? 'ON' : 'OFF'}
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="rounded-xl bg-[#0b1120] border border-white/12 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">Master Synth & Weapon Audio</div>
                  <div className="text-xs text-slate-400">
                    Procedural offline Web Audio sound effects
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
                    soundEnabled ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5" /> Enabled
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5" /> Muted
                    </>
                  )}
                </button>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-2 tabular-nums">
                  <span>Master Volume</span>
                  <span>{Math.round(settings.soundVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.soundVolume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({...settings, soundVolume: Number(e.target.value) / 100})
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0b1120] border border-white/12 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">Restore Default Settings</div>
                  <div className="text-[11px] text-slate-400">
                    Resets sensitivity, FOV, and graphics without erasing coins or unlocks
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({...DEFAULT_SETTINGS})}
                  className="rounded-lg bg-white text-black hover:bg-slate-200 px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  Reset Settings
                </button>
              </div>

              <div className="rounded-xl bg-[#0b1120] border border-white/12 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">Offline Local Storage Save</div>
                  <div className="text-[11px] text-slate-400">
                    Clears high scores, coins, cars, skins, and solved casefiles
                  </div>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-white/15 px-3 py-2 text-xs font-semibold text-rose-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset All Progress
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
                      Confirm Wipe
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
          )}
        </div>
      </div>
    </div>
  );
}
