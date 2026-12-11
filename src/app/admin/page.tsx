import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Users, BarChart3, Search, AlertTriangle, TrendingUp, Mail } from 'lucide-react';

const adminModules = [
  { id: 'users', label: 'Users', icon: Users, desc: 'User management & engagement' },
  { id: 'metrics', label: 'Metrics', icon: BarChart3, desc: 'Platform analytics' },
  { id: 'search-trends', label: 'Search Trends', icon: Search, desc: 'Most searched topics' },
  { id: 'content-gaps', label: 'Content Gaps', icon: AlertTriangle, desc: 'AI topic suggestions' },
  { id: 'interview-analytics', label: 'Interview Analytics', icon: Mail, desc: 'Performance by company' },
];

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!(session?.user as any)?.id) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <div className="text-center">Admin access required.</div>
      </div>
    );
  }

  // Check if user is admin (enterprise tier)
  const isAdmin = ((session as any)?.user?.subscriptionTier === 'enterprise');
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <GlassCard className="p-12 text-center">
          <AlertTriangle className="w-16 h-16 mx-auto text-yellow-500 mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Admin Access Required</h1>
          <p className="text-gray-400">Upgrade to Enterprise to access the admin dashboard.</p>
        </GlassCard>
      </div>
    );
  }

  const user = (session as any)?.user;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={user as any} />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

          <div className="grid md:grid-cols-3 gap-6 mb-10">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-gray-400 text-xs uppercase tracking-wider">Total Users</div>
                  <div className="text-2xl font-bold text-blue-400">—</div>
                </div>
                <Users className="w-8 h-8 text-blue-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-gray-400 text-xs uppercase tracking-wider">Interviews Today</div>
                  <div className="text-2xl font-bold text-green-400">—</div>
                </div>
                <TrendingUp className="w-8 h-8 text-green-400" />
              </div>
            </GlassCard>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-gray-400 text-xs uppercase tracking-wider">Content Gaps</div>
                  <div className="text-2xl font-bold text-yellow-400">—</div>
                </div>
                <AlertTriangle className="w-8 h-8 text-yellow-400" />
              </div>
            </GlassCard>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-bold mb-6">AI Content Suggestions</h2>
            <GlassCard className="p-6">
              <p className="text-gray-400 text-sm">
                Fetching AI content suggestions from {`/api/admin/ai-suggestions`}…
              </p>
            </GlassCard>
          </div>

          <div className="mt-10">
            <h2 className="text-xl font-bold mb-6">Admin Modules</h2>
            <div className="grid md:grid-cols-3 gap-4">
              {adminModules.map((m) => (
                <GlassCard key={m.id} className="p-6 hover:border-blue-500/50 transition-all cursor-pointer group">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4 group-hover:bg-blue-500/20 transition-colors">
                    <m.icon className="w-6 h-6 text-blue-400" />
                  </div>
                  <h4 className="font-semibold text-white mb-1">{m.label}</h4>
                  <p className="text-xs text-gray-400">{m.desc}</p>
                </GlassCard>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
