import { getPlansForBrand, officialBrands, officialPlans } from './data-store';
import { enrichedReviewArticles } from './articles';
import { allEnrichedGuides } from './knowledge';
import { resolveRankedBrands } from './ranking';

export type SearchItemKind = 'brand' | 'review' | 'plan' | 'knowledge' | 'topic' | 'page';

export interface SiteSearchItem {
  id: string;
  kind: SearchItemKind;
  categoryLabel: string;
  title: string;
  summary: string;
  url: string;
  pinyin: string;
  keywords: string[];
  date?: string;
}

const BRAND_PINYIN_MAP: Record<string, string> = {
  huanqiuti: 'huanqiuti hqt 环球梯 huan qiu ti',
  dalaoyun: 'dalaoyun dly 大佬云 da lao yun',
  yunjixiexian: 'yunjixiexian yjx 云界线 yun jie xian',
  shenxingjiasu: 'shenxingjiasu sxjs sx 神行加速 shen xing jia su',
  liulianyuan: 'liulianyun liulianyuan lly 榴莲云 liu lian yun',
  shandianshu: 'shandianshu sds 闪电鼠 shan dian shu',
  jilian: 'jilianyun jilian jly 极连云 ji lian yun',
  guangsuyun: 'guangsuyun gsy 光速云 guang su yun',
  yinxingren: 'yinxingren yxr 隐形人 yin xing ren',
  feiv: 'feiv fv 飞V fei v',
  shanyue: 'shanyue sy 闪跃 shan yue',
  lingdongyun: 'lingdongyun ldy 灵动云 ling dong yun',
  tiziyun: 'tiziyun tzy 梯子云 ti zi yun',
  muguangjiasu: 'muguangjiasu mgjs 暮光加速 mu guang jia su',
  langwang: 'langwang lw 浪网 lang wang',
  guangnianti: 'guangnianti gnt 光年梯 guang nian ti',
  kexin: 'kexinyun kexin kxy 可信云 ke xin yun',
  sujie: 'sujie sj 速界 su jie',
  bianyuan: 'bianyuanjiedian bianyuan byjd 边缘节点 bian yuan jie dian',
  kuaili: 'kuaili kl 快狸 kuai li',
};

const TECH_PINYIN_RULES: Array<[RegExp, string]> = [
  [/协议/g, 'xieyi xy'],
  [/分流/g, 'fenliu fl'],
  [/排障|排查/g, 'paizhang paicha pz pc'],
  [/套餐/g, 'taocan tc'],
  [/月付/g, 'yuefu yf'],
  [/年付/g, 'nianfu nf'],
  [/不限时|一次性/g, 'buxianshi yicixing bxs ycx'],
  [/软路由/g, 'ruanluyou rly'],
  [/订阅/g, 'dingyue dy'],
  [/倍率/g, 'beilv bl'],
  [/泄漏|泄露/g, 'xielou xl'],
  [/专线/g, 'zhuanxian zx'],
  [/排行榜/g, 'paihangbang phb'],
  [/对比/g, 'duibi db'],
];

function extractTechPinyin(text: string): string {
  const hits: string[] = [];
  for (const [re, py] of TECH_PINYIN_RULES) {
    if (re.test(text)) hits.push(py);
  }
  return Array.from(new Set(hits)).join(' ');
}

const PERIOD_TEXT: Record<string, string> = {
  month: '月付',
  year: '年付',
  one_time: '一次性不限时 买断',
};

/**
 * 构建期生成的全站轻量检索索引（绝不包含 AFF 推广跳转真实地址、私钥或候选未收录库）
 */
