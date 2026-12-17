import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Patient Acquisition Demo',
    short_name: 'Acquisition Demo',
    description: 'A software prototype using fictional educational content and demo data only.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7fafc',
    theme_color: '#0c817a',
  };
}
