import { cookies } from 'next/headers';
import { accessTokenCookie } from '../../../../lib/auth-cookie';
import { getApiBaseUrl } from '../../../../lib/api-base-url';
import { isRateLimited, readBodyWithinLimit } from '../../../../lib/request-limits';

const apiBaseUrl = getApiBaseUrl();
const allowedPath =
  /^(?:content(?:\/slugs|\/slug\/[a-z0-9-]+|\/\d+(?:\/(?:publish|compliance|publish-readiness))?)?|leads|bookings|audit|visits|analytics\/(?:kpis|timeseries|channels|scorecard|rule-matrix|audit-summary|funnel))$/;

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext) {
  const { path } = await context.params;
  const apiPath = path.join('/');
  if (!allowedPath.test(apiPath)) {
    return Response.json({ error: 'Not found.' }, { status: 404 });
  }

  const method = request.method.toUpperCase();
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }

  const token = (await cookies()).get(accessTokenCookie)?.value;
  const isSubmissionWrite = method === 'POST' && (apiPath === 'leads' || apiPath === 'visits');
  const isPublicWrite = isSubmissionWrite && !token;
  if (isPublicWrite && isRateLimited(request, 'public-write', 20)) {
    return Response.json(
      { error: 'Too many demo submissions. Try again shortly.' },
      { status: 429 },
    );
  }

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    const url = new URL(`${apiBaseUrl}/${apiPath}`);
    url.search = new URL(request.url).search;
    let body: ArrayBuffer | undefined;
    if (method !== 'GET' && method !== 'DELETE') {
      if (isSubmissionWrite) {
        const bytes = await readBodyWithinLimit(request, 4096);
        if (bytes === null) {
          return Response.json({ error: 'Demo submission is too large.' }, { status: 413 });
        }
        body = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(body).set(bytes);
      } else {
        body = await request.arrayBuffer();
      }
    }
    const response = await fetch(url, {
      method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
    });
    return new Response(response.status === 204 ? null : await response.arrayBuffer(), {
      status: response.status,
      headers: new Headers({
        'Content-Type': response.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
        ...(response.headers.has('retry-after') ? { 'Retry-After': response.headers.get('retry-after')! } : {}),
      }),
    });
  } catch (error) {
    console.error(`Unable to proxy ${method} /${apiPath}.`, error);
    return Response.json({ error: 'The API is unavailable.' }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
