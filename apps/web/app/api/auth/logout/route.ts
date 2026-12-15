import { cookies } from 'next/headers';
import { accessTokenCookie } from '../../../../lib/auth-cookie';

export async function POST() {
  (await cookies()).delete(accessTokenCookie);
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
