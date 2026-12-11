import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  created,
  unauthorized,
  internalError,
} from '@/lib/api-response';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  const certs = await db.certification.findMany({
    where: { userId },
    include: { domain: true },
    orderBy: { issuedAt: 'desc' },
  });

  return ok(certs);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain_id, certification_type } = body;

  if (!certification_type) {
    return error('VALIDATION_ERROR', 'certification_type is required', 400);
  }

  try {
    const cert = await db.certification.create({
      data: {
        userId,
        domainId: domain_id || null,
        certificationType: certification_type,
        certificateUrl: `/certificates/${userId}/${Date.now()}.pdf`,
      },
    });

    return created(cert);
  } catch (err) {
    return internalError(`Failed to create certification: ${err instanceof Error ? err.message : String(err)}`);
  }
}
