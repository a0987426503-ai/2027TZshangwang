import knowledgeJson from '../data/articles/knowledge.json';
import task14ArticlesJson from '../data/articles/task14-articles.json';
import { officialBrands } from './data-store';
import { getReviewByBrandId } from './articles';
import type { MigratedBrand } from './data-store';
import type { EnrichedReviewArticle } from './articles';
import type {
  KnowledgeArticle,
  KnowledgeCategoryName,
  KnowledgeThemeName,
  SpecialTopicCategoryName,
} from '../types/knowledge';

export const KNOWLEDGE_CATEGORIES: KnowledgeCategoryName[] = [
  '机场入门指南',
  '代理协议知识',
  '机场套餐选择',
  '网络连接与客户端配置',
  '网络安全与隐私基础',
  '常见连接问题排查',
];

export const SPECIAL_TOPIC_CATEGORIES: SpecialTopicCategoryName[] = [
  '网络架构对比',
  '套餐成本对比',
  '场景与分流专题',
];

export const KNOWLEDGE_THEME_LIST: Array<{
  theme: KnowledgeThemeName;
  description: string;
  slugs: string[];
}> = [
  {
    theme: '代理协议',
    description: 'VLESS、Reality、Trojan 与 Hysteria2 握手和传输层差异',
    slugs: ['proxy-protocols-vless-trojan', 'vless-reality-protocol-guide', 'hysteria2-protocol-guide'],
  },
  {
    theme: '网络线路',
    description: 'IEPL、IPLC 专线、BGP 多线入口与机场基础机制',
    slugs: ['airport-basics-guide', 'iepl-iplc-bgp-comparison'],
  },
  {
    theme: '客户端配置',
    description: '规则分流、Git/SSH 代理隧道、OpenWrt 旁路由与 AI 策略组',
    slugs: ['client-routing-dns-setup', 'remote-work-ssh-git-proxy', 'openwrt-multi-device-proxy', 'ai-access-and-ip-isolation'],
  },
  {
    theme: '网络安全',
    description: '加密边界认知、本地订阅 Token 防泄与安全检查',
    slugs: ['network-privacy-security', 'traffic-multiplier-and-subscription-safety'],
  },
  {
    theme: '套餐选择',
    description: '月重置 vs 年度总量、高预算梯度与一次性买断比较',
    slugs: ['how-to-choose-plans', 'annual-and-monthly-tiers', 'one-time-quota-plans'],
  },
  {
    theme: '故障排查',
    description: '订阅报错、时间偏差、DNS 泄漏核验与端口残留断网恢复',
    slugs: ['connection-troubleshooting', 'dns-leak-and-terminal-proxy'],
  },
];

export function resolveArticleTheme(slug: string): KnowledgeThemeName {
  const found = KNOWLEDGE_THEME_LIST.find((item) => item.slugs.includes(slug));
  return found ? found.theme : '客户端配置';
}

export interface KnowledgeTocItem {
  id: string;
  label: string;
}

export interface EnrichedKnowledgeArticle {
  article: KnowledgeArticle;
  hub: 'knowledge' | 'topics';
  urlPath: string;
  theme: KnowledgeThemeName;
  toc: KnowledgeTocItem[];
  chineseCharCount: number;
  relatedBrands: Array<{
    brand: MigratedBrand;
    review?: EnrichedReviewArticle;
  }>;
}

const baseKnowledgeRaw = (knowledgeJson as KnowledgeArticle[]).map((a) => ({
  ...a,
  hub: 'knowledge' as const,
}));

const task14Raw = (task14ArticlesJson as KnowledgeArticle[]).map((a) => ({
  ...a,
  hub: (a.hub === 'topics' ? 'topics' : 'knowledge') as 'knowledge' | 'topics',
}));

const allRawArticles: KnowledgeArticle[] = [...baseKnowledgeRaw, ...task14Raw];
const brandById = new Map(officialBrands.map((b) => [b.id, b]));

function countKnowledgeChineseChars(article: KnowledgeArticle): number {
  const parts: string[] = [
    article.title,
    article.summary,
    article.riskNotice ?? '',
    ...article.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...(s.bullets ?? []),
      ...(s.subsections ?? []).flatMap((sub) => [
        sub.heading,
        ...sub.paragraphs,
        ...(sub.bullets ?? []),
      ]),
      ...(s.table ? [...s.table.headers, ...s.table.rows.flat()] : []),
      s.callout ? `${s.callout.title}${s.callout.text}` : '',
    ]),
    ...(article.faq ?? []).flatMap((f) => [f.question, f.answer]),
  ];
  const matches = parts.join('').match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

