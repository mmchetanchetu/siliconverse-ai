import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Award, BarChart3, Badge, BadgeCheck, Flame } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return (
      <div className="min-h-screen bg-navy-900 text-white flex items-center justify-center">
        <div className="text-center space-y-4">
          <p>Please sign in to view your profile.</p>
          <Link href="/auth" className="inline-block px-5 py-2.5 rounded-lg bg-gradient-electric text-navy-900 font-bold">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  let profile: any = null;
  let certifications: any[] = [];
  try {
    profile = await db.profile.findUnique({ where: { id: session.user.id } });
    certifications = await db.certification.findMany({
      where: { user_id: session.user.id, is_revoked: false },
      include: { domain: true },
      orderBy: { issued_at: 'desc' },
    });
  } catch (error) {
    console.error('Failed to load profile:', error);
  }

  const name = profile?.name || session.user.name || 'User';
  const email = profile?.email || session.user.email || '';
  const user = { name, email, image: profile?.avatar_url || (session.user as any).image };

  const badges = [
    { name: 'First Steps', icon: '👋', earned: (profile?.total_xp ?? 0) >= 0 },
    { name: 'Helpful', icon: '💡', earned: (profile?.total_xp ?? 0) >= 100 },
    { name: 'Interview Pro', icon: '🎤', earned: (profile?.total_xp ?? 0) >= 500 },
    { name: 'Domain Expert', icon: '🎯', earned: (profile?.current_level ?? 1) >= 5 },
    { name: 'Streak Master', icon: '🔥', earned: (profile?.longest_streak ?? 0) >= 7 },
    { name: 'VLSI Master', icon: '🏆', earned: (profile?.current_level ?? 1) >= 10 },
  ];

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={user as any} />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-16 h-16 rounded-full bg-gradient-electric flex items-center justify-center text-navy-900 font-bold text-2xl">
              {name.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{name}</h1>
              <p className="text-gray-400">{email}</p>
              {profile?.bio && <p className="text-sm text-gray-500 mt-1">{profile.bio}</p>}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Profile Stats */}
            <GlassCard className="p-6">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-400" /> Overview
              </h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-gray-400 text-sm flex items-center gap-2"><Flame className="w-4 h-4 text-orange-400" /> Current Streak</span>
                  <span className="text-xl font-bold text-green-400">{profile?.current_streak ?? 0} days</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-gray-400 text-sm">Longest Streak</span>
                  <span className="text-xl font-bold text-blue-400">{profile?.longest_streak ?? 0} days</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-gray-400 text-sm">Total XP</span>
                  <span className="text-xl font-bold text-white">{profile?.total_xp ?? 0}</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-400 text-sm">Current Level</span>
                  <span className="text-xl font-bold text-white">{profile?.current_level ?? 1}</span>
                </div>
              </div>
            </GlassCard>

            {/* Subscription */}
            <GlassCard className="p-6">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Award className="w-5 h-5 text-yellow-400" /> Subscription
              </h2>
              <div className="p-4 rounded-lg border border-blue-500/20 bg-blue-500/10">
                <h3 className="font-bold text-blue-400 mb-2 capitalize">{profile?.subscription_tier || 'free'} Tier</h3>
                <p className="text-gray-300 text-sm mb-3">
                  {profile?.subscription_tier === 'free' || !profile?.subscription_tier
                    ? 'Learning content, limited interviews, community access'
                    : 'Full access to all SiliconVerse AI features'}
                </p>
                {(profile?.subscription_tier === 'free' || !profile?.subscription_tier) && (
                  <a
                    href="mailto:support@siliconverse.ai?subject=Premium%20Upgrade"
                    className="block text-center w-full py-2 bg-gradient-electric text-navy-900 font-semibold rounded-lg text-sm hover:scale-[1.02] transition-all"
                  >
                    Upgrade to Premium ($19/month)
                  </a>
                )}
              </div>
            </GlassCard>
          </div>

          {/* Badges */}
          <GlassCard className="mt-8 p-6">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Badge className="w-5 h-5 text-yellow-400" /> Badges &amp; Achievements
            </h2>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
              {badges.map((b) => (
                <div key={b.name} className="flex flex-col items-center gap-2 p-3 rounded-lg border border-white/10 transition-all hover:border-blue-500/50 group">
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
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-green-400" /> Certifications
            </h2>
            {certifications.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-gray-400 mb-4">You haven&apos;t earned any certifications yet.</p>
                <Link href="/certifications" className="inline-block px-5 py-2.5 rounded-lg bg-gradient-electric text-navy-900 font-bold text-sm">
                  Browse Certifications
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {certifications.map((cert) => (
                  <div key={cert.id} className="flex items-center justify-between p-4 bg-navy-800/50 rounded-lg border border-white/10">
                    <div>
                      <div className="font-medium text-white">{cert.domain?.name || cert.certification_type}</div>
                      <div className="text-sm text-gray-400">
                        {cert.domain?.name || 'General'} • {new Date(cert.issued_at).toLocaleDateString()}
                      </div>
                    </div>
                    <Link href="/certifications" className="text-xs text-blue-400 hover:text-blue-300 underline">
                      Verify
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          <div className="mt-8">
            <Link href="/settings" className="inline-block px-5 py-2.5 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
              Edit profile settings
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
