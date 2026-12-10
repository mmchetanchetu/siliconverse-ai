import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { SkillRadar } from '@/components/SkillRadar';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  let stats: any = null;
  let streak = 0;

  try {
    const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/progress?type=dashboard`, {
      cache: 'no-store',
      headers: { Cookie: (session as any)?.token ? `next-auth.session-token=${(session as any).token}` : '' },
    });
    stats = await res.json();
  } catch {}

  try {
    const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/progress?type=streak`, {
      cache: 'no-store',
    });
    const sd = await res.json();
    streak = sd.streak || 0;
  } catch {}

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session?.user as any} />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
            <GlassCard className="p-6">
              <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Learning Streak</div>
              <div className="text-3xl font-bold text-blue-400">{streak} days</div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Content Completed</div>
              <div className="text-3xl font-bold text-white">{stats?.content_completed || 0}</div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Interviews</div>
              <div className="text-3xl font-bold text-green-400">{stats?.total_interviews || 0}</div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Avg Score</div>
              <div className="text-3xl font-bold text-white">{stats?.avg_score || 0}/100</div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <GlassCard className="lg:col-span-2 p-6">
              <h2 className="text-xl font-bold mb-6">Skill Overview</h2>
              <SkillRadar data={stats?.skill_scores?.map((s: any) => ({ domain: s.domain, score: s.score })) || []} />
            </GlassCard>

            <GlassCard className="p-6">
              <h2 className="text-xl font-bold mb-6">Quick Actions</h2>
              <div className="space-y-3">
                <button className="w-full py-3 bg-gradient-electric text-navy-900 font-semibold rounded-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  Start Interview
                </button>
                <button className="w-full py-3 border border-white/10 bg-navy-800/50 text-white font-semibold rounded-lg hover:bg-white/5 transition-all flex items-center justify-center gap-2">
                  Browse Learning
                </button>
                <button className="w-full py-3 border border-white/10 bg-navy-800/50 text-white font-semibold rounded-lg hover:bg-white/5 transition-all flex items-center justify-center gap-2">
                  AI Assistant
                </button>
              </div>
            </GlassCard>
          </div>

          <GlassCard className="mt-8 p-6">
            <h2 className="text-xl font-bold mb-6">Recent Activity</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-4 py-3 border-b border-white/5">
                <div className="w-2 h-2 rounded-full bg-blue-400" />
                <div className="flex-1">
                  <div className="font-medium text-white">Completed: SystemVerilog Basics</div>
                  <div className="text-sm text-gray-400">Design Verification • 2h ago</div>
                </div>
                <span className="text-green-400 text-sm">+15 skill</span>
              </div>
              <div className="flex items-center gap-4 py-3 border-b border-white/5">
                <div className="w-2 h-2 rounded-full bg-green-400" />
                <div className="flex-1">
                  <div className="font-medium text-white">Interview: NVIDIA Mock DV</div>
                  <div className="text-sm text-gray-400">Score: 87/100 • 1d ago</div>
                </div>
                <span className="text-blue-400 text-sm">Completed</span>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
