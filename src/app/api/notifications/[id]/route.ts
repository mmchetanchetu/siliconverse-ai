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
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);
  const unreadOnly = searchParams.get('unread') === 'true';

  try {
    const [notifications, total] = await Promise.all([
      db.user_notifications.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.user_notifications.count({
        where: { user_id: userId },
      }),
    ]);

    return ok({
      notifications,
      meta: {
        count: notifications.length,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
        unreadCount: await db.user_notifications.count({
          where: { user_id: userId, read: false },
        }),
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch notifications: ${err.message}`);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  let requestBody;
  try {
    requestBody = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const { user_id, title, body, type, link } = requestBody;

  if (!user_id || !title || !body || !type) {
    return error('VALIDATION_ERROR', 'user_id, title, body, and type are required', 400);
  }

  // Only admins can create notifications for other users
  if (user_id !== (session as any).user.id) {
    const requester = await db.profile.findUnique({ where: { id: (session as any).user.id } });
    if (requester?.subscription_tier !== 'enterprise') {
      return error('FORBIDDEN', 'Only admins can send notifications to other users', 403);
    }
  }

  try {
    const notification = await db.user_notifications.create({
      data: {
        user_id: user_id,
        title,
        body,
        type,
        link,
      },
    });

    return created(notification);
  } catch (err: any) {
    return internalError(`Failed to create notification: ${err.message}`);
  }
}

export async function PATCH(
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

  const { read } = body;

  if (read === undefined) {
    return error('VALIDATION_ERROR', 'read field is required', 400);
  }

  try {
    const notification = await db.user_notifications.findUnique({
      where: { id: params.id },
    });

    if (!notification) return error('NOT_FOUND', 'Notification not found', 404);
    if (notification.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    const updated = await db.user_notifications.update({
      where: { id: params.id },
      data: { read },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update notification: ${err.message}`);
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
    const notification = await db.user_notifications.findUnique({
      where: { id: params.id },
    });
    if (!notification) return error('NOT_FOUND', 'Notification not found', 404);
    if (notification.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    await db.user_notifications.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Notification deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete notification: ${err.message}`);
  }
}
