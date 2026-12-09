import type { MigratedBrand } from './data-store';
import { officialBrands, rankingConfig } from './data-store';

/**
 * 保留自旧博客 src/lib/lab-ranking.ts 的 Mulberry32 PRNG 与确定性洗牌算法（种子：202797）
 */
function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  const next = createMulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function resolveRankedBrands(seed: number = rankingConfig.shuffleSeed): MigratedBrand[] {
  const byId = new Map(officialBrands.map((b) => [b.id, b]));
  const mid4To6 = deterministicShuffle(rankingConfig.shuffle4To6, seed);
  const top8Ids = [...rankingConfig.fixedTop1To3, ...mid4To6, ...rankingConfig.fixed7To8];
  const top8Set = new Set(top8Ids);

  const top8Brands = top8Ids
    .map((id) => byId.get(id))
    .filter((b): b is MigratedBrand => Boolean(b));

  const tailBrands = officialBrands
    .filter((b) => !top8Set.has(b.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  const tailShuffled = deterministicShuffle(tailBrands, seed);

  return [...top8Brands, ...tailShuffled];
}
