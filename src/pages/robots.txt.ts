import type { APIRoute } from 'astro';
import { resolveSiteOrigin } from '../lib/seo';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const siteOrigin = resolveSiteOrigin(site);
  const sitemapLine = siteOrigin
    ? `Sitemap: ${siteOrigin}/sitemap.xml`
    : `# 正式域名待配置：设置 SITE_URL 后自动输出完整 Sitemap URL\nSitemap: /sitemap.xml`;

  const body = `User-agent: *
Allow: /

${sitemapLine}
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
