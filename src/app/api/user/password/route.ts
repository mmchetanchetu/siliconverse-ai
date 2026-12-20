import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { compare, hash } from 'bcryptjs';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { ok, error, unauthorized, internalError } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!(session as any)?.user?.id) return unauthorized();
  const userId = (session as any).user.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return error('VALIDATION_ERROR', 'Invalid JSON body', 400);
  }

  const currentPassword = typeof body.current_password === 'string' ? body.current_password : '';
  const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

  if (!currentPassword || !newPassword) {
    return error('VALIDATION_ERROR', 'Current and new password are required', 400);
  }
  if (newPassword.length < 6) {
    return error('VALIDATION_ERROR', 'New password must be at least 6 characters', 400);
  }

  try {
    const user = await db.profile.findUnique({ where: { id: userId } });
    if (!user?.passwordHash) {
      return error('VALIDATION_ERROR', 'Account has no password set', 400);
    }
    const valid = await compare(currentPassword, user.passwordHash);
    if (!valid) {
      return error('VALIDATION_ERROR', 'Current password is incorrect', 400);
    }
    await db.profile.update({
      where: { id: userId },
      data: { passwordHash: await hash(newPassword, 12) },
    });
    return ok({ message: 'Password updated successfully' });
  } catch (err: any) {
    return internalError(`Failed to change password: ${err.message}`);
  }
}
