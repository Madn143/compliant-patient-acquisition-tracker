import { createClient } from '@cpat/api-client';
import { toast } from '../components/ui/toast';

export function getApiClient() {
  return createClient('/api/backend', async (input, init) => {
    const response = await fetch(input, init);
    if (response.status === 503) {
      toast.error('Database is waking up, please retry in a moment.');
    }
    return response;
  });
}
