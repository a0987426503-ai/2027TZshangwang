/**
 * 环球梯博客核心数据结构接口定义（预留，用于后续阶段接入真实评测与文章数据）
 */

export interface BrandRecord {
  slug: string;
  name: string;
  summary: string;
  protocols: string[];
  regions: string[];
  lineType?: string;
  plansCount?: number;
  reviewHref?: string;
  articleHref?: string;
  affiliateRedirectPath?: string;
  discountCode?: string | null;
  affiliateDisclosure?: boolean;
}

export interface TechCategory {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  focusAreas: string[];
  articleCount?: number;
}

export interface ScenarioTopic {
  id: string;
  kicker: string;
  title: string;
  description: string;
  targetAudience: string;
  href: string;
}

export interface NavItem {
  label: string;
  href: string;
  isCurrentRoute?: boolean;
  status?: 'active' | 'reserved';
}

export interface FooterLinkItem {
  label: string;
  href: string;
  pendingPage?: boolean;
}

export interface FooterGroup {
  title: string;
  links: FooterLinkItem[];
}

export type SearchMode = 'section-anchor' | 'full-site';

export interface SearchIndexEntry {
  kind: 'brand' | 'article' | 'topic';
  title: string;
  summary: string;
  href: string;
  keywords: string[];
}

export interface SearchInterfaceConfig {
  mode: SearchMode;
  endpoint?: string;
}
