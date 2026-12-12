import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, created, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;
  const { searchParams } = new URL(req.url);
  const bookmarkableType = searchParams.get('bookmarkable_type') || 'all';
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  try {
    const bookmarks = await db.bookmarks.findMany({
      where: {
        user_id: userId,
        ...(bookmarkableType !== 'all' && { bookmarkable_type: bookmarkableType }),
      },
      include: {
        bookmarkable: true,
      },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });

    return ok({
      bookmarks,
      meta: {
        count: bookmarks.length,
        offset,
        limit,
        hasMore: offset + limit < bookmarks.length,
      },
    });
  } catch (err: any) {
    return internalError(`Failed to fetch bookmarks: ${err.message}`);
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

  const { bookmarkable_type, bookmarkable_id } = body;

  if (!bookmarkable_type || !bookmarkable_id) {
    return error('VALIDATION_ERROR', 'bookmarkable_type and bookmarkable_id are required', 400);
  }

  const validTypes = ['learning_content', 'interview', 'roadmap', 'question'];
  if (!validTypes.includes(bookmarkable_type)) {
    return error('VALIDATION_ERROR', `Invalid bookmarkable_type. Must be one of: ${validTypes.join(', ')}`, 400);
  }

  try {
    // Verify the target exists
    const targetModel = {
      learning_content: 'learning_content',
      interview: 'interviews',
      roadmap: 'roadmaps',
      question: 'question_bank',
    }[bookmarkable_type];

    const target = await db[bookmarkable_type as keyof typeof db].findUnique({
      where: { id: bookmarkable_id },
    });

    if (!target) return error('NOT_FOUND', `${bookmarkable_type} not found`, 404);

    // Check if already bookmarked
    const existing = await db.bookmarks.findUnique({
      where: {
        user_id_bookmarkable_id_bookmarkable_type: {
          user_id: userId,
          bookmarkable_id: bookmarkable_id,
          bookmarkable_type: bookmarkable_type,
        },
      },
    });

    if (existing) {
      return error('ALREADY_EXISTS', 'Already bookmarked this item', 409);
    }

    const bookmark = await db.bookmarks.create({
      data: {
        user_id: userId,
        bookmarkable_id: bookmarkable_id,
        bookmarkable_type: bookmarkable_type,
      },
    });

    return created(bookmark);
  } catch (err: any) {
    return internalError(`Failed to bookmark: ${err.message}`);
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
    const bookmark = await db.bookmarks.findUnique({
      where: { id: params.id },
    });

    if (!bookmark) return error('NOT_FOUND', 'Bookmark not found', 404);
    if (bookmark.user_id !== userId) return error('FORBIDDEN', 'Not authorized to delete this bookmark', 403);

    await db.bookmarks.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Bookmark removed successfully' });
  } catch (err: any) {
    return internalError(`Failed to remove bookmark: ${err.message}`);
  }
}
