import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { status } = await req.json();

  const node = await db.roadmapNode.update({
    where: { id: params.id },
    data: {
      status,
      completedAt: status === 'completed' ? new Date() : null,
    },
  });

  return NextResponse.json(node);
}
