import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const user = await db.profile.findUnique({
      where: { id: userId },
      select: {
        id: true,
        theme: true,
      },
    });

    if (!user) return error('NOT_FOUND', 'User not found', 404);

    return ok({
      theme: user.theme || 'system', // 'system' | 'light' | 'dark'
    });
  } catch (err: any) {
    return internalError(`Failed to fetch user theme: ${err.message}`);
  }
}

export async function POST(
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

  const { theme } = body;

  if (!theme || !['dark', 'light', 'system'].includes(theme)) {
    return error('VALIDATION_ERROR', 'theme must be one of: dark, light, system', 400);
  }

  try {
    const user = await db.profile.update({
      where: { id: userId },
      data: { theme },
      select: {
        id: true,
        theme: true,
      },
    });

    return ok(user);
  } catch (err: any) {
    return internalError(`Failed to update theme: ${err.message}`);
  }
}
