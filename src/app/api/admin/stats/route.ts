import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const user = await db.profile.findUnique({ where: { id: userId } });
  if (!user || user.subscription_tier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      totalUsers,
      activeUsers,
      premiumUsers,
      totalInterviews,
      totalContent,
      totalCertifications,
      avgInterviewScore,
      topDomains,
    ] = await Promise.all([
      db.profile.count(),
      db.profile.count({ where: { last_active_date: { gte: weekAgo } } }),
      db.profile.count({ where: { subscription_tier: 'premium' } }),
      db.interview.count(),
      db.learningContent.count(),
      db.certification.count(),
      db.interview.aggregate({
        where: { total_score: { not: null } },
        _avg: { total_score: true },
      }),
      db.interview.groupBy({
        by: ['domain_id'],
        where: { domain_id: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { domain_id: 'desc' } },
        take: 5,
      }),
    ]);

    const topDomainsWithNames = await Promise.all(
      topDomains.map(async (d) => {
        const domain = d.domain_id
          ? await db.domain.findUnique({ where: { id: d.domain_id } })
          : null;
        return {
          domain: domain?.name || 'Unknown',
          count: d._count._all,
        };
      }),
    );

    return ok({
      totalUsers,
      activeUsers,
      premiumUsers,
      totalInterviews,
      totalContent,
      totalCertifications,
      avgInterviewScore: avgInterviewScore._avg.total_score
        ? Math.round(avgInterviewScore._avg.total_score * 100) / 100
        : 0,
      topDomains: topDomainsWithNames,
    });
  } catch (err: any) {
    return internalError(`Failed to fetch admin stats: ${err.message}`);
  }
}
