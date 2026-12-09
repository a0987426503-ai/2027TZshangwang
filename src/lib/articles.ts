import reviewsJson from '../data/articles/reviews.json';
import { affMapping, getPlansForBrand, officialBrands } from './data-store';
import type { MigratedBrand, MigratedPlan } from './data-store';
import type {
  ArticleStandardRuleSummary,
  ArticleTocItem,
  ReviewArticle,
} from '../types/articles';

export const ARTICLE_CONTENT_STANDARDS: ArticleStandardRuleSummary = {
  minChineseChars: 3000,
  minSections: 7,
  minFaqCount: 6,
  requireRealPlans: true,
  markUnverifiedMetrics: true,
  forbidFabricatedSpeedOrUnlock: true,
};

export interface EnrichedReviewArticle {
  article: ReviewArticle;
  toc: ArticleTocItem[];
  brand: MigratedBrand;
  plans: MigratedPlan[];
  affiliateRedirectPath: string;
  affiliateUrl: string;
  discountCode: string | null;
  chineseCharCount: number;
  standardsPassed: boolean;
  standardViolations: string[];
}

const rawArticles = reviewsJson as ReviewArticle[];
const brandById = new Map(officialBrands.map((b) => [b.id, b]));
const affByBrandId = new Map(affMapping.officialBrandsAff.map((a) => [a.brandId, a]));

export function buildAutoToc(article: ReviewArticle): ArticleTocItem[] {
  if (Array.isArray(article.toc) && article.toc.length > 0) {
    return article.toc;
  }
  const sectionItems = article.sections.map((sec) => ({
    id: sec.id,
    label: sec.heading,
  }));
  if (article.faq.length > 0) {
    sectionItems.push({ id: 'article-faq', label: '常见问题（FAQ）' });
  }
  return sectionItems;
}

export function countChineseChars(article: ReviewArticle): number {
  const parts: string[] = [
    article.title,
    article.summary,
    ...article.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...(s.bullets ?? []),
      ...(s.subsections ?? []).flatMap((sub) => [
        sub.heading,
        ...sub.paragraphs,
        ...(sub.bullets ?? []),
      ]),
    ]),
    ...article.faq.flatMap((f) => [f.question, f.answer]),
    article.affiliateDisclosure.notice,
  ];
  const matches = parts.join('').match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

export function validateReviewArticle(article: ReviewArticle): string[] {
  const violations: string[] = [];
  if (!brandById.has(article.brandId)) {
    violations.push(`关联品牌 ID 不存在: ${article.brandId}`);
  }
  const cjkCount = countChineseChars(article);
  if (cjkCount < ARTICLE_CONTENT_STANDARDS.minChineseChars) {
    violations.push(`中文正文字符数不足 (${cjkCount} < ${ARTICLE_CONTENT_STANDARDS.minChineseChars})`);
  }
  if (article.sections.length < ARTICLE_CONTENT_STANDARDS.minSections) {
    violations.push(`正文小节数量不足 (${article.sections.length} < ${ARTICLE_CONTENT_STANDARDS.minSections})`);
  }
  if (article.faq.length < ARTICLE_CONTENT_STANDARDS.minFaqCount) {
    violations.push(`FAQ 数量不足 (${article.faq.length} < ${ARTICLE_CONTENT_STANDARDS.minFaqCount})`);
  }
  if (!article.affiliateDisclosure?.notice?.trim()) {
    violations.push('缺少商业推广披露说明');
  }
  return violations;
}

export const enrichedReviewArticles: EnrichedReviewArticle[] = rawArticles.map((article) => {
  const brand = brandById.get(article.brandId);
  if (!brand) {
    throw new Error(`Article ${article.id} references unknown brandId: ${article.brandId}`);
  }
  const aff = affByBrandId.get(brand.id);
  const plans = getPlansForBrand(brand.id);
  const standardViolations = validateReviewArticle(article);

  return {
    article,
    toc: buildAutoToc(article),
    brand,
    plans,
    affiliateRedirectPath: `/go/${brand.id}/`,
    affiliateUrl: aff?.affiliateUrl ?? brand.affiliateUrl,
    discountCode: aff ? aff.discountCode : brand.discountCode,
    chineseCharCount: countChineseChars(article),
    standardsPassed: standardViolations.length === 0,
    standardViolations,
  };
});

