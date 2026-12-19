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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-md safe-p sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-3xl bg-slate-900/82 backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(2,6,23,0.55)] overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-sky-500/15 via-transparent to-cyan-500/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/25">
              <Sliders className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Settings</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Sensitivity, FOV, graphics quality, audio, and local save data
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 sm:px-6 pt-3.5 sm:pt-5 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl bg-white/[0.06] border border-white/10 p-1">
            {[
              {id: 'controls', label: 'Controls', icon: Gamepad2},
              {id: 'graphics', label: 'Graphics', icon: Monitor},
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
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {tab === 'controls' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold mb-2.5">
                    <span>FPS Mouse Sensitivity</span>
                    <span className="text-sky-300 tabular-nums">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                    <span>Precision 0.2x</span>
                    <span>Fast 2.5x</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold mb-2.5">
                    <span>Touch &amp; Steering Sens</span>
                    <span className="text-sky-300 tabular-nums">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                    <span>Steady 0.4x</span>
                    <span>Responsive 2.2x</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold mb-2.5">
                  <span>Camera Field of View (FOV)</span>
                  <span className="text-sky-300 tabular-nums">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={95}
                  value={settings.fov}
                  onChange={(e) =>
                    onUpdateSettings({...settings, fov: Number(e.target.value)})
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                  <span>60° Narrow</span>
                  <span>75° Standard</span>
                  <span>95° Wide</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {key: 'invertY' as const, title: 'Invert Y-Axis', sub: 'FPS look pitch', val: settings.invertY},
                  {key: 'autoSprint' as const, title: 'Auto-Sprint', sub: 'Strike FPS', val: settings.autoSprint},
                  {key: 'showControlsHints' as const, title: 'Control Hints', sub: 'On-screen tips', val: settings.showControlsHints},
                ].map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() => onUpdateSettings({...settings, [toggle.key]: !toggle.val})}
                    className="flex items-center justify-between rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 px-4 py-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{toggle.title}</div>
                      <div className="text-[11px] text-slate-400">{toggle.sub}</div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        toggle.val
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {toggle.val ? 'On' : 'Off'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-slate-950/45 border border-white/10 p-4">
                <div className="text-xs font-semibold text-sky-300 mb-2">Controls Reference</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div><strong className="text-white">Metro Sprint:</strong> A/D Steer · W/Space Jump · S Roll</div>
                  <div><strong className="text-white">Apex Nitro / Cobalt GP:</strong> A/D Steer · Space/W Nitro · S Brake</div>
                  <div><strong className="text-white">Strike Protocol:</strong> WASD Move · Mouse Aim · R Reload</div>
                  <div><strong className="text-white">Casefile Zero:</strong> Click 3D Evidence · Drag Orbit</div>
                </div>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2.5">
                  3D Rendering Quality
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'balanced', 'performance'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, graphicsQuality: q})}
                      className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-sky-500 text-white border-sky-400 shadow-sm shadow-sky-500/30'
                          : 'bg-white/[0.05] text-slate-300 border-white/10 hover:bg-white/[0.1]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2.5">
                  Atmosphere Theme
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(SKY_THEME_CONFIG) as SkyTheme[]).map((themeKey) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, skyTheme: themeKey})}
                      className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        settings.skyTheme === themeKey
                          ? 'bg-sky-500 text-white border-sky-400 shadow-sm shadow-sky-500/30'
                          : 'bg-white/[0.05] text-slate-300 border-white/10 hover:bg-white/[0.1]'
                      }`}
                    >
                      {SKY_THEME_CONFIG[themeKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-white/[0.05] border border-white/10 px-4 py-3.5">
                <div>
                  <div className="text-xs font-semibold text-white">Dynamic Camera Shake</div>
                  <div className="text-[11px] text-slate-400">
                    Impact feedback during boosts, gunfire, and crashes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({...settings, cameraShake: !settings.cameraShake})
                  }
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    settings.cameraShake
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {settings.cameraShake ? 'On' : 'Off'}
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-5 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">Master Audio</div>
                  <div className="text-xs text-slate-400">
                    Procedural offline Web Audio sound effects
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                    soundEnabled
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-white/10 text-slate-400'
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
                  <span>Volume</span>
                  <span className="text-sky-300">{Math.round(settings.soundVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.soundVolume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({...settings, soundVolume: Number(e.target.value) / 100})
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">Restore Default Settings</div>
                  <div className="text-[11px] text-slate-400">
                    Resets sensitivity, FOV, and graphics without erasing progress
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({...DEFAULT_SETTINGS})}
                  className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Reset Settings
                </button>
              </div>

              <div className="rounded-2xl bg-rose-500/10 border border-rose-400/25 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">Offline Local Save</div>
                  <div className="text-[11px] text-slate-300">
                    Clears scores, coins, vehicles, skins, and missions
                  </div>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 px-4 py-2 text-xs font-semibold text-rose-200 transition cursor-pointer"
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
                      className="rounded-full bg-rose-500 hover:bg-rose-400 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Confirm Wipe
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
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
