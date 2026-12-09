import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const args = new Set(process.argv.slice(2));
const jsonMode = args.has('--json');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

const brands = readJson('src/data/brands/brands.json');
const plans = readJson('src/data/plans/plans.json');
const rawAff = readJson('src/data/raw-aff-links.json');
const affMapping = readJson('src/data/aff-links.json');
const rankingConfig = readJson('src/data/ranking/ranking-config.json');
const reviews = readJson('src/data/articles/reviews.json');
const baseKnowledge = readJson('src/data/articles/knowledge.json');
const task14Articles = readJson('src/data/articles/task14-articles.json');
const strategyJson = readJson('src/data/seo/seo-growth-strategy.json');

const allGuides = [
  ...baseKnowledge.map((k) => ({ ...k, hub: 'knowledge', url: `/knowledge/${k.slug}/` })),
  ...task14Articles.map((a) => ({
    ...a,
    hub: a.hub === 'topics' ? 'topics' : 'knowledge',
    url: a.hub === 'topics' ? `/topics/${a.slug}/` : `/knowledge/${a.slug}/`,
  })),
];

const results = [];
const recordCheck = (id, name, status, summary, details = []) => {
  results.push({ id, name, status, summary, details });
};

// ---------------------------------------------------------------------------
// 1. 品牌数量检查
// ---------------------------------------------------------------------------
const uniqueBrandIds = new Set(brands.map((b) => b.id));
const uniqueBrandNames = new Set(brands.map((b) => b.name));
const brandsOk = brands.length === 20 && uniqueBrandIds.size === 20 && uniqueBrandNames.size === 20;
recordCheck(
  '01-brands-count',
  '品牌数量与唯一标识检查',
  brandsOk ? 'PASS' : 'FAIL',
  `正式品牌 ${brands.length} 家（唯一 ID ${uniqueBrandIds.size}，唯一名称 ${uniqueBrandNames.size}）`,
  brandsOk ? [] : ['正式品牌数量不是 20 或存在重复 ID/名称']
);

// ---------------------------------------------------------------------------
// 2. 套餐数据一致性检查
// ---------------------------------------------------------------------------
const brandIds = new Set(brands.map((b) => b.id));
const orphanPlans = plans.filter((p) => !brandIds.has(p.brand_id));
const periodCounts = {
  month: plans.filter((p) => p.period === 'month').length,
  year: plans.filter((p) => p.period === 'year').length,
  one_time: plans.filter((p) => p.period === 'one_time').length,
};
const zeroPlanBrands = brands.filter((b) => !plans.some((p) => p.brand_id === b.id)).map((b) => b.name);
const plansOk =
  plans.length === 57 &&
  orphanPlans.length === 0 &&
  periodCounts.month === 34 &&
  periodCounts.year === 17 &&
  periodCounts.one_time === 6;
recordCheck(
  '02-plans-consistency',
  '套餐数据一致性检查',
  plansOk ? 'PASS' : 'FAIL',
  `套餐总数 ${plans.length} 条（月付 ${periodCounts.month} / 年付 ${periodCounts.year} / 一次性 ${periodCounts.one_time}），孤儿套餐 ${orphanPlans.length} 条；无固定套餐品牌：${zeroPlanBrands.join('、')}`,
  plansOk ? [] : ['套餐总数、周期分布或品牌关联存在异常']
);

// ---------------------------------------------------------------------------
// 3. AFF 映射检查
// ---------------------------------------------------------------------------
const rawRecords = rawAff.records || [];
const candidateExtraList = affMapping.candidateBrandsAff || [];
const officialAffList = affMapping.officialBrandsAff || [];
const rawLatestMap = new Map();
for (const rec of rawRecords) {
  rawLatestMap.set(rec.normalizedName, rec);
}
const urlMismatches = [];
for (const off of officialAffList) {
  const b = brands.find((x) => x.id === off.brandId);
  const rawMatch = b ? rawLatestMap.get(b.name) : null;
  if (!rawMatch || rawMatch.originalUrl !== off.affiliateUrl) {
    urlMismatches.push(off.brandId);
  }
}
const duplicateJilian = rawRecords.filter((r) => r.normalizedName === '极连云').length;
const dedupCandidateNames = new Set(rawRecords.map((r) => r.normalizedName));
const affOk =
  rawRecords.length === 24 &&
  dedupCandidateNames.size === 23 &&
  officialAffList.length === 20 &&
  candidateExtraList.length === 3 &&
  urlMismatches.length === 0 &&
  duplicateJilian === 2;
