import affLinks from '../../src/data/aff-links.json';

interface PagesContext {
  request: Request;
  params: {
    brandId?: string | string[];
  };
}

interface OfficialAffItem {
  brandId: string;
  brandName: string;
  affiliateUrl: string;
}

const OFFICIAL_REDIRECT_MAP = new Map<string, string>(
  (affLinks.officialBrandsAff as OfficialAffItem[])
    .filter((item) => typeof item.brandId === 'string' && item.brandId.length > 0)
    .map((item) => [item.brandId, item.affiliateUrl])
);

const NO_STORE_TEXT_HEADERS = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const method = context.request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        ...NO_STORE_TEXT_HEADERS,
        Allow: 'GET, HEAD',
      },
    });
  }

  const rawParam = context.params.brandId;
  if (typeof rawParam !== 'string' || rawParam.trim().length === 0) {
    return new Response('Not Found', {
      status: 404,
      headers: NO_STORE_TEXT_HEADERS,
    });
  }

  // Strictly lookup by official brandId only; ignore any user query params (redirect/url/target)
  const brandId = rawParam.trim();
  const targetUrl = OFFICIAL_REDIRECT_MAP.get(brandId);

  if (targetUrl === undefined) {
    return new Response('Brand redirect not found', {
      status: 404,
      headers: NO_STORE_TEXT_HEADERS,
    });
  }

  if (typeof targetUrl !== 'string' || !targetUrl.startsWith('https://')) {
    return new Response('Official affiliate link is missing or invalid', {
      status: 500,
      headers: NO_STORE_TEXT_HEADERS,
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: targetUrl,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