export function getReviewBySlug(slug: string): EnrichedReviewArticle | undefined {
  return enrichedReviewArticles.find((item) => item.article.slug === slug);
}

export function getReviewByBrandId(brandId: string): EnrichedReviewArticle | undefined {
  return enrichedReviewArticles.find((item) => item.brand.id === brandId);
}

export interface SmartRelatedReview {
  entry: EnrichedReviewArticle;
  reason: string;
}

function getPriceBracket(minMonthlyPrice: number): 'under_16' | '18_to_22' | '23_plus' | 'realtime' {
  if (minMonthlyPrice <= 0) return 'realtime';
  if (minMonthlyPrice <= 16) return 'under_16';
  if (minMonthlyPrice <= 22) return '18_to_22';
  return '23_plus';
}

function scorePair(
  current: EnrichedReviewArticle,
  candidate: EnrichedReviewArticle,
  explicitIds: Set<string>
): { score: number; reason: string } {
  const curPeriods = new Set(current.plans.map((p) => p.period));
  const candPeriods = new Set(candidate.plans.map((p) => p.period));
  const curDataPeriods = new Set(current.plans.map((p) => p.data_period));
  const candDataPeriods = new Set(candidate.plans.map((p) => p.data_period));
  const curProtos = new Set(current.brand.protocols);
  const candProtos = new Set(candidate.brand.protocols);

  let score = 0;
  const reasons: string[] = [];

  if (curPeriods.has('one_time') && candPeriods.has('one_time')) {
    score += 38;
    reasons.push('均含一次性不限时流量包');
  }
  if (curDataPeriods.has('annual_total') && candDataPeriods.has('annual_total')) {
    score += 36;
    reasons.push('年付均为整年总量机制');
  }
  if (curProtos.has('Trojan') && candProtos.has('Trojan')) {
    score += 34;
    reasons.push('均支持 Trojan 协议');
  }
  if (current.brand.line_category === 'dedicated_bgp' && candidate.brand.line_category === 'dedicated_bgp') {
    score += 30;
    reasons.push('同属专线与 BGP 多线架构');
  }

  const curBracket = getPriceBracket(current.brand.min_monthly_price);
  const candBracket = getPriceBracket(candidate.brand.min_monthly_price);
  if (curBracket === candBracket) {
    if (curBracket === 'under_16') {
      score += 28;
      reasons.push('同属 9.9–15 元低门槛试线对比');
    } else if (curBracket === '18_to_22') {
      score += 24;
      reasons.push('同处 18–22 元主流月付梯度');
    } else if (curBracket === '23_plus') {
      score += 22;
      reasons.push('同属 23 元以上中大流量月付');
    } else {
      score += 26;
      reasons.push('实时弹性方案对照组');
    }
  }

  if (current.brand.launched_year === 2027 && candidate.brand.launched_year === 2027) {
    score += 24;
    reasons.push('同批 2027 年新锐专线对比');
  }
  if (curPeriods.has('year') && candPeriods.has('year') && !curDataPeriods.has('annual_total') && !candDataPeriods.has('annual_total')) {
    score += 12;
    if (reasons.length === 0) reasons.push('均提供按月重置年付方案');
  }
  if (explicitIds.has(candidate.article.id)) {
    score += 6;
  }

  // 根据品牌 ID 稳定性与互链多样性做轻微确定性扰动，避免全站 20 篇文章仅集中指向少数几个头部品牌
  const hashMix =
    (current.brand.id.charCodeAt(0) * 17 + candidate.brand.id.charCodeAt(0) * 31 + candidate.brand.rank * 7) % 9;
  score += hashMix;

  if (reasons.length === 0) {
    reasons.push(
      current.brand.line_category === candidate.brand.line_category
        ? '同属 IEPL 专线参考对照'
        : '同库正式收录品牌延伸对比'
    );
  }

  return { score, reason: reasons.slice(0, 2).join(' · ') };
}

