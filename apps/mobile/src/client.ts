import { createClient } from '@cpat/api-client';

export const client = createClient(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000');
