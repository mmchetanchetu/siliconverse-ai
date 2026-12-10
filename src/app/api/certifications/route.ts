import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const certs = await db.certification.findMany({
    where: { userId: session.user.id },
    include: { domain: true },
    orderBy: { issuedAt: 'desc' },
  });
  return NextResponse.json(certs);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { domain_id, certification_type } = await req.json();
  const cert = await db.certification.create({
    data: {
      userId: session.user.id,
      domainId: domain_id || null,
      certificationType: certification_type,
      certificateUrl: `/certificates/${session.user.id}/${Date.now()}.pdf`,
    },
  });
  return NextResponse.json(cert, { status: 201 });
}
