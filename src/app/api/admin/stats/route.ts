import { NextRequest, NextResponse } from 'next/server';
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
      db.profiles.count(),
      db.profiles.count({ where: { last_accessed: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } }),
      db.profiles.count({ where: { subscription_tier: 'premium' } }),
      db.interviews.count(),
      db.learning_content.count(),
      db.certifications.count(),
      db.interviews.aggregate({
        where: { total_score: { not: null } },
        _avg: { technical_accuracy: true },
      }),
      db.interviews.groupBy({
        by: ['domain_id'],
        _count: true,
        orderBy: { _count: { domain_id: 'desc' } },
        take: 5,
      }),
    ]);

    const topDomainsWithNames = await Promise.all(
      topDomains.map(async (d) => {
        const domain = await db.domain.findUnique({ where: { id: d.domain_id } });
        return {
          domain: domain?.name || 'Unknown',
          count: d._count.domain_id,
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
      avgInterviewScore: avgInterviewScore._avg.technical_accuracy
        ? Math.round(avgInterviewScore._avg.technical_accuracy * 100) / 100
        : 0,
      topDomains: topDomainsWithNames,
    });
  } catch (err: any) {
    return internalError(`Failed to fetch admin stats: ${err.message}`);
  }
}
