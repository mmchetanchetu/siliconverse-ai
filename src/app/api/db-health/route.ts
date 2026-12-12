import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Test database connection with a simple query
    const result = await db.$queryRawUnsafe('SELECT 1 as connected');
    const domainCount = await db.domain.count();
    const topicCount = await db.topic.count();
    const contentCount = await db.learningContent.count();

    return NextResponse.json({
      status: 'healthy',
      database: 'connected',
      tables: {
        domains: domainCount,
        topics: topicCount,
        learning_content: contentCount,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        status: 'unhealthy',
        database: 'disconnected',
        error: error.message,
      },
      { status: 500 }
    );
  }
}
