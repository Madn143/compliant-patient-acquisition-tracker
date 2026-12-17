'use server';

import { revalidateTag } from 'next/cache';

export async function revalidatePublicContent() {
  revalidateTag('published-content', 'max');
  revalidateTag('published-content-slugs', 'max');
}
