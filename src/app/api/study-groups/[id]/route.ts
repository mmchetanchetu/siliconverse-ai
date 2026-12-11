import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  ok,
  error,
  unauthorized,
  internalError,
  created,
} from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const [studyGroups, total] = await Promise.all([
      db.studyGroup.findMany({
        where: {
          domain_id: domain || undefined,
        },
        include: {
          domain: true,
          creator: {
            select: { id: true, full_name: true, avatar_url: true },
          },
          members: {
            include: {
              user: {
                select: { id: true, full_name: true, avatar_url: true },
              },
            },
            orderBy: { joined_at: 'asc' },
          },
        },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.study_group.count({
        where: {
          domain_id: domain || undefined,
        },
      }),
    ]);

    return ok({
      studyGroups,
      meta: {
        count: studyGroups.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch study groups: ${err.message}`);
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

  const { title, description, domain_id, max_members, is_private } = body;

  if (!title) {
    return error('VALIDATION_ERROR', 'Title is required', 400);
  }

  try {
    const studyGroup = await db.study_group.create({
      data: {
        title,
        domain_id,
        creator_id: userId,
        max_members: max_members || 10,
        is_private: is_private !== undefined ? is_private : false,
      },
      include: {
        domain: true,
        creator: {
          select: { id: true, full_name: true, avatar_url: true },
        },
      },
    });

    return created(studyGroup);
  } catch (err: any) {
    return internalError(`Failed to create study group: ${err.message}`);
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

  const { title, domain_id, max_members, is_private } = body;

  try {
    const studyGroup = await db.study_group.findUnique({
      where: { id: params.id },
    });

    if (!studyGroup) return error('NOT_FOUND', 'Study group not found', 404);
    if (studyGroup.creator_id !== userId) return error('FORBIDDEN', 'Not authorized to update this study group', 403);

    const updated = await db.study_group.update({
      where: { id: params.id },
      data: {
        title,
        domain_id,
        max_members,
        is_private,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update study group: ${err.message}`);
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
    const studyGroup = await db.study_group.findUnique({
      where: { id: params.id },
    });

    if (!studyGroup) return error('NOT_FOUND', 'Study group not found', 404);
    if (studyGroup.creator_id !== userId) return error('FORBIDDEN', 'Not authorized to delete this study group', 403);

    await db.study_group.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Study group deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete study group: ${err.message}`);
  }
}