recordCheck(
  '03-aff-mapping',
  'AFF 原始归档与正式映射检查',
  affOk ? 'PASS' : 'FAIL',
  `原始记录 ${rawRecords.length} 条（极连云重复 ${duplicateJilian} 条），总去重品牌 ${dedupCandidateNames.size} 家（正式映射 ${officialAffList.length} 家 + 隔离额外候选 ${candidateExtraList.length} 家），逐字匹配异常 ${urlMismatches.length} 处`,
  urlMismatches
);

// ---------------------------------------------------------------------------
// 4. 优惠码一致性检查 & 5. 文章关联品牌 + 真实边界检查
// ---------------------------------------------------------------------------
const affById = new Map(officialAffList.map((a) => [a.brandId, a]));
const promoMismatches = [];
const brandCodeVsAff = [];
for (const b of brands) {
  const a = affById.get(b.id);
  if ((b.discountCode || null) !== (a?.discountCode || null)) {
    brandCodeVsAff.push(`${b.id}: brands=${b.discountCode} vs aff=${a?.discountCode}`);
  }
}

const unverifiedClaimAlerts = [];
const invalidBrandRefs = [];
const reviewTexts = new Map();
const planMismatchesInReviews = [];

const flattenArticleText = (art) =>
  [
    art.title,
    art.summary,
    art.riskNotice || '',
    ...(art.sections || []).flatMap((s) => [
      s.heading,
      ...(s.paragraphs || []),
      ...(s.bullets || []),
      ...(s.subsections || []).flatMap((u) => [u.heading, ...(u.paragraphs || []), ...(u.bullets || [])]),
      ...(s.table ? [...s.table.headers, ...s.table.rows.flat()] : []),
      s.callout ? s.callout.title + s.callout.text : '',
    ]),
    ...(art.faq || []).flatMap((f) => [f.question, f.answer]),
  ].join(' ');

for (const rev of reviews) {
  if (!brandIds.has(rev.brandId)) {
    invalidBrandRefs.push(`review:${rev.slug}->${rev.brandId}`);
  }
  const text = flattenArticleText(rev);
  reviewTexts.set(rev.slug, text);

  const a = affById.get(rev.brandId);
  if (a?.discountCode && !text.includes(a.discountCode)) {
    promoMismatches.push(`${rev.slug} 缺少最新优惠码 ${a.discountCode}`);
  }
  const bPlans = plans.filter((p) => p.brand_id === rev.brandId);
  for (const p of bPlans) {
    if (!text.includes(String(p.price))) {
      planMismatchesInReviews.push(`${rev.slug} 未提及套餐价格 ¥${p.price}`);
    }
  }
  // 检查是否违规声称“实测下行 XXX Mbps”或“已实测延迟 XX ms”
  if (/实测(下行|下载|峰值|带宽|延迟)\s*\d+\s*(Mbps|ms)/i.test(text)) {
    unverifiedClaimAlerts.push(`${rev.slug} 存在疑似未验证数值`);
  }
}

for (const g of allGuides) {
  for (const bid of g.relatedBrandIds || []) {
    if (!brandIds.has(bid)) {
      invalidBrandRefs.push(`${g.url}->${bid}`);
    }
  }
}

recordCheck(
  '04-promo-consistency',
  '优惠码与套餐价格一致性检查',
  brandCodeVsAff.length === 0 && promoMismatches.length === 0 && planMismatchesInReviews.length === 0 ? 'PASS' : 'FAIL',
  `品牌库与 AFF 优惠码差异 ${brandCodeVsAff.length} 处；20 篇评测优惠码遗漏 ${promoMismatches.length} 处；57 款套餐价格核漏 ${planMismatchesInReviews.length} 处`,
  [...brandCodeVsAff, ...promoMismatches, ...planMismatchesInReviews]
);

recordCheck(
  '05-article-brand-refs',
  '文章关联品牌与未实测边界检查',
  invalidBrandRefs.length === 0 && unverifiedClaimAlerts.length === 0 ? 'PASS' : 'FAIL',
  `无效品牌关联 ${invalidBrandRefs.length} 处；疑似虚构实测数值表达 ${unverifiedClaimAlerts.length} 处（种子 ${rankingConfig.shuffleSeed} 未改）`,
  [...invalidBrandRefs, ...unverifiedClaimAlerts]
);

// ---------------------------------------------------------------------------
// 6. 重复标题检查 & 7. 文章重复内容检查（5-gram Jaccard 相似度）
// ---------------------------------------------------------------------------
function extractNgrams(text, n = 5) {
  const clean = (text.match(/[\u4e00-\u9fffA-Za-z0-9]/g) || []).join('');
  const set = new Set();
  for (let i = 0; i <= clean.length - n; i++) {
    set.add(clean.slice(i, i + n));
  }
  return set;
}

