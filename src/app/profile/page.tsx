import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { User, Badge, Certificate, Award, BarChart3 } from 'lucide.react';

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <div className="text-center">Please sign in to view your profile.</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session.user as any} />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-16 h-16 rounded-full bg-gradient-electric flex items-center justify-center text-navy-900 font-bold text-2xl">
              {(session.user as any)?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{session.user.name || 'User'}</h1>
              <p className="text-gray-400">{session.user.email || ''}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Profile Stats */}
            <GlassCard className="p-6">
              <h2 className="text-xl font-bold mb-6">
                <BarChart3 className="w-5 h-5 mr-2 text-blue-400" /> Overview
              </h2>
              <div className="space-y-6">
                <div className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                  <span className="text-gray-400 text-sm">Learning Streak</span>
                  <span className="text-xl font-bold text-green-400">7 days</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                  <span className="text-gray-400 text-sm">Interviews Taken</span>
                  <span className="text-xl font-bold text-blue-400">5</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                  <span className="text-gray-400 text-sm">Content Completed</span>
                  <span className="text-xl font-bold text-white">12</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                  <span className="text-gray-400 text-sm">Avg Score</span>
                  <span className="text-xl font-bold text-white">84/100</span>
                </div>
              </div>
            </GlassCard>

            {/* Subscription */}
            <GlassCard className="p-6">
              <h2 className="text-xl font-bold mb-6">
                <Award className="w-5 h-5 mr-2 text-yellow-400" /> Subscription
              </h2>
              <div className="p-4 rounded-lg border border-blue-500/20 bg-blue-500/10">
                <h3 className="font-bold text-blue-400 mb-2">Free Tier</h3>
                <p className="text-gray-300 text-sm mb-3">Learning content, limited interviews, community access</p>
                <button className="w-full py-2 bg-gradient-electric text-navy-900 font-semibold rounded-lg text-sm hover:scale-[1.02] transition-all">
                  Upgrade to Premium ($19/month)
                </button>
              </div>
            </GlassCard>
          </div>

          {/* Badges */}
          <GlassCard className="mt-8 p-6">
            <h2 className="text-xl font-bold mb-6">
              <Badge className="w-5 h-5 mr-2 text-yellow-400" /> Badges & Achievements
            </h2>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
              {[
                { name: 'First Steps', icon: '👋', earned: true },
                { name: 'Helpful', icon: '💡', earned: false },
                { name: 'Interview Pro', icon: '🎤', earned: false },
                { name: 'Domain Expert', icon: '🎯', earned: false },
                { name: 'Streak Master', icon: '🔥', earned: false },
                { name: 'VLSI Master', icon: '🏆', earned: false },
              ].map((b, i) => (
                <div key={i} className="flex flex-col items-center gap-2 p-3 rounded-lg border transition-all hover:border-blue-500/50 group">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${b.earned ? 'bg-yellow-500/20 border border-yellow-500/50' : 'bg-white/5 border border-white/10'}`}>
                    <span className="text-xl">{b.icon}</span>
                  </div>
                  <span className={`text-xs font-medium ${b.earned ? 'text-green-400' : 'text-gray-500'}`}>
                    {b.name}
                  </span>
                  {!b.earned && <span className="text-[10px] text-gray-500">Locked</span>}
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Certifications */}
          <GlassCard className="mt-8 p-6">
            <h2 className="text-xl font-bold mb-6">
              <Certificate className="w-5 h-5 mr-2 text-green-400" /> Certifications
            </h2>
            <div className="space-y-4">
              {[
                { title: 'Design Verification Fundamentals', domain: 'Design Verification', date: '2024-11-15' },
                { title: 'STA Mastery', domain: 'STA', date: '2024-10-20' },
              ].map((c, i) => (
                <div key={i} className="flex items-center justify-between p-4 bg-navy-800/50 rounded-lg border border-white/10">
                  <div>
                    <div className="font-medium text-white">{c.title}</div>
                    <div className="text-sm text-gray-400">{c.domain} • {c.date}</div>
                  </div>
                  <button className="text-xs text-blue-400 hover:text-blue-300 underline">Verify</button>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
