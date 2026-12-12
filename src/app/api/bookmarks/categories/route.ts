import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, created, error, unauthorized, internalError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();

  const userId = (session as any).user.id;

  try {
    const categories = await db.bookmark_category.findMany({
      where: { user_id: userId },
      include: {
        _count: {
          select: { bookmarks: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return ok(categories);
  } catch (err: any) {
    return internalError(`Failed to fetch bookmark categories: ${err.message}`);
  }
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

  const { name, color, icon } = body;

  if (!name) {
    return error('VALIDATION_ERROR', 'Category name is required', 400);
  }

  try {
    const category = await db.bookmark_category.create({
      data: {
        user_id: userId,
        name,
        color: color || '#38bdf8',
        icon: icon || 'Bookmark',
      },
    });

    return created(category);
  } catch (err: any) {
    return internalError(`Failed to create category: ${err.message}`);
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

  const { name, color, icon } = body;

  try {
    const category = await db.bookmark_category.findUnique({
      where: { id: params.id },
    });
    if (!category) return error('NOT_FOUND', 'Category not found', 404);
    if (category.user_id !== userId) return error('FORBIDDEN', 'Not authorized to update this category', 403);

    const updated = await db.bookmark_category.update({
      where: { id: params.id },
      data: {
        name,
        color,
        icon,
      },
    });

    return ok(updated);
  } catch (err: any) {
    return internalError(`Failed to update category: ${err.message}`);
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
    const category = await db.bookmark_category.findUnique({
      where: { id: params.id },
    });
    if (!category) return error('NOT_FOUND', 'Category not found', 404);
    if (category.user_id !== userId) return error('FORBIDDEN', 'Not authorized', 403);

    // Move bookmarks in this category to uncategorized
    await db.bookmark.updateMany({
      where: { category_id: params.id },
      data: { category_id: null },
    });

    await db.bookmark_category.delete({
      where: { id: params.id },
    });

    return ok({ message: 'Category deleted successfully' });
  } catch (err: any) {
    return internalError(`Failed to delete category: ${err.message}`);
  }
}
