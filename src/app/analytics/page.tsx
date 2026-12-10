import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';
import { Activity, Flame, Target, TrendingUp } from 'lucide.react';

export default async function AnalyticsPage() {
  const session = await getServerSession(authOptions);
  const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/progress?type=dashboard`, { cache: 'no-store' });
  const stats = await res.json().catch(() => ({}));

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session?.user as any} />
      <Navigation />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Progress Analytics</h1>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
            <GlassCard className="p-6"><div className="flex items-center justify-between"><div><div className="text-gray-400 text-xs uppercase tracking-wider">Courses Completed</div><div className="text-2xl font-bold text-white">{stats.content_completed || 0}</div></div><Activity className="w-8 h-8 text-blue-400" /></div></GlassCard>
            <GlassCard className="p-6"><div className="flex items-center justify-between"><div><div className="text-gray-400 text-xs uppercase tracking-wider">Learning Streak</div><div className="text-2xl font-bold text-green-400">7 days</div></div><Flame className="w-8 h-8 text-green-400" /></div></GlassCard>
            <GlassCard className="p-6"><div className="flex items-center justify-between"><div><div className="text-gray-400 text-xs uppercase tracking-wider">Interviews</div><div className="text-2xl font-bold text-blue-400">{stats.total_interviews || 0}</div></div><Target className="w-8 h-8 text-blue-400" /></div></GlassCard>
            <GlassCard className="p-6"><div className="flex items-center justify-between"><div><div className="text-gray-400 text-xs uppercase tracking-wider">Avg Score</div><div className="text-2xl font-bold text-white">{stats.avg_score || 0}/100</div></div><TrendingUp className="w-8 h-8 text-blue-400" /></div></GlassCard>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <GlassCard className="lg:col-span-2 p-6"><h2 className="text-xl font-bold mb-6">Skill Radar</h2><SkillRadar data={stats.skill_scores || []} /></GlassCard>
            <GlassCard className="p-6"><h2 className="text-xl font-bold mb-6">AI Recommendations</h2><div className="space-y-4">{['Review UVM Register Model', 'Practice STA timing analysis', 'Complete Physical Design module'].map((r, i) => <div key={i} className="flex items-start gap-3 py-3 border-b border-white/5 last:border-0"><span className="w-2 h-2 rounded-full bg-green-400 mt-1.5" /><div className="text-sm text-gray-300">{r}</div></div>)}</div></GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
