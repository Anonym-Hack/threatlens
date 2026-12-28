import { RotateCcw, Sliders } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader } from '../components/ui';
import { Reveal } from '../components/Reveal';

export default function Settings() {
  const { settings, updateSettings, resetSettings } = useApp();

  return (
    <div className="mx-auto max-w-[920px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Customize motion effects, smooth scrolling, and default analysis behavior."
      >
        <button
          type="button"
          onClick={resetSettings}
          className="btn btn-glass btn-sm"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset defaults
        </button>
      </PageHeader>

      <Reveal>
        <div className="glass space-y-6 rounded-[2rem] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sliders className="h-4 w-4 text-[#c9c2ff]" />
            <span>Interface &amp; Motion</span>
          </div>

          <label className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-sm font-medium text-white">Motion &amp; blur effects</p>
              <p className="text-xs text-white/55">
                Enable glassmorphism motion blur, hover sweeps, and scroll-linked parallax.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.motionEffects}
              onChange={(e) => updateSettings({ motionEffects: e.target.checked })}
              className="h-5 w-5 accent-[#9e94ff]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-sm font-medium text-white">Smooth scrolling (Lenis)</p>
              <p className="text-xs text-white/55">
                Use inertial smooth scrolling across pages.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.smoothScroll}
              onChange={(e) => updateSettings({ smoothScroll: e.target.checked })}
              className="h-5 w-5 accent-[#9e94ff]"
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-white">Default scan mode</p>
              <p className="text-xs text-white/55">
                Choose between real on-device pixel heuristics or deterministic demo mode.
              </p>
            </div>
            <div className="flex gap-2">
              {(['heuristic', 'demo'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSettings({ defaultScanMode: mode })}
                  className={`btn btn-sm ${
                    settings.defaultScanMode === mode ? 'btn-primary' : 'btn-glass'
                  }`}
                >
                  {mode === 'heuristic' ? 'Heuristic' : 'Demo'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
