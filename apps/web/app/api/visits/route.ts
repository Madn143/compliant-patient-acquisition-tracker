import { createVisitSchema } from '@cpat/shared';
import { createServerApiClient } from '../../../lib/server-api';

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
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
