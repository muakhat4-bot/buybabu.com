import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://buybabu.com';
  const lastModified = new Date();

  const routes = [
    '',
    '/search',
    '/flash-deals',
    '/privacy',
    '/terms',
    '/return-policy',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === '' || route === '/flash-deals' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : route === '/search' || route === '/flash-deals' ? 0.8 : 0.5,
  }));
}
