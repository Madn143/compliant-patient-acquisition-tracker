import { createVisitSchema } from '@cpat/shared';
import { isRateLimited, readBodyWithinLimit } from '../../../lib/request-limits';
import { createServerApiClient } from '../../../lib/server-api';

export async function POST(request: Request) {
  if (isRateLimited(request, 'public-write', 20)) {
    return Response.json({ error: 'Too many demo submissions. Try again shortly.' }, { status: 429 });
  }
  let payload: unknown;
  try {
    const bytes = await readBodyWithinLimit(request, 4096);
    if (bytes === null) {
      return Response.json({ error: 'Demo submission is too large.' }, { status: 413 });
    }
    payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return Response.json({ error: 'Invalid visit request.' }, { status: 400 });
  }

  const input = createVisitSchema.safeParse(payload);
  if (!input.success) return Response.json({ error: 'Invalid visit request.' }, { status: 400 });

  try {
    await createServerApiClient().logVisit(input.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('Unable to record demo visit.', error);
    return Response.json({ error: 'Visit could not be recorded.' }, { status: 502 });
  }
}