export function buildSiteSearchIndex(): SiteSearchItem[] {
  const items: SiteSearchItem[] = [];
  const rankedBrands = resolveRankedBrands();
  const brandById = new Map(officialBrands.map((b) => [b.id, b]));
  const rankPosById = new Map(rankedBrands.map((b, i) => [b.id, i + 1]));

  // 1. 全站功能枢纽页（排行榜、套餐对比）
  items.push({
    id: 'page-ranking',
    kind: 'page',
    categoryLabel: '排行榜与对比',
    title: '2027 机场品牌排行榜（20 家收录品牌总览）',
    summary: '集中展示 20 家正式收录机场的固定席位与确定性随机排序（种子 202797）、套餐价格概览、优惠码与待验证说明。',
    url: '/ranking/',
    pinyin: 'paihangbang jichang bangdan 2027',
    keywords: ['排行榜', '20家机场', '固定推荐位', '种子202797', '优惠码'],
  });

  items.push({
    id: 'page-compare',
    kind: 'page',
    categoryLabel: '排行榜与对比',
    title: '机场套餐横向对比工具（57 款真实套餐并排比价）',
    summary: '支持最多勾选 4 家品牌对比 57 款真实套餐价格、流量配额、重置周期与设备限制说明，可按月付、年付、一次性筛选。',
    url: '/compare/',
    pinyin: 'taocan duibi hengxiang bijia compare',
    keywords: ['套餐对比', '价格比较', '月付', '年付', '一次性不限时', '57款套餐'],
  });

  // 2. 20 家正式机场品牌档案（不包含真实 AFF URL，仅公开档案参数与站内路径）
  for (const brand of rankedBrands) {
    const pos = rankPosById.get(brand.id) ?? 99;
    const bPlans = getPlansForBrand(brand.id);
    const planKw = bPlans.flatMap((p) => [p.name, `¥${p.price}`, `${p.price}元`, `${p.data_gb}GB`, PERIOD_TEXT[p.period] ?? p.period]);
    items.push({
      id: `brand-${brand.id}`,
      kind: 'brand',
      categoryLabel: '品牌档案',
      title: `${brand.name} 品牌档案与套餐详情（榜位 #${pos}）`,
      summary: `${brand.plans_summary || brand.highlight_summary}｜线路：${brand.line_type_raw}｜协议：${brand.protocols.join(' / ')}${brand.discountCode ? `｜优惠码：${brand.discountCode}` : ''}`,
      url: `/brands/${brand.id}/`,
      pinyin: `${BRAND_PINYIN_MAP[brand.id] ?? brand.id} jichang dangan`,
      keywords: [
        brand.id,
        brand.name,
        brand.line_type_raw,
        ...brand.protocols,
        ...(brand.discountCode ? [brand.discountCode, '优惠码'] : []),
        ...planKw,
      ],
      date: brand.data_updated_at,
    });
  }

  // 3. 57 条真实套餐索引（直达套餐对比页预筛选视图或品牌档案）
  for (const plan of officialPlans) {
    const brand = brandById.get(plan.brand_id);
    if (!brand) continue;
    const pText = PERIOD_TEXT[plan.period] ?? plan.period;
    items.push({
      id: `plan-${plan.id}`,
      kind: 'plan',
      categoryLabel: '套餐方案',
      title: `${brand.name} · ${plan.name}（¥${plan.price} / ${plan.data_gb}GB）`,
      summary: `品牌：${brand.name}｜周期：${pText}｜价格：¥${plan.price} ${plan.currency}｜流量：${plan.data_gb} GB｜线路：${brand.line_type_raw}${plan.note ? `｜${plan.note}` : ''}`,
      url: `/compare/?brand=${encodeURIComponent(brand.id)}`,
      pinyin: `${BRAND_PINYIN_MAP[brand.id] ?? brand.id} ${extractTechPinyin(pText)} taocan`,
      keywords: [
        brand.id,
        brand.name,
        plan.name,
        pText,
        `${plan.price}`,
        `¥${plan.price}`,
        `${plan.price}元`,
        `${plan.data_gb}GB`,
        ...brand.protocols,
      ],
    });
  }

  // 4. 20 篇原创深度评测文章
  for (const rev of enrichedReviewArticles) {
    const bName = rev.brand.name;
    items.push({
      id: rev.article.id,
      kind: 'review',
      categoryLabel: '深度评测',
      title: rev.article.title,
      summary: rev.article.summary,
      url: `/reviews/${rev.article.slug}/`,
      pinyin: `${BRAND_PINYIN_MAP[rev.brand.id] ?? rev.brand.id} pingce zenmeyang`,
      keywords: [
        rev.brand.id,
        bName,
        rev.article.category,
        ...rev.brand.protocols,
        ...rev.article.tags,
        ...(rev.discountCode ? [rev.discountCode] : []),
      ],
      date: rev.article.updatedAt,
    });
  }

  // 5. 12 篇知识中心指南 + 4 篇深度专题文章
  for (const g of allEnrichedGuides) {
    const combinedForPy = `${g.article.title} ${g.article.category} ${g.article.tags.join(' ')}`;
    items.push({
      id: g.article.id,
      kind: g.hub === 'topics' ? 'topic' : 'knowledge',
      categoryLabel: g.hub === 'topics' ? '专题分析' : '知识指南',
      title: g.article.title,
      summary: g.article.summary,
      url: g.urlPath,
      pinyin: `${g.article.slug.replace(/-/g, ' ')} ${extractTechPinyin(combinedForPy)}`,
      keywords: [
        g.article.slug,
        g.article.category,
        g.theme,
        ...g.article.tags,
      ],
      date: g.article.updatedAt,
    });
  }

  return items;
}
