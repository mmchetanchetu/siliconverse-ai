import Link from 'next/link';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Search } from 'lucide-react';

const domains = [
  { name: 'Design Verification', slug: 'design-verification', color: 'blue', icon: '🔍', topicCount: 12 },
  { name: 'RTL Design', slug: 'rtl-design', color: 'silicon', icon: '⚡', topicCount: 8 },
  { name: 'Physical Design', slug: 'physical-design', color: 'green', icon: '📐', topicCount: 7 },
  { name: 'Analog Layout', slug: 'analog-layout', color: 'blue', icon: '🔌', topicCount: 6 },
  { name: 'STA', slug: 'sta', color: 'silicon', icon: '⏱️', topicCount: 5 },
  { name: 'DFT', slug: 'dft', color: 'green', icon: '🧪', topicCount: 5 },
];

export default function LearningHubPage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
            <div><h1 className="text-3xl font-bold mb-2">Learning Hub</h1><p className="text-gray-400">Master VLSI domains with original AI-generated content.</p></div>
            <div className="relative w-full md:w-72"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" /><input type="text" placeholder="Search topics, concepts..." className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
          </div>
          <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6 mb-12">
            {domains.map((d) => (
              <Link key={d.slug} href={`/learning-hub/${d.slug}`} className="group"><GlassCard className="p-8 hover:border-blue-500/50 transition-all cursor-pointer"><div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-6 group-hover:bg-blue-500/20 transition-colors"><span className="text-2xl">{d.icon}</span></div><h3 className="font-semibold text-lg mb-2">{d.name}</h3><p className="text-sm text-gray-400 mb-4">{d.topicCount} topics</p><div className="flex items-center justify-between"><span className="text-xs px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20">{d.color}</span><span className="w-4 h-4 text-gray-500 group-hover:text-blue-400 transition-colors">→</span></div></GlassCard></Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
