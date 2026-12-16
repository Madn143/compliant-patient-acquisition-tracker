import { cookies } from 'next/headers';
import { accessTokenCookie } from '../../../../lib/auth-cookie';
import { getApiBaseUrl } from '../../../../lib/api-base-url';
import { readBodyWithinLimit } from '../../../../lib/request-limits';

const apiBaseUrl = getApiBaseUrl();

export async function POST(request: Request) {
  let payload: unknown;
  try {
    const bytes = await readBodyWithinLimit(request, 4096);
    if (bytes === null) {
      return Response.json({ error: 'Login request is too large.' }, { status: 413 });
    }
    payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return Response.json({ error: 'Enter your admin credentials.' }, { status: 400 });
  }

  try {
    const response = await fetch(`${apiBaseUrl}/auth/login`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = (await response.json()) as {
      access_token?: string;
      role?: string;
      error?: string;
      expires_in?: number;
    };
    if (!response.ok || !result.access_token || result.role !== 'admin') {
      return Response.json(
        { error: result.error ?? 'Admin login failed.' },
        { status: response.status || 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    (await cookies()).set(accessTokenCookie, result.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: result.expires_in ?? 8 * 60 * 60,
    });
    return Response.json({ role: 'admin' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Unable to sign in as admin.', error);
    return Response.json({ error: 'Admin login is unavailable.' }, { status: 502 });
  }
}