/**
 * 基于真实套餐周期、价格带、协议栈与专线架构计算相关评测文章，避免全站链接集中或出现 0 入链孤立评测。
 */
const smartRelatedMap: Map<string, SmartRelatedReview[]> = (() => {
  const resultMap = new Map<string, SmartRelatedReview[]>();
  const rankedCandidatesMap = new Map<
    string,
    Array<{ entry: EnrichedReviewArticle; score: number; reason: string }>
  >();

  for (const current of enrichedReviewArticles) {
    const explicitIds = new Set(current.article.relatedArticleIds ?? []);
    const candidates = enrichedReviewArticles
      .filter((item) => item.article.id !== current.article.id)
      .map((candidate) => {
        const { score, reason } = scorePair(current, candidate, explicitIds);
        return { entry: candidate, score, reason };
      })
      .sort((a, b) => b.score - a.score || a.entry.brand.rank - b.entry.brand.rank);

    rankedCandidatesMap.set(current.article.id, candidates);
    resultMap.set(
      current.article.id,
      candidates.slice(0, 3).map(({ entry, reason }) => ({ entry, reason }))
    );
  }

  // Pass 2：确保全部 20 篇评测至少有 1 篇高相关同组文章指向它（0 孤立评测）
  const countIncoming = () => {
    const counts = new Map(enrichedReviewArticles.map((e) => [e.article.id, 0]));
    for (const items of resultMap.values()) {
      for (const rel of items) {
        counts.set(rel.entry.article.id, (counts.get(rel.entry.article.id) ?? 0) + 1);
      }
    }
    return counts;
  };

  for (let pass = 0; pass < enrichedReviewArticles.length; pass++) {
    const incoming = countIncoming();
    const orphan = enrichedReviewArticles.find((e) => (incoming.get(e.article.id) ?? 0) === 0);
    if (!orphan) break;

    // 寻找最适合引用该 orphan 的来源文章（优先选择与 orphan 得分最高且其第 3 位被替换后入链仍 >= 2 的文章）
    let bestDonorId: string | null = null;
    let bestScore = -1;
    let bestReason = '同库正式收录品牌延伸对比';

    for (const donor of enrichedReviewArticles) {
      if (donor.article.id === orphan.article.id) continue;
      const currentPicked = resultMap.get(donor.article.id) ?? [];
      if (currentPicked.some((r) => r.entry.article.id === orphan.article.id)) continue;
      const thirdTargetId = currentPicked[2]?.entry.article.id;
      if (thirdTargetId && (incoming.get(thirdTargetId) ?? 0) <= 1) continue;

      const cand = rankedCandidatesMap
        .get(donor.article.id)
        ?.find((c) => c.entry.article.id === orphan.article.id);
      if (cand && cand.score > bestScore) {
        bestScore = cand.score;
        bestDonorId = donor.article.id;
        bestReason = cand.reason;
      }
    }

    if (!bestDonorId) break;
    const prev = resultMap.get(bestDonorId) ?? [];
    resultMap.set(bestDonorId, [...prev.slice(0, 2), { entry: orphan, reason: bestReason }]);
  }

  return resultMap;
})();

export function getSmartRelatedReviews(
  current: EnrichedReviewArticle,
  limit = 3
): SmartRelatedReview[] {
  return (smartRelatedMap.get(current.article.id) ?? []).slice(0, limit);
}

export function getRelatedReviews(
  current: EnrichedReviewArticle,
  limit = 3
): EnrichedReviewArticle[] {
  return getSmartRelatedReviews(current, limit).map((item) => item.entry);
}

export function getReviewPrevNext(current: EnrichedReviewArticle): {
  prev: EnrichedReviewArticle | null;
  next: EnrichedReviewArticle | null;
} {
  const idx = enrichedReviewArticles.findIndex((i) => i.article.id === current.article.id);
  return {
    prev: idx > 0 ? enrichedReviewArticles[idx - 1] : null,
    next: idx >= 0 && idx < enrichedReviewArticles.length - 1 ? enrichedReviewArticles[idx + 1] : null,
  };
}
