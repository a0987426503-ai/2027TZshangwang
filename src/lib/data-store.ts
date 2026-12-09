import brandsJson from '../data/brands/brands.json';
import plansJson from '../data/plans/plans.json';
import rankingConfigJson from '../data/ranking/ranking-config.json';
import rawAffLinksJson from '../data/raw-aff-links.json';
import affLinksJson from '../data/aff-links.json';

export interface MigratedBrand {
  id: string;
  slug: string;
  rank: number;
  name: string;
  featured: boolean;
  featured_order: number | null;
  launched_year: number;
  min_monthly_price: number;
  plans_summary: string;
  line_type_raw: string;
  line_category: string;
  protocols_raw: string;
  protocols: string[];
  device_limit_type: string;
  client_support: string;
  refund_policy: string;
  data_updated_at: string;
  highlight_summary: string;
  affiliateUrl: string;
  affiliateCode: string | null;
  discountCode: string | null;
  historicalAffiliateUrl: string;
  historicalPromoCode: string | null;
  affiliateEnabled: boolean;
  affiliateStatus: string;
  verificationStatus: string;
  speedTest: string;
  stability: string;
  latency: string;
  streamingSupport: string;
  aiCompatibility: string;
}

export interface MigratedPlan {
  id: string;
  brand_id: string;
  name: string;
  period: 'month' | 'year' | 'one_time' | string;
  price: number;
  currency: string;
  data_gb: number;
  data_period: string;
  is_primary_monthly: boolean;
  note: string;
  status: string;
  verifiedAt: string | null;
}

export const officialBrands = brandsJson as MigratedBrand[];
export const officialPlans = plansJson as MigratedPlan[];
export const rankingConfig = rankingConfigJson;
export const rawAffArchive = rawAffLinksJson;
export const affMapping = affLinksJson;

export function getPlansForBrand(brandId: string): MigratedPlan[] {
  return officialPlans.filter((plan) => plan.brand_id === brandId);
}
