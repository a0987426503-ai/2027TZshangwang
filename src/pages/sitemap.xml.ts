import type { APIRoute } from 'astro';
import {
  STATIC_SITE_ROUTES,
  normalizeSitemapLoc,
  resolveSiteOrigin,
} from '../lib/seo';
import { officialBrands } from '../lib/data-store';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const siteOrigin = resolveSiteOrigin(site);
  const lastmod = new Date().toISOString().split('T')[0];

  const commentLine = siteOrigin
    ? ''
    : '<!-- 正式域名尚未配置：设置 SITE_URL 或 PUBLIC_SITE_URL 后将自动输出完整绝对 URL -->\n';

  const brandRoutes = officialBrands.map((brand) => ({
    path: `/brands/${brand.id}/`,
    changefreq: 'weekly' as const,
    priority: '0.8',
  }));

  const allRoutes = [...STATIC_SITE_ROUTES, ...brandRoutes];

  const urls = allRoutes
    .map((route) => {
      const loc = normalizeSitemapLoc(route.path, siteOrigin);
      return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`;
    })
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
${commentLine}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
