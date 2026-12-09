/**
 * 2027梯子上网 原创机场评测文章系统类型定义
 * 独立构建，不依赖或复制旧博客文章结构。
 */

export interface ArticleTocItem {
  id: string;
  label: string;
}

export interface ArticleSubsection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  subsections?: ArticleSubsection[];
}

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

export interface ArticleDisclosureInfo {
  hasAffiliateLink: boolean;
  notice: string;
}

export interface ReviewArticle {
  id: string;
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  category: string;
  tags: string[];
  publishedAt: string;
  updatedAt: string;
  brandId: string;
  toc?: ArticleTocItem[];
  sections: ArticleSection[];
  faq: ArticleFaqItem[];
  affiliateDisclosure: ArticleDisclosureInfo;
  relatedArticleIds?: string[];
}

export interface ArticleStandardRuleSummary {
  minChineseChars: number;
  minSections: number;
  minFaqCount: number;
  requireRealPlans: boolean;
  markUnverifiedMetrics: boolean;
  forbidFabricatedSpeedOrUnlock: boolean;
}
