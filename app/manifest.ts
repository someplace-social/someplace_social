import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Someplace Social',
    short_name: 'Someplace Social',
    description:
      'Regular community events, weekly activities, and recurring meetups all in one place.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fff9ec',
    theme_color: '#fff9ec',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