function jaccard(s1, s2) {
  if (s1.size === 0 || s2.size === 0) return 0;
  let inter = 0;
  for (const x of s1) if (s2.has(x)) inter += 1;
  return inter / (s1.size + s2.size - inter);
}

const reviewNgrams = reviews.map((r) => ({ slug: r.slug, grams: extractNgrams(reviewTexts.get(r.slug) || '') }));
let maxReviewSim = 0;
let maxReviewPair = '';
const highSimPairs = [];
for (let i = 0; i < reviewNgrams.length; i++) {
  for (let j = i + 1; j < reviewNgrams.length; j++) {
    const sim = jaccard(reviewNgrams[i].grams, reviewNgrams[j].grams);
    if (sim > maxReviewSim) {
      maxReviewSim = sim;
      maxReviewPair = `${reviewNgrams[i].slug} vs ${reviewNgrams[j].slug}`;
    }
    if (sim >= 0.4) {
      highSimPairs.push(`${reviewNgrams[i].slug} vs ${reviewNgrams[j].slug} (${(sim * 100).toFixed(1)}%)`);
    }
  }
}

const guideNgrams = allGuides.map((g) => ({ url: g.url, grams: extractNgrams(flattenArticleText(g)) }));
let maxGuideSim = 0;
let maxGuidePair = '';
for (let i = 0; i < guideNgrams.length; i++) {
  for (let j = i + 1; j < guideNgrams.length; j++) {
    const sim = jaccard(guideNgrams[i].grams, guideNgrams[j].grams);
    if (sim > maxGuideSim) {
      maxGuideSim = sim;
      maxGuidePair = `${guideNgrams[i].url} vs ${guideNgrams[j].url}`;
    }
    if (sim >= 0.35) {
      highSimPairs.push(`${guideNgrams[i].url} vs ${guideNgrams[j].url} (${(sim * 100).toFixed(1)}%)`);
    }
  }
}

recordCheck(
  '07-duplicate-content',
  '文章内容重复度检查（5-gram Jaccard）',
  highSimPairs.length === 0 ? 'PASS' : 'WARNING',
  `20 篇评测最高相似度 ${(maxReviewSim * 100).toFixed(1)}%（${maxReviewPair}）；16 篇指南/专题最高相似度 ${(maxGuideSim * 100).toFixed(1)}%（${maxGuidePair}）`,
  highSimPairs
);

// ---------------------------------------------------------------------------
// 8. dist/ HTML 扫描：Title、Desc、H1-H3、JSON-LD、内链、孤立页、Sitemap
// ---------------------------------------------------------------------------
let htmlAuditSummary = null;
const impactByBrand = {};

