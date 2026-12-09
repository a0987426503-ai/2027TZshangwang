import type { SiteSearchItem } from './search-index';

export type { SiteSearchItem };

export interface SearchResultMatch {
  item: SiteSearchItem;
  score: number;
}

const HISTORY_KEY = 'gt_local_search_history_v1';
const MAX_HISTORY = 8;

let cachedIndexPromise: Promise<SiteSearchItem[]> | null = null;

export function fetchSiteSearchIndex(): Promise<SiteSearchItem[]> {
  if (!cachedIndexPromise) {
    cachedIndexPromise = fetch('/search-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SiteSearchItem[]>;
      })
      .catch(() => {
        cachedIndexPromise = null;
        return [];
      });
  }
  return cachedIndexPromise;
}

export function tokenizeQuery(raw: string): string[] {
  return raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

/**
 * 本地多关键词相关度计算：
 * - 全部 token 必须命中标题 / 拼音 / 关键词 / 摘要之一（AND 逻辑，保证精准）
 * - 权重：标题精确 > 标题包含 > 拼音/品牌 ID > 标签/套餐属性 > 摘要
 */
export function runLocalSearch(
  items: SiteSearchItem[],
  rawQuery: string,
  kindFilter = 'all'
): SearchResultMatch[] {
  const tokens = tokenizeQuery(rawQuery);
  const filteredPool = kindFilter === 'all' ? items : items.filter((item) => item.kind === kindFilter);

  if (tokens.length === 0) {
    return [];
  }

  const normalizedFull = rawQuery.trim().toLowerCase();
  const matches: SearchResultMatch[] = [];

  for (const item of filteredPool) {
    const titleLower = item.title.toLowerCase();
    const summaryLower = item.summary.toLowerCase();
    const pinyinLower = item.pinyin.toLowerCase();
    const keywordsLower = item.keywords.join(' ').toLowerCase();
    const fullHaystack = `${titleLower} ${pinyinLower} ${keywordsLower} ${summaryLower}`;

    const allMatched = tokens.every((tk) => fullHaystack.includes(tk));
    if (!allMatched) continue;

    let score = 0;
    if (titleLower === normalizedFull) score += 120;
    if (titleLower.includes(normalizedFull)) score += 60;

    for (const tk of tokens) {
      if (titleLower.includes(tk)) score += 35;
      if (item.keywords.some((k) => k.toLowerCase() === tk)) score += 40;
      if (pinyinLower.split(/\s+/).some((py) => py === tk || py.startsWith(tk))) score += 28;
      else if (pinyinLower.includes(tk)) score += 16;
      if (keywordsLower.includes(tk)) score += 18;
      if (summaryLower.includes(tk)) score += 8;
    }

    // 同等匹配下：品牌档案 / 深度评测 / 知识指南略优先于细分单个套餐
    if (item.kind === 'brand' || item.kind === 'review') score += 6;
    else if (item.kind === 'knowledge' || item.kind === 'topic' || item.kind === 'page') score += 5;

    matches.push({ item, score });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches;
}

export function escHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function highlightQueryTerms(text: string, tokens: string[]): string {
  const safe = escHtml(text);
  if (tokens.length === 0) return safe;

  const escapedTokens = tokens
    .filter((t) => t.length >= 1)
    .sort((a, b) => b.length - a.length)
    .map((t) => escHtml(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (escapedTokens.length === 0) return safe;
  const re = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
  return safe.replace(
    re,
    '<mark class="rounded bg-[var(--gt-accent-soft)] px-1 font-semibold text-[var(--gt-heading)]">$1</mark>'
  );
}

export function getSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

export function saveSearchHistory(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 60) return getSearchHistory();
  const next = [trimmed, ...getSearchHistory().filter((q) => q.toLowerCase() !== trimmed.toLowerCase())].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removeSearchHistoryItem(query: string): string[] {
  const next = getSearchHistory().filter((q) => q !== query);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearSearchHistory(): string[] {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {}
  return [];
}
