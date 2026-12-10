import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Briefcase } from 'lucide.react';

export default async function RoadmapsPage() {
  const session = await getServerSession(authOptions);
  const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/roadmaps`, { cache: 'no-store' });
  const roadmaps = await res.json().catch(() => []);

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session?.user as any} />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8"><div><h1 className="text-3xl font-bold mb-2">Adaptive Roadmaps</h1><p className="text-gray-400">Personalized learning paths by domain and experience.</p></div><button className="px-6 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02]"><Briefcase className="w-4 h-4 mr-2" /> New Roadmap</button></div>
          <div className="space-y-4">
            {roadmaps.length ? roadmaps.map((r: any) => (
              <GlassCard key={r.id} className="p-6 hover:border-blue-500/50 transition-all"><div className="flex items-center justify-between mb-4"><h3 className="font-bold text-lg">{r.title}</h3><span className="text-xs px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20">{r.status}</span></div><p className="text-gray-400 mb-4">{r.careerGoal || 'Career goal not set'}</p><div className="flex items-center gap-4 text-sm text-gray-300"><span>{r.nodes?.length || 0} topics</span><span>{r.experienceLevel}</span></div></GlassCard>
            )) : <GlassCard className="p-16 text-center"><Briefcase className="w-12 h-12 mx-auto text-gray-700 mb-4" /><h3 className="font-bold text-lg mb-2">No roadmaps yet</h3><p className="text-gray-400">Create your first adaptive roadmap to get started.</p></GlassCard>}
          </div>
        </div>
      </div>
    </div>
  );
}
