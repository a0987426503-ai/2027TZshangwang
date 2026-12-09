/**
 * 2027梯子上网 原创知识中心与专题文章统一数据类型定义
 */

export type KnowledgeCategoryName =
  | '机场入门指南'
  | '代理协议知识'
  | '机场套餐选择'
  | '网络连接与客户端配置'
  | '网络安全与隐私基础'
  | '常见连接问题排查';

export type SpecialTopicCategoryName =
  | '网络架构对比'
  | '套餐成本对比'
  | '场景与分流专题';

export type ArticleCategoryName = KnowledgeCategoryName | SpecialTopicCategoryName;

export type ArticleHubKind = 'knowledge' | 'topics';

export interface KnowledgeSubsection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface KnowledgeCodeBlock {
  label: string;
  code: string;
}

export interface KnowledgeDataTable {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface KnowledgeFaqItem {
  question: string;
  answer: string;
}

export type KnowledgeThemeName =
  | '代理协议'
  | '网络线路'
  | '客户端配置'
  | '网络安全'
  | '套餐选择'
  | '故障排查';

export interface KnowledgeDiagram {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

export interface KnowledgeSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  subsections?: KnowledgeSubsection[];
  diagram?: KnowledgeDiagram;
  table?: KnowledgeDataTable;
  codeBlock?: KnowledgeCodeBlock;
  callout?: {
    title: string;
    text: string;
  };
}

export interface KnowledgeArticle {
  id: string;
  slug: string;
  hub?: ArticleHubKind;
  title: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  category: ArticleCategoryName;
  tags: string[];
  publishedAt: string;
  updatedAt: string;
  sections: KnowledgeSection[];
  faq?: KnowledgeFaqItem[];
  riskNotice?: string;
  relatedSlugs: string[];
  relatedBrandIds: string[];
}
