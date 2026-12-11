import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { contentScheduler } from '@/lib/content-scheduler';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  // Check admin role (enterprise tier)
  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domainSlug, generateAll = false } = body;

  try {
    if (generateAll) {
      // Initialize jobs if not already done
      await contentScheduler.initializeJobs();
      const results = await contentScheduler.generateAllContent();
      return ok({
        message: 'Content generation started for all domains',
        results: results.map(r => ({
          domain: r.domainName,
          status: r.status,
          error: r.error,
        })),
      });
    }

    if (!domainSlug) {
      return error('VALIDATION_ERROR', 'domainSlug is required', 400);
    }

    // Initialize jobs if needed
    await contentScheduler.initializeJobs();
    const result = await contentScheduler.generateDomainContent(domainSlug);
    
    if (!result) {
      return error('NOT_FOUND', 'Domain not found', 404);
    }

    return ok({
      domain: result.domainName,
      status: result.status,
      error: result.error,
    });
  } catch (err: any) {
    return internalError(`Content generation failed: ${err.message}`);
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const subscriptionTier = (session as any)?.subscriptionTier;
  if (subscriptionTier !== 'enterprise') {
    return error('FORBIDDEN', 'Admin access required', 403);
  }

  // Initialize jobs if not already done
  await contentScheduler.initializeJobs();
  const jobs = contentScheduler.getAllJobStatuses();
  const isRunning = contentScheduler.getIsRunning();

  return ok({
    isRunning,
    totalJobs: jobs.length,
    completed: jobs.filter(j => j.status === 'completed').length,
    failed: jobs.filter(j => j.status === 'failed').length,
    pending: jobs.filter(j => j.status === 'pending').length,
    inProgress: jobs.filter(j => j.status === 'in_progress').length,
    jobs: jobs.map(j => ({
      domain: j.domainName,
      domainSlug: j.domainSlug,
      status: j.status,
      priority: j.priority,
      topics: j.topics,
      error: j.error,
      createdAt: j.createdAt,
      completedAt: j.completedAt,
    })),
  });
}
