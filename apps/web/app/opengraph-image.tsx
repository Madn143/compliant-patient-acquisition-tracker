import { siteShareImage } from '../lib/share-image';

export const alt = 'General health education - Patient Acquisition Demo';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return siteShareImage();
}
