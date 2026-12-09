import { affMapping, getPlansForBrand, officialBrands, officialPlans } from './data-store';
import { enrichedReviewArticles } from './articles';
import { allEnrichedGuides } from './knowledge';
import type {
  ArticleGovernanceRecord,
  BrandGovernanceRecord,
  BrandImpactDependency,
  PlanGovernanceRecord,
  SiteGovernanceSnapshot,
  VerificationStatus,
} from '../types/content-governance';

const DEFAULT_OUTDATED_DAYS = 90;

function countDaysDiff(dateStr: string | null | undefined, refDateStr: string): number | null {
  if (!dateStr) return null;
  const d1 = Date.parse(dateStr);
  const d2 = Date.parse(refDateStr);
  if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
  return Math.floor((d2 - d1) / (1000 * 60 * 60 * 24));
}

function emptyCounts(): Record<VerificationStatus, number> {
  return {
    verified: 0,
    pending_verification: 0,
    insufficient_data: 0,
    potentially_outdated: 0,
  };
}

/**
 * 基于当前真实数据文件计算全站品牌、套餐与文章的核验状态及联动影响表（绝不伪造核验日期）
 */
export function buildSiteGovernanceSnapshot(
  referenceCheckDate = '2026-12-09',
  outdatedThresholdDays = DEFAULT_OUTDATED_DAYS
): SiteGovernanceSnapshot {
  const affByBrandId = new Map(affMapping.officialBrandsAff.map((a) => [a.brandId, a]));
  const reviewByBrandId = new Map(enrichedReviewArticles.map((r) => [r.brand.id, r]));
  const brandNameMap = new Map(officialBrands.map((b) => [b.id, b.name]));

  const brandRecords: BrandGovernanceRecord[] = officialBrands.map((brand) => {
    const bPlans = getPlansForBrand(brand.id);
    const hasAff = affByBrandId.has(brand.id);
    const daysSinceArchive = countDaysDiff(brand.data_updated_at, referenceCheckDate);
    const isOutdated = daysSinceArchive !== null && daysSinceArchive > outdatedThresholdDays;

    const archiveStatus: VerificationStatus = !hasAff
      ? 'insufficient_data'
      : isOutdated
        ? 'potentially_outdated'
        : brand.data_updated_at
          ? 'verified'
          : 'pending_verification';

    const planDataStatus: VerificationStatus =
      bPlans.length === 0 ? 'insufficient_data' : isOutdated ? 'potentially_outdated' : 'verified';

    const benchmarkStatus: VerificationStatus =
      brand.speedTest === '待验证' ||
      brand.latency === '待验证' ||
      brand.stability === '待验证'
        ? 'pending_verification'
        : 'verified';

    const notes: string[] = [];
    if (bPlans.length === 0) {
      notes.push('暂无结构化固定套餐（官网实时弹性方案），归类为「资料不足」');
    }
    if (benchmarkStatus === 'pending_verification') {
      notes.push('测速/延迟/稳定性/流媒体/AI兼容性尚未接入探针实测，归类为「待核验」');
    }
    if (!brand.discountCode) {
      notes.push('最新官方 AFF 映射未附带通用优惠码（保持未提供状态）');
    }
    if (isOutdated) {
      notes.push(`建档日期距离核查基准超过 ${outdatedThresholdDays} 天，列为「可能过期」需人工复查`);
    }

    return {
      brandId: brand.id,
      brandName: brand.name,
      archiveUpdatedAt: brand.data_updated_at || null,
      archiveStatus,
      planDataStatus,
      benchmarkStatus,
      plansCount: bPlans.length,
      notes,
    };
  });

  const planRecords: PlanGovernanceRecord[] = officialPlans.map((plan) => {
    const brandName = brandNameMap.get(plan.brand_id) ?? plan.brand_id;
    const days = countDaysDiff(plan.verifiedAt, referenceCheckDate);
    const status: VerificationStatus = !plan.verifiedAt
      ? 'pending_verification'
      : days !== null && days > outdatedThresholdDays
        ? 'potentially_outdated'
        : 'verified';

    return {
      planId: plan.id,
      brandId: plan.brand_id,
      brandName,
      period: plan.period,
      price: plan.price,
      dataGb: plan.data_gb,
      sourceVerifiedAt: plan.verifiedAt,
      status,
    };
  });

  const articleRecords: ArticleGovernanceRecord[] = [
    ...enrichedReviewArticles.map((r) => {
      const days = countDaysDiff(r.article.updatedAt, referenceCheckDate);
      const bPlans = getPlansForBrand(r.brand.id);
      const status: VerificationStatus =
        bPlans.length === 0
          ? 'insufficient_data'
          : days !== null && days > outdatedThresholdDays
            ? 'potentially_outdated'
            : 'verified';
      return {
        articleId: r.article.id,
        slug: r.article.slug,
        url: `/reviews/${r.article.slug}/`,
        hub: 'reviews' as const,
        title: r.article.title,
        publishedAt: r.article.publishedAt,
        updatedAt: r.article.updatedAt,
        status,
        relatedBrandIds: [r.brand.id],
        reason:
          bPlans.length === 0
            ? '关联品牌无固定结构化套餐，保持官方实时方案说明，实测性能列为待核验'
            : '正文已核对真实套餐与最新 AFF，实测跑分维度统一标注待验证',
      };
    }),
    ...allEnrichedGuides.map((g) => {
      const days = countDaysDiff(g.article.updatedAt, referenceCheckDate);
      const status: VerificationStatus =
        days !== null && days > outdatedThresholdDays ? 'potentially_outdated' : 'verified';
      return {
        articleId: g.article.id,
        slug: g.article.slug,
        url: g.urlPath,
        hub: g.hub,
        title: g.article.title,
        publishedAt: g.article.publishedAt,
        updatedAt: g.article.updatedAt,
        status,
        relatedBrandIds: g.article.relatedBrandIds,
        reason:
          g.hub === 'topics'
            ? '专题对比严格基于当前真实套餐表或分流配置工程常识撰写'
            : '基础技术指南不依赖虚构测速结果',
      };
    }),
  ];

  const impactByBrandId: Record<string, BrandImpactDependency> = {};
  for (const brand of officialBrands) {
    const rev = reviewByBrandId.get(brand.id);
    const guideUrls = allEnrichedGuides
      .filter((g) => {
        if (g.article.relatedBrandIds.includes(brand.id)) return true;
        const textBlob = JSON.stringify(g.article.sections) + JSON.stringify(g.article.faq ?? []);
        return textBlob.includes(brand.name);
      })
      .map((g) => g.urlPath);

    const impactedUrls = Array.from(
      new Set([
        '/',
        '/ranking/',
        '/compare/',
        `/brands/${brand.id}/`,
        ...(rev ? [`/reviews/${rev.article.slug}/`] : []),
        ...guideUrls,
      ])
    );

    impactByBrandId[brand.id] = {
      brandId: brand.id,
      brandName: brand.name,
      impactedUrls,
      brandDetailUrl: `/brands/${brand.id}/`,
      reviewUrl: rev ? `/reviews/${rev.article.slug}/` : null,
      relatedGuideUrls: guideUrls,
      includesRankingAndCompare: true,
    };
  }

  const brandsArchiveCounts = emptyCounts();
  const brandsBenchmarkCounts = emptyCounts();
  for (const b of brandRecords) {
    brandsArchiveCounts[b.archiveStatus] += 1;
    brandsBenchmarkCounts[b.benchmarkStatus] += 1;
  }

  const plansCounts = emptyCounts();
  for (const p of planRecords) {
    plansCounts[p.status] += 1;
  }

  const articlesCounts = emptyCounts();
  for (const a of articleRecords) {
    articlesCounts[a.status] += 1;
  }

  return {
    generatedFromRealFiles: true,
    referenceCheckDate,
    outdatedThresholdDays,
    statusCounts: {
      brandsArchive: brandsArchiveCounts,
      brandsBenchmark: brandsBenchmarkCounts,
      plans: plansCounts,
      articles: articlesCounts,
    },
    brands: brandRecords,
    plans: planRecords,
    articles: articleRecords,
    impactByBrandId,
  };
}
