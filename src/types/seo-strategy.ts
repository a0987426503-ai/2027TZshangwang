/**
 * 2027梯子上网全站 SEO 关键词体系与 30 天内容运营规划数据结构定义
 * 注意：未接入真实第三方数据源的搜索量、难度与排名字段统一保持「待验证」，禁止编造数值。
 */

export type KeywordCategory = 'brand' | 'commercial' | 'informational' | 'long_tail';

export type SearchIntent =
  | 'navigational'
  | 'transactional'
  | 'commercial_investigation'
  | 'informational';

export type StrategyPriority = 'P0' | 'P1' | 'P2';

export interface KeywordRecord {
  id: string;
  keyword: string;
  category: KeywordCategory;
  intent: SearchIntent;
  targetUrl: string;
  primaryTopic: string;
  contentType: string;
  priority: StrategyPriority;
  covered: boolean;
  optimizationDirection: string;
  searchVolume: '待验证';
  keywordDifficulty: '待验证';
  currentRank: '待验证';
}

export interface PageKeywordAllocation {
  url: string;
  pageGroup:
    | 'homepage'
    | 'ranking'
    | 'compare'
    | 'reviews_hub'
    | 'knowledge_hub'
    | 'brand_archive'
    | 'review_article'
    | 'knowledge_guide'
    | 'trust_page';
  currentTitle: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  intent: SearchIntent;
  antiCannibalizationNote: string;
  indexStatus: 'index, follow';
}

export interface ContentGapRecord {
  id: string;
  topic: string;
  category: KeywordCategory;
  intent: SearchIntent;
  contentValue: 'high' | 'medium';
  priority: StrategyPriority;
  proposedUrl: string;
  targetKeywords: string[];
  relatedExistingUrls: string[];
  rationale: string;
}

export interface ContentCalendarEntry {
  day: number;
  publishDate: string;
  phase: string;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  intent: SearchIntent;
  articleType: '知识指南' | '场景专题' | '对比专题' | '评测扩展' | '存量优化';
  targetUrl: string;
  recommendedInternalLinks: string[];
  priority: StrategyPriority;
  notes: string;
}

export interface SeoGrowthStrategyDataset {
  version: string;
  generatedAt: string;
  siteDomain: string;
  siteName: string;
  dataIntegrityPolicy: string;
  summary: {
    totalKeywords: number;
    byCategory: Record<KeywordCategory, number>;
    totalAllocatedUrls: number;
    totalContentGaps: number;
    totalCalendarItems: number;
  };
  keywords: KeywordRecord[];
  urlAllocations: PageKeywordAllocation[];
  contentGaps: ContentGapRecord[];
  contentCalendar: ContentCalendarEntry[];
}
