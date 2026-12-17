import { cookies } from 'next/headers';
import { accessTokenCookie, accessTokenMaxAge } from '../../../../lib/auth-cookie';
import { getApiBaseUrl } from '../../../../lib/api-base-url';
import { isRateLimited } from '../../../../lib/request-limits';

const apiBaseUrl = getApiBaseUrl();

export async function POST(request: Request) {
  if (isRateLimited(request, 'demo-login', 10)) {
    return Response.json(
      { error: 'Demo access is temporarily rate-limited. Try again shortly.' },
      { status: 429 },
    );
  }
  try {
    const response = await fetch(`${apiBaseUrl}/auth/demo`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const payload = (await response.json()) as { access_token?: string; error?: string };
    if (!response.ok || !payload.access_token) {
      return Response.json(
        { error: payload.error ?? 'Demo access is unavailable.' },
        { status: response.status || 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    (await cookies()).set(accessTokenCookie, payload.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: accessTokenMaxAge,
    });
    return Response.json({ role: 'viewer' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Unable to request demo access.', error);
    return Response.json({ error: 'Demo access is unavailable.' }, { status: 502 });
  }
}
