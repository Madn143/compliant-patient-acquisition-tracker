import { createClient } from '@cpat/api-client';

export function getApiClient() {
  return createClient(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000');
}
