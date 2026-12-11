import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { FileText, Target } from 'lucide-react';

export default function ResumePage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Resume & Job Readiness</h1>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <GlassCard className="p-8"><h2 className="text-xl font-bold mb-6"><FileText className="w-5 h-5 mr-2 text-blue-400" /> Upload Resume</h2><p className="text-gray-400 mb-6">Get an ATS score and skill gap analysis instantly.</p><div className="border-2 border-dashed border-white/10 rounded-xl p-10 text-center hover:border-blue-500/50 transition-all cursor-pointer group"><div className="w-12 h-12 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-500/20 transition-colors"><FileText className="w-6 h-6 text-blue-400" /></div><p className="font-medium text-white mb-2">Click to upload PDF</p><p className="text-xs text-gray-500">PDF • Max 5MB</p></div><button className="mt-6 w-full py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02] transition-all">Analyze Resume</button></GlassCard>
            <GlassCard className="p-8"><h2 className="text-xl font-bold mb-6">Job Readiness Score</h2><div className="mb-8"><div className="flex items-center justify-between mb-2"><span className="text-gray-400 text-sm">Overall Readiness</span><span className="text-2xl font-bold text-blue-400">72/100</span></div><div className="w-full h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: '72%' }} /></div></div><div className="space-y-4">{['ATS Compatibility', 'Skill Match', 'Experience Level'].map((label, i) => <div key={label} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0"><div><div className="text-sm font-medium text-white">{label}</div><div className="text-xs text-gray-500">Needs improvement</div></div><span className="text-sm font-bold text-yellow-400">{[85, 68, 60][i]}</span></div>)}</div></GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