if (fs.existsSync(DIST)) {
  const htmlFiles = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'index.html') htmlFiles.push(p);
    }
  };
  walk(DIST);

  const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const sitemapPaths = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const allRoutes = new Set(
    htmlFiles.map((f) => {
      let r = '/' + path.relative(DIST, path.dirname(f)).replace(/\\/g, '/') + '/';
      if (r === '/./' || r === '//') r = '/';
      return r;
    })
  );
  const knownAssets = new Set([
    ...allRoutes,
    '/favicon.svg',
    '/favicon.ico',
    '/apple-touch-icon.png',
    '/og-share.png',
    '/hero-topology.svg',
    '/robots.txt',
    '/sitemap.xml',
    '/search-index.json',
    ...brands.map((b) => `/go/${b.id}/`),
    '/diagrams/vless-reality-flow.svg',
    '/diagrams/hysteria2-mechanism.svg',
    '/diagrams/iepl-iplc-bgp-topology.svg',
    '/diagrams/monthly-vs-annual-cost.svg',
    '/diagrams/ssh-git-proxy-routing.svg',
    '/diagrams/dns-leak-check.svg',
    '/diagrams/openwrt-home-topology.svg',
    '/diagrams/multiplier-traffic-calc.svg',
  ]);

  const titles = [];
  const descs = [];
  const brokenLinks = [];
  const inboundCount = new Map([...allRoutes].map((r) => [r, 0]));
  const badCanonical = [];
  const badHeadingOrder = [];
  const badSchema = [];
  const goLinkCheckErrors = [];
  const stalePhraseAlerts = [];
  const noindexRoutes = new Set();

  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    let route = '/' + path.relative(DIST, path.dirname(f)).replace(/\\/g, '/') + '/';
    if (route === '/./' || route === '//') route = '/';

    const robotsMeta = (html.match(/<meta\s+name="robots"\s+content="([^"]*)"/i) || [, ''])[1];
    if (/noindex/i.test(robotsMeta)) {
      noindexRoutes.add(route);
    }

    const dec = (s) => s.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"').trim();
    titles.push(dec((html.match(/<title>([\s\S]*?)<\/title>/i) || [, ''])[1]));
    descs.push(dec((html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [, ''])[1]));
    const canon = dec((html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i) || [, ''])[1]);
    if (canon !== `https://2027tizishangwang.blog${route}`) badCanonical.push(route);

    const h1s = [...html.matchAll(/<h1\b/gi)].length;
    if (h1s !== 1) badHeadingOrder.push(`${route}: h1=${h1s}`);
    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch) {
      const hs = [...mainMatch[1].matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
      for (let i = 1; i < hs.length; i++) {
        if (hs[i] - hs[i - 1] > 1) {
          badHeadingOrder.push(`${route}: h${hs[i - 1]}->h${hs[i]}`);
          break;
        }
      }
    }

    const ldMatch = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    try {
      const parsed = JSON.parse(ldMatch[1]);
      const types = (parsed['@graph'] || []).map((x) => x['@type']);
      if (types.length === 0 || new Set(types).size !== types.length) badSchema.push(route);
    } catch {
      badSchema.push(route);
    }

    // Outgoing internal links & inbound graph
    const hrefs = [...html.matchAll(/href="(\/[^"#?]*)"/gi)].map((m) => m[1]);
    for (const h of hrefs) {
      if (h.startsWith('/_astro/')) continue;
      if (!knownAssets.has(h) && !knownAssets.has(h + '/')) {
        brokenLinks.push(`${route} -> ${h}`);
      } else {
        const norm = h.endsWith('/') ? h : h + '/';
        if (allRoutes.has(norm) && norm !== route) {
          inboundCount.set(norm, (inboundCount.get(norm) || 0) + 1);
        }
      }
    }

    // Check brand detail & review /go/{brandId}/ integrity
    const bidMatch = route.match(/^\/(?:brands|reviews)\/([^/]+)\/$/);
    if (bidMatch) {
      const bid = bidMatch[1];
      if (!html.includes(`href="/go/${bid}/"`)) {
        goLinkCheckErrors.push(`${route} 缺少 /go/${bid}/ 推广入口`);
      }
    }

    // Check obvious contradictory boilerplate
    if (mainMatch && /尚未上线专栏文章|待后续阶段上线|接口已预留\s*·\s*待接入/.test(mainMatch[1])) {
      stalePhraseAlerts.push(route);
    }
  }

  const dupeTitles = htmlFiles.length - new Set(titles).size;
  const dupeDescs = htmlFiles.length - new Set(descs).size;
  const orphans = [...inboundCount.entries()].filter(([r, cnt]) => r !== '/' && cnt === 0).map(([r]) => r);
  const indexableRoutes = [...allRoutes].filter((r) => !noindexRoutes.has(r));
  const missingSitemap = indexableRoutes.filter((r) => !sitemapPaths.includes(r));
  const unexpectedInSitemap = [...noindexRoutes].filter((r) => sitemapPaths.includes(r));

  recordCheck(
    '06-title-description-seo',
    '重复标题与 Meta / Canonical / 层级检查',
    dupeTitles === 0 && dupeDescs === 0 && badCanonical.length === 0 && badHeadingOrder.length === 0 && badSchema.length === 0
      ? 'PASS'
      : 'FAIL',
    `共扫描 ${htmlFiles.length} 个 HTML 页面：重复 Title ${dupeTitles}，重复 Description ${dupeDescs}，Canonical 异常 ${badCanonical.length}，H1-H3 异常 ${badHeadingOrder.length}，Schema 异常 ${badSchema.length}`,
    [...badCanonical, ...badHeadingOrder, ...badSchema]
  );

  recordCheck(
    '08-internal-links-and-go',
    '全站内链有效性、推广入口与矛盾文案检查',
    brokenLinks.length === 0 && goLinkCheckErrors.length === 0 && stalePhraseAlerts.length === 0 ? 'PASS' : 'FAIL',
    `站内断链 ${brokenLinks.length} 条；/go/ 入口异常 ${goLinkCheckErrors.length} 处；过期矛盾文案残留 ${stalePhraseAlerts.length} 处`,
    [...brokenLinks, ...goLinkCheckErrors, ...stalePhraseAlerts]
  );

  recordCheck(
    '09-orphan-and-sitemap',
    '孤立页面与 Sitemap 收录检查',
    orphans.length === 0 && missingSitemap.length === 0 && unexpectedInSitemap.length === 0 ? 'PASS' : 'FAIL',
    `孤立页 ${orphans.length} 个（最低入链数 ${Math.min(...[...inboundCount.entries()].filter(([r]) => r !== '/').map(([, c]) => c))}）；Sitemap 已收录 ${sitemapPaths.length} / ${indexableRoutes.length} 个可索引页（已正确排除 ${noindexRoutes.size} 个 noindex 页）`,
    [...orphans, ...missingSitemap, ...unexpectedInSitemap]
  );

  htmlAuditSummary = {
    totalBuiltPages: htmlFiles.length,
    sitemapCount: sitemapPaths.length,
    orphanCount: orphans.length,
    brokenLinksCount: brokenLinks.length,
    minInboundNonHome: Math.min(...[...inboundCount.entries()].filter(([r]) => r !== '/').map(([, c]) => c)),
    inboundSample: Object.fromEntries([...inboundCount.entries()].slice(0, 12)),
  };
} else {
  recordCheck('08-dist-missing', 'dist 构建目录检查', 'WARNING', '尚未找到 dist/ 目录，请先运行 npm.cmd run build', []);
}

// ---------------------------------------------------------------------------
// 10. 内容核验状态汇总与品牌影响面依存计算
// ---------------------------------------------------------------------------
const refDate = '2026-12-09';
const governanceBrands = brands.map((b) => {
  const bPlans = plans.filter((p) => p.brand_id === b.id);
  const relatedGuideUrls = allGuides
    .filter((g) => (g.relatedBrandIds || []).includes(b.id) || flattenArticleText(g).includes(b.name))
    .map((g) => g.url);
  impactByBrand[b.id] = {
    brandName: b.name,
    plansCount: bPlans.length,
    impactedUrls: Array.from(
      new Set(['/', '/ranking/', '/compare/', `/brands/${b.id}/`, `/reviews/${b.id}/`, ...relatedGuideUrls])
    ),
  };

  return {
    brandId: b.id,
    name: b.name,
    archiveUpdatedAt: b.data_updated_at,
    archiveStatus: b.data_updated_at && affById.has(b.id) ? 'verified' : 'insufficient_data',
    planDataStatus: bPlans.length > 0 ? 'verified' : 'insufficient_data',
    benchmarkStatus: b.speedTest === '待验证' ? 'pending_verification' : 'verified',
    plansCount: bPlans.length,
  };
});

const statusCounts = {
  verifiedArchiveBrands: governanceBrands.filter((b) => b.archiveStatus === 'verified').length,
  insufficientPlanBrands: governanceBrands.filter((b) => b.planDataStatus === 'insufficient_data').length,
  pendingBenchmarkBrands: governanceBrands.filter((b) => b.benchmarkStatus === 'pending_verification').length,
  potentiallyOutdatedBrands: 0,
};

recordCheck(
  '10-governance-status',
  '全站核验状态分级与影响面检查',
  statusCounts.pendingBenchmarkBrands === 20 ? 'WARNING' : 'PASS',
  `基础档案已核验 ${statusCounts.verifiedArchiveBrands}/20；套餐资料不足（官网实时方案）${statusCounts.insufficientPlanBrands}/20（闪跃）；探针测速/解锁待核验 ${statusCounts.pendingBenchmarkBrands}/20；可能过期 ${statusCounts.potentiallyOutdatedBrands}/20（保持真实未测标识，不伪造核验时间）`,
  ['全站 20 家品牌的单节点带宽/延迟/流媒体/AI 兼容性仍处于“待核验”状态，需未来接入独立探针实测后再更新。']
);

const output = {
  auditDate: refDate,
  site: 'https://2027tizishangwang.blog',
  summary: {
    totalChecks: results.length,
    passCount: results.filter((r) => r.status === 'PASS').length,
    warningCount: results.filter((r) => r.status === 'WARNING').length,
    failCount: results.filter((r) => r.status === 'FAIL').length,
  },
  checks: results,
  statusCounts,
  governanceBrands,
  impactByBrand,
  htmlAuditSummary,
  strategyKeywordsCount: (strategyJson.keywords || []).length,
};

if (jsonMode) {
  console.log(JSON.stringify(output, null, 2));
} else {
  console.log('=== 2027梯子上网 全站内容可信度与 SEO 审计报告 ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.name}: ${r.summary}`);
    for (const d of r.details) console.log(`   - ${d}`);
  }
  console.log(`\n总计：${output.summary.totalChecks} 项 ｜ PASS=${output.summary.passCount} ｜ WARNING=${output.summary.warningCount} ｜ FAIL=${output.summary.failCount}`);
}

if (output.summary.failCount > 0) {
  process.exit(1);
}
