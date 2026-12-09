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
  ogImagePath?: string;
  ogImageAlt?: string;
}

export interface SiteRouteEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const SITE_NAME = '2027梯子上网';
export const DEFAULT_OG_IMAGE_PATH = '/og-share.png';
export const DEFAULT_OG_IMAGE_ALT = '2027梯子上网 - 机场品牌评测、套餐横向对比与网络技术指南';

/**
 * 统一规范全站页面 Title：
 * - 首页本身以「2027梯子上网」开头时保留原样
 * - 其余可索引子页面统一采用「 - 2027梯子上网」后缀，兼容历史「 | 2027梯子上网」写法
 */
export function formatSeoTitle(rawTitle: string): string {
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    return SITE_NAME;
  }
  if (trimmed === SITE_NAME || trimmed.startsWith(`${SITE_NAME} -`) || trimmed.startsWith(`${SITE_NAME} `)) {
    return trimmed;
  }
  const withoutLegacySuffix = trimmed.replace(/\s*[|｜-]\s*2027梯子上网$/, '').trim();
  return `${withoutLegacySuffix} - ${SITE_NAME}`;
}

/**
 * 已上线真实静态路由清单（随后续阶段新增页面同步扩展）
 */
export const STATIC_SITE_ROUTES: SiteRouteEntry[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/ranking/', changefreq: 'weekly', priority: '0.9' },
  { path: '/compare/', changefreq: 'weekly', priority: '0.8' },
  { path: '/reviews/', changefreq: 'weekly', priority: '0.8' },
  { path: '/knowledge/', changefreq: 'weekly', priority: '0.8' },
  { path: '/topics/', changefreq: 'weekly', priority: '0.8' },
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

export interface SchemaBreadcrumbInput {
  label: string;
  href?: string;
}

export function buildOrganizationSchema(siteOrigin: string): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': `${siteOrigin}/#organization`,
    name: SITE_NAME,
    url: `${siteOrigin}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${siteOrigin}/apple-touch-icon.png`,
      width: 180,
      height: 180,
    },
  };
}

export function buildWebSiteSchema(siteOrigin: string): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': `${siteOrigin}/#website`,
    url: `${siteOrigin}/`,
    name: SITE_NAME,
    description: DEFAULT_OG_IMAGE_ALT,
    inLanguage: 'zh-CN',
    publisher: { '@id': `${siteOrigin}/#organization` },
  };
}

export function buildBreadcrumbListSchema(
  items: SchemaBreadcrumbInput[],
  pageUrl: string,
  siteOrigin: string
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: items.map((item, idx) => {
      const targetUrl = item.href ? new URL(item.href, siteOrigin).toString() : pageUrl;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        name: item.label,
        item: targetUrl,
      };
    }),
  };
}

export function buildWebPageSchema(opts: {
  siteOrigin: string;
  url: string;
  name: string;
  description: string;
  type?: 'WebPage' | 'CollectionPage';
  hasBreadcrumb?: boolean;
  about?: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    '@type': opts.type ?? 'WebPage',
    '@id': `${opts.url}#webpage`,
    url: opts.url,
    name: opts.name,
    description: opts.description,
    inLanguage: 'zh-CN',
    isPartOf: { '@id': `${opts.siteOrigin}/#website` },
    ...(opts.hasBreadcrumb ? { breadcrumb: { '@id': `${opts.url}#breadcrumb` } } : {}),
    ...(opts.about ? { about: opts.about } : {}),
  };
}

export function buildBlogPostingSchema(opts: {
  siteOrigin: string;
  url: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  brandName: string;
}): Record<string, unknown> {
  return {
    '@type': 'BlogPosting',
    '@id': `${opts.url}#article`,
    headline: opts.headline,
    description: opts.description,
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    inLanguage: 'zh-CN',
    mainEntityOfPage: { '@id': `${opts.url}#webpage` },
    url: opts.url,
    image: `${opts.siteOrigin}${DEFAULT_OG_IMAGE_PATH}`,
    author: { '@id': `${opts.siteOrigin}/#organization` },
    publisher: { '@id': `${opts.siteOrigin}/#organization` },
    about: {
      '@type': 'Brand',
      name: opts.brandName,
    },
  };
}

export function buildFaqPageSchema(
  url: string,
  faq: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
