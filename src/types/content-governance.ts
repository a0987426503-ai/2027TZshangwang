/**
 * 2027梯子上网 全站内容可信度核验状态与更新联动机制类型定义
 */

export type VerificationStatus =
  | 'verified'
  | 'pending_verification'
  | 'insufficient_data'
  | 'potentially_outdated';

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  verified: '已核验',
  pending_verification: '待核验',
  insufficient_data: '资料不足',
  potentially_outdated: '可能过期',
};

export interface BrandGovernanceRecord {
  brandId: string;
  brandName: string;
  /** 客观建档与官方 AFF 参数的真实最后记录时间（不伪造日期） */
  archiveUpdatedAt: string | null;
  /** 客观基础档案核验状态 */
  archiveStatus: VerificationStatus;
  /** 套餐报价完备状态 */
  planDataStatus: VerificationStatus;
  /** 探针性能 / 解锁实测状态 */
  benchmarkStatus: VerificationStatus;
  /** 关联套餐数量 */
  plansCount: number;
  /** 缺失或待实测原因摘要 */
  notes: string[];
}

export interface PlanGovernanceRecord {
  planId: string;
  brandId: string;
  brandName: string;
  period: string;
  price: number;
  dataGb: number;
  sourceVerifiedAt: string | null;
  status: VerificationStatus;
}

export interface ArticleGovernanceRecord {
  articleId: string;
  slug: string;
  url: string;
  hub: 'reviews' | 'knowledge' | 'topics';
  title: string;
  publishedAt: string;
  updatedAt: string;
  status: VerificationStatus;
  relatedBrandIds: string[];
  reason: string;
}

export interface BrandImpactDependency {
  brandId: string;
  brandName: string;
  impactedUrls: string[];
  brandDetailUrl: string;
  reviewUrl: string | null;
  relatedGuideUrls: string[];
  includesRankingAndCompare: boolean;
}

export interface SiteGovernanceSnapshot {
  generatedFromRealFiles: true;
  referenceCheckDate: string;
  outdatedThresholdDays: number;
  statusCounts: {
    brandsArchive: Record<VerificationStatus, number>;
    brandsBenchmark: Record<VerificationStatus, number>;
    plans: Record<VerificationStatus, number>;
    articles: Record<VerificationStatus, number>;
  };
  brands: BrandGovernanceRecord[];
  plans: PlanGovernanceRecord[];
  articles: ArticleGovernanceRecord[];
  impactByBrandId: Record<string, BrandImpactDependency>;
}