function enrichArticle(article: KnowledgeArticle): EnrichedKnowledgeArticle {
  const hub: 'knowledge' | 'topics' = article.hub === 'topics' ? 'topics' : 'knowledge';
  const urlPath = hub === 'topics' ? `/topics/${article.slug}/` : `/knowledge/${article.slug}/`;
  const toc: KnowledgeTocItem[] = [
    ...article.sections.map((sec) => ({
      id: sec.id,
      label: sec.heading,
    })),
    ...(article.faq && article.faq.length > 0
      ? [{ id: 'article-faq', label: '常见问题（FAQ）' }]
      : []),
  ];

  const relatedBrands = article.relatedBrandIds
    .map((id) => {
      const brand = brandById.get(id);
      if (!brand) return null;
      return {
        brand,
        review: getReviewByBrandId(id),
      };
    })
    .filter(
      (item): item is { brand: MigratedBrand; review: EnrichedReviewArticle | undefined } =>
        item !== null
    );

  return {
    article,
    hub,
    urlPath,
    theme: resolveArticleTheme(article.slug),
    toc,
    chineseCharCount: countKnowledgeChineseChars(article),
    relatedBrands,
  };
}

export const allEnrichedGuides: EnrichedKnowledgeArticle[] = allRawArticles.map(enrichArticle);

export const enrichedKnowledgeArticles: EnrichedKnowledgeArticle[] = allEnrichedGuides.filter(
  (entry) => entry.hub === 'knowledge'
);

export const enrichedTopicArticles: EnrichedKnowledgeArticle[] = allEnrichedGuides.filter(
  (entry) => entry.hub === 'topics'
);

export function getKnowledgeBySlug(slug: string): EnrichedKnowledgeArticle | undefined {
  return enrichedKnowledgeArticles.find((item) => item.article.slug === slug);
}

export function getTopicBySlug(slug: string): EnrichedKnowledgeArticle | undefined {
  return enrichedTopicArticles.find((item) => item.article.slug === slug);
}

export function getRelatedGuides(
  current: EnrichedKnowledgeArticle,
  limit = 3
): EnrichedKnowledgeArticle[] {
  const explicitSet = new Set(current.article.relatedSlugs);
  const explicit = allEnrichedGuides.filter(
    (item) => item.article.slug !== current.article.slug && explicitSet.has(item.article.slug)
  );
  if (explicit.length >= limit) {
    return explicit.slice(0, limit);
  }
  const sameHub = allEnrichedGuides.filter(
    (item) =>
      item.article.slug !== current.article.slug &&
      !explicitSet.has(item.article.slug) &&
      item.hub === current.hub
  );
  const other = allEnrichedGuides.filter(
    (item) =>
      item.article.slug !== current.article.slug &&
      !explicitSet.has(item.article.slug) &&
      item.hub !== current.hub
  );
  return [...explicit, ...sameHub, ...other].slice(0, limit);
}

export function getSameThemeGuides(current: EnrichedKnowledgeArticle): EnrichedKnowledgeArticle[] {
  const cluster = KNOWLEDGE_THEME_LIST.find((c) => c.theme === current.theme);
  if (!cluster) return [];
  return cluster.slugs
    .filter((slug) => slug !== current.article.slug)
    .map((slug) => allEnrichedGuides.find((g) => g.article.slug === slug))
    .filter((g): g is EnrichedKnowledgeArticle => Boolean(g));
}

export const getRelatedKnowledge = getRelatedGuides;

export function getKnowledgePrevNext(current: EnrichedKnowledgeArticle): {
  prev: EnrichedKnowledgeArticle | null;
  next: EnrichedKnowledgeArticle | null;
} {
  const pool = current.hub === 'topics' ? enrichedTopicArticles : enrichedKnowledgeArticles;
  const idx = pool.findIndex((i) => i.article.slug === current.article.slug);
  return {
    prev: idx > 0 ? pool[idx - 1] : null,
    next: idx >= 0 && idx < pool.length - 1 ? pool[idx + 1] : null,
  };
}
