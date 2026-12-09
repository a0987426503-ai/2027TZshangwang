/**
 * 2027梯子上网全站 SEO 配置与 Canonical / Sitemap 辅助模块
 * 正式域名：https://2027tizishangwang.blog
 */

export interface SeoInput {
  title: string;
  description: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: 'website' | 'article';
}

export interface SiteRouteEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const SITE_NAME = '2027梯子上网';

/**
 * 已上线真实静态路由清单（随后续阶段新增页面同步扩展）
 */
export const STATIC_SITE_ROUTES: SiteRouteEntry[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/ranking/', changefreq: 'weekly', priority: '0.9' },
  { path: '/compare/', changefreq: 'weekly', priority: '0.8' },
  { path: '/about/', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact/', changefreq: 'monthly', priority: '0.5' },
  { path: '/disclaimer/', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy/', changefreq: 'monthly', priority: '0.4' },
  { path: '/disclosure/', changefreq: 'monthly', priority: '0.6' },
];

export function resolveSiteOrigin(astroSite?: URL): string | undefined {
  if (astroSite) {
    return astroSite.origin;
  }
  const envUrl = import.meta.env.PUBLIC_SITE_URL?.trim();
  if (!envUrl) {
    return undefined;
  }
  try {
    return new URL(envUrl).origin;
  } catch {
    return undefined;
  }
}

export function resolveCanonicalUrl(
  canonicalPath: string | undefined,
  astroSite?: URL
): string | undefined {
  if (!canonicalPath) {
    return undefined;
  }
  const origin = resolveSiteOrigin(astroSite);
  if (!origin) {
    return undefined;
  }
  try {
    return new URL(canonicalPath, origin).toString();
  } catch {
    return undefined;
  }
}

export function normalizeSitemapLoc(path: string, siteOrigin?: string): string {
  if (!siteOrigin) {
    return path;
  }
  return new URL(path, siteOrigin).toString();
}
