import { db } from '@/lib/db';
import { ok, notFound, internalError } from '@/lib/api-response';

export async function GET(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const topic = await db.topic.findFirst({
      where: { slug: params.slug, is_active: true },
      include: {
        domain: true,
        contents: {
          where: { review_status: 'approved' },
          orderBy: { created_at: 'desc' },
        },
      },
    });
    if (!topic) return notFound('Topic not found');
    return ok(topic);
  } catch (err: any) {
    return internalError(`Failed to fetch topic: ${err.message}`);
  }
}
