import { cookies } from 'next/headers';
import { accessTokenCookie } from '../../../../lib/auth-cookie';
import { getApiBaseUrl } from '../../../../lib/api-base-url';

const apiBaseUrl = getApiBaseUrl();

export async function GET() {
  const token = (await cookies()).get(accessTokenCookie)?.value;
  if (!token) {
    return Response.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const response = await fetch(`${apiBaseUrl}/auth/session`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unable to check the current demo session.', error);
    return Response.json({ error: 'Authentication is unavailable.' }, { status: 502 });
  }
}
