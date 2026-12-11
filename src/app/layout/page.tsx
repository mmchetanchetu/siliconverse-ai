import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { LayoutPlayground } from '@/components/LayoutPlayground';
import { DOMAINS } from '@/types';

export default function LayoutPage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Physical Design Layout</h2>
              <p className="text-gray-400">
                Hands-on layout editing with SKY130 design rules. Practice floorplanning,
                placement, and DRC checking in your browser.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                Free Tool: Magic + SKY130
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Playground - Main Area */}
            <div className="lg:col-span-8">
              <GlassCard className="p-0 h-[700px]">
                <LayoutPlayground />
              </GlassCard>
            </div>

            {/* Right Sidebar - Challenges & Info */}
            <div className="lg:col-span-4 space-y-6">
              {/* Quick Facts */}
              <GlassCard className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-blue-400" />
                  SKY130 Design Rules
                </h3>
                <div className="space-y-4 text-sm text-gray-300">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Lambda (λ)</span>
                    <span className="font-mono text-blue-400">0.45μm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min. Metal Width</span>
                    <span className="font-mono text-blue-400">2λ (0.9μm)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min. Poly Width</span>
                    <span className="font-mono text-blue-400">2λ (0.9μm)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min. Contact Size</span>
                    <span className="font-mono text-blue-400">2λ × 2λ</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">NWell Min Width</span>
                    <span className="font-mono text-blue-400">6λ (2.7μm)</span>
                  </div>
                </div>
              </GlassCard>

              {/* Challenges */}
              <GlassCard className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Play className="w-5 h-5 text-green-400" />
                  Layout Challenges
                </h3>
                <div className="space-y-3">
                  {challenges.map((challenge) => (
                    <div
                      key={challenge.id}
                      className="p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer group"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400">
                          {challenge.icon}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-white">{challenge.title}</div>
                          <div className="text-xs text-gray-400 mt-1">{challenge.description}</div>
                        </div>
                        <div className="text-xs font-bold text-blue-400">{challenge.xp}XP</div>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Learning Resources */}
              <GlassCard className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Info className="w-5 h-5 text-blue-400" />
                  Free Tools & Resources
                </h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-sm font-bold">
                      M
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">Magic VLSI</h4>
                      <div className="text-xs text-gray-400">Open-source layout editor</div>
                    </div>
                    <a href="http://opencircuitdesign.com/magic/" className="text-xs text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                      Learn more →
                    </a>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-sm font-bold">
                      K
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">KLayout</h4>
                      <div className="text-xs text-gray-400">Layout viewer & editor</div>
                    </div>
                    <a href="https://www.klayout.de/" className="text-xs text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                      Learn more →
                    </a>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-sm font-bold">
                      S
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">SKY130 PDK</h4>
                      <div className="text-xs text-gray-400">Open-source PDK from Google</div>
                    </div>
                    <a href="https://github.com/GoogleCloudPlatform/sky130" className="text-xs text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                      Learn more →
                    </a>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-sm font-bold">
                      N
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-white">ngspice</h4>
                      <div className="text-xs text-gray-400">Circuit simulation</div>
                    </div>
                    <a href="https://ngspice.sourceforge.io/" className="text-xs text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                      Learn more →
                    </a>
                  </div>
                </div>
              </GlassCard>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const challenges = [
  {
    id: 'inv-layout',
    title: 'Inverter Layout',
    description: 'Draw a CMOS inverter with 1 NMOS + 1 PMOS',
    icon: '⚡',
    xp: 50,
  },
  {
    id: 'cc-pair',
    title: 'Common Centroid',
    description: 'Create 2×2 common centroid capacitor pair',
    icon: '⚖️',
    xp: 100,
  },
  {
    id: 'guard-ring',
    title: 'Guard Ring Design',
    description: 'Add guard rings around sensitive analog block',
    icon: '🛡️',
    xp: 75,
  },
  {
    id: 'drc-fix',
    title: 'DRC Debugging',
    description: 'Fix layout with DRC violations',
    icon: '🔍',
    xp: 150,
  },
];