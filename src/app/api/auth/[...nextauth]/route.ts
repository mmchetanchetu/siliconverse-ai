import { handler } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';

export async function GET(req: Request) {
  // Rate limit auth sign-in page requests
  const ip = req.headers.get('x-forwarded-for') || 'unknown';
  const { allowed, remaining } = await rateLimit(`auth:page:${ip}`, 20, '60 s');
  if (!allowed) {
    return new Response('Too many requests', { status: 429 });
  }
  return handler(req);
}

export async function POST(req: Request) {
  // Rate limit sign-in/sign-up attempts (5 per minute per IP)
  const ip = req.headers.get('x-forwarded-for') || 'unknown';
  const { allowed, remaining } = await rateLimit(`auth:submit:${ip}`, 5, '60 s');
  if (!allowed) {
    return new Response('Too many login attempts. Try again later.', { status: 429 });
  }
  return handler(req);
}
