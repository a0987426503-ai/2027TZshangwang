import type { APIRoute } from 'astro';
import { buildSiteSearchIndex } from '../lib/search-index';

export const prerender = true;

export const GET: APIRoute = () => {
  const index = buildSiteSearchIndex();
  return new Response(JSON.stringify(index), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
