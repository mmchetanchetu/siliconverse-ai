import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { CheckCircle, TrendingDown } from 'lucide-react';

export default async function InterviewResultPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/interviews/${params.id}/result`, { cache: 'no-store' });
  const data = await res.json();

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session?.user as any} />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Interview Results</h1>
          <GlassCard className="p-10 text-center mb-10">
            <div className="flex items-center justify-center gap-4 mb-6"><div className="text-6xl font-bold text-blue-400">{data.overall_score}</div><div className="text-xs font-medium text-gray-500">/ 100</div></div>
            <p className="text-lg text-gray-300 mb-4">Interview completed.</p>
          </GlassCard>
          <div className="grid md:grid-cols-2 gap-6 mb-10">
            {[
              { label: 'Technical Accuracy', value: data.technical_accuracy || 0, color: 'text-green-400' },
              { label: 'Completeness', value: data.completeness || 0, color: 'text-blue-400' },
              { label: 'Confidence', value: data.confidence || 0, color: 'text-blue-400' },
              { label: 'Communication', value: data.communication || 0, color: 'text-blue-400' },
            ].map((s) => (
              <GlassCard key={s.label} className="p-6"><div className="flex items-center justify-between mb-4"><span className="font-medium text-white">{s.label}</span><span className="text-2xl font-bold {s.color}">{s.value}</span></div><div className="w-full h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-blue-500 to-green-400 rounded-full" style={{ width: `${s.value}%` }} /></div></GlassCard>
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            <GlassCard className="p-6"><h3 className="font-bold text-green-400 mb-4 flex items-center gap-2"><CheckCircle className="w-4 h-4" /> Strengths</h3><ul className="space-y-3 text-sm text-gray-300">{['Strong fundamentals', 'Clear communication'].map((s, i) => <li key={i} className="flex items-start gap-2"><span className="text-green-400 mt-0.5">✓</span>{s}</li>)}</ul></GlassCard>
            <GlassCard className="p-6"><h3 className="font-bold text-yellow-400 mb-4 flex items-center gap-2"><TrendingDown className="w-4 h-4" /> Improve</h3><ul className="space-y-3 text-sm text-gray-300">{['Formal verification', 'Physical design'].map((s, i) => <li key={i} className="flex items-start gap-2"><span className="text-yellow-400 mt-0.5">▲</span>{s}</li>)}</ul></GlassCard>
          </div>
          <div className="mt-10 flex gap-3"><button className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02]">Take Another</button><button className="flex-1 py-4 border border-white/10 bg-navy-800/50 text-white font-bold rounded-xl hover:bg-white/5">View Roadmap</button></div>
        </div>
      </div>
    </div>
  );
}
