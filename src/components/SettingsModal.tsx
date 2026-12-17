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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-5">
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto bg-[#070b14] border-2 border-white shadow-[6px_6px_0px_0px_#2563eb] p-4 sm:p-6">
        <div className="flex items-center justify-between pb-3.5 border-b-2 border-white/20">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                System Settings &amp; Controls
              </h2>
              <p className="text-[11px] font-medium text-slate-300">
                Sensitivity, FOV, 3D graphics, sky lighting, and local storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="bg-white text-black hover:bg-blue-50 border-2 border-black shadow-[3px_3px_0px_0px_#2563eb] p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-black border-2 border-white p-1.5">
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
                className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-extrabold uppercase transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white border-2 border-white shadow-[2px_2px_0px_0px_#000000]'
                    : 'text-slate-300 border-2 border-transparent hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-4">
          {tab === 'controls' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-3.5">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase text-white mb-2">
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
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-400">
                    <span>Precision 0.2x</span>
                    <span>Fast 2.5x</span>
                  </div>
                </div>

                <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-3.5">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase text-white mb-2">
                    <span>Touch &amp; Steering Sens</span>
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
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-400">
                    <span>Steady 0.4x</span>
                    <span>Responsive 2.2x</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-3.5">
                <div className="flex items-center justify-between text-xs font-extrabold uppercase text-white mb-2">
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
                <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-400">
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
                    sub: 'On-screen hints',
                    val: settings.showControlsHints,
                  },
                ].map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({...settings, [toggle.key]: !toggle.val})
                    }
                    className="flex items-center justify-between bg-[#0b1120] border-2 border-white shadow-[3px_3px_0px_0px_#000000] px-3 py-2.5 text-left cursor-pointer hover:border-blue-400"
                  >
                    <div>
                      <div className="text-xs font-extrabold uppercase text-white">{toggle.title}</div>
                      <div className="text-[10px] text-slate-400">{toggle.sub}</div>
                    </div>
                    <span
                      className={`border-2 px-2 py-0.5 text-[11px] font-extrabold ${
                        toggle.val
                          ? 'bg-blue-600 text-white border-white'
                          : 'bg-black text-slate-400 border-white/40'
                      }`}
                    >
                      {toggle.val ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="bg-black border-2 border-blue-500 shadow-[4px_4px_0px_0px_#2563eb] p-3.5">
                <div className="text-xs font-extrabold uppercase text-blue-400 mb-2">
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
                    Aim/Fire · Right-Click ADS · R Reload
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
                <div className="text-xs font-extrabold uppercase text-white mb-2">
                  3D WebGL Rendering Quality
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'balanced', 'performance'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, graphicsQuality: q})}
                      className={`py-2.5 text-xs font-extrabold uppercase border-2 transition-colors cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-blue-600 text-white border-white shadow-[3px_3px_0px_0px_#000000]'
                          : 'bg-[#0b1120] text-slate-300 border-white/60 hover:border-blue-400'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-extrabold uppercase text-white mb-2">
                  City Skyline &amp; Atmosphere Theme
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(SKY_THEME_CONFIG) as SkyTheme[]).map((themeKey) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => onUpdateSettings({...settings, skyTheme: themeKey})}
                      className={`py-2.5 px-2 text-xs font-extrabold uppercase border-2 transition-colors cursor-pointer ${
                        settings.skyTheme === themeKey
                          ? 'bg-white text-black border-black shadow-[3px_3px_0px_0px_#2563eb]'
                          : 'bg-[#0b1120] text-slate-300 border-white/60 hover:border-blue-400'
                      }`}
                    >
                      {SKY_THEME_CONFIG[themeKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] px-4 py-3">
                <div>
                  <div className="text-xs font-extrabold uppercase text-white">Dynamic Camera Shake</div>
                  <div className="text-[11px] text-slate-400">
                    Impact feedback during takedowns, gunfire, and crashes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({...settings, cameraShake: !settings.cameraShake})
                  }
                  className={`border-2 px-3 py-1.5 text-xs font-extrabold uppercase cursor-pointer ${
                    settings.cameraShake
                      ? 'bg-blue-600 text-white border-white'
                      : 'bg-black text-slate-400 border-white/50'
                  }`}
                >
                  {settings.cameraShake ? 'ON' : 'OFF'}
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-extrabold uppercase text-white">
                    Master Synth &amp; Weapon Audio
                  </div>
                  <div className="text-xs text-slate-400">
                    Procedural offline Web Audio sound effects
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`flex items-center gap-1.5 border-2 px-3 py-2 text-xs font-extrabold uppercase cursor-pointer ${
                    soundEnabled
                      ? 'bg-blue-600 text-white border-white'
                      : 'bg-black text-slate-400 border-white/50'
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
                <div className="flex justify-between text-xs font-bold uppercase text-slate-300 mb-2 tabular-nums">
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
            <div className="space-y-3.5">
              <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase text-white">
                    Restore Default Settings
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Resets sensitivity, FOV, and graphics without erasing coins or unlocks
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({...DEFAULT_SETTINGS})}
                  className="bg-white text-black hover:bg-blue-50 border-2 border-black shadow-[3px_3px_0px_0px_#2563eb] px-3.5 py-2 text-xs font-extrabold uppercase cursor-pointer"
                >
                  Reset Settings
                </button>
              </div>

              <div className="bg-[#0b1120] border-2 border-white shadow-[4px_4px_0px_0px_#000000] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase text-white">
                    Offline Local Storage Save
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Clears high scores, coins, cars, skins, and solved casefiles
                  </div>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 bg-black hover:bg-rose-950/60 border-2 border-rose-400 px-3 py-2 text-xs font-extrabold uppercase text-rose-300 cursor-pointer"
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
                      className="bg-rose-600 hover:bg-rose-500 border-2 border-white px-3 py-1.5 text-xs font-extrabold uppercase text-white cursor-pointer"
                    >
                      Confirm Wipe
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="bg-black border-2 border-white px-2.5 py-1.5 text-xs font-bold uppercase text-slate-300 cursor-pointer"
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
