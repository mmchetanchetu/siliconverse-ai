import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
} from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  try {
    const certification = await db.certifications.findUnique({
      where: { id: params.id },
      include: { domain: true },
    });

    if (!certification) return error('NOT_FOUND', 'Certification not found', 404);
    if (certification.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    return ok(certification);
  } catch (err: any) {
    return internalError(`Failed to fetch certification: ${err.message}`);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let body;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { domain_id, certification_type, certificate_url } = body;

  try {
    const certification = await db.certifications.findUnique({
      where: { id: params.id },
    });

    if (!certification) return error('NOT_FOUND', 'Certification not found', 404);
    if (certification.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    const updated = await db.certifications.update({
      where: { id: params.id },
      data: {
        domain_id,
        certification_type,
        certificate_url,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update certification: ${err.message}`);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const certification = await db.certifications.findUnique({
      where: { id: params.id },
    });

    if (!certification) return error('NOT_FOUND', 'Certification not found', 404);
    if (certification.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    await db.certifications.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Certification deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete certification: ${err.message}`);
  }
}
