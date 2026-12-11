import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Award, Certificate } from 'lucide-react';

export default function CertificationsPage() {
  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div><h1 className="text-3xl font-bold mb-2">Certifications</h1><p className="text-gray-400">Your verifiable credentials from SiliconVerse AI.</p></div>
            <button className="px-6 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"><Certificate className="w-4 h-4" /> View All</button>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { title: 'Design Verification Fundamentals', domain: 'Design Verification', type: 'Learning', issued: '2024-11-15' },
              { title: 'NVIDIA Mock DV Interview', domain: 'Design Verification', type: 'Interview', issued: '2024-10-20' },
              { title: 'STA Mastery', domain: 'STA', type: 'Skill Assessment', issued: '2024-09-05' },
            ].map((cert, i) => (
              <GlassCard key={i} className="p-6 hover:border-blue-500/50 transition-all group">
                <div className="w-14 h-14 rounded-xl bg-blue-500/10 flex items-center justify-center mb-6 group-hover:bg-blue-500/20 transition-colors"><Award className="w-7 h-7 text-blue-400" /></div>
                <h3 className="font-bold text-lg mb-2">{cert.title}</h3>
                <div className="flex items-center gap-2 text-xs text-gray-400 mb-4"><span className="px-2 py-0.5 rounded bg-white/10 border border-white/10">{cert.domain}</span><span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">{cert.type}</span></div>
                <div className="flex items-center justify-between text-sm text-gray-300 mb-6"><span>Issued: {cert.issued}</span><span className="text-green-400 font-medium">Active</span></div>
                <div className="flex gap-3"><button className="flex-1 py-2.5 border border-white/10 rounded-lg text-sm font-medium text-gray-300 hover:bg-white/5 transition-all">Download PDF</button><button className="flex-1 py-2.5 bg-gradient-electric text-navy-900 text-sm font-semibold rounded-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-1">Verify</button></div>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
