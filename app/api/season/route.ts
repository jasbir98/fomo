/**
 * GET /api/season?slug=<optional> -> SeasonSummary | null
 *
 * Public catalogue data (anon reads only). Browser-cache only, see lib/http/cache.ts.
 */
import "server-only";
import { loadSeasonSummary, type SeasonSummary } from "@/lib/season/server";
import { cachedJson, CACHE_SHORT } from "@/lib/http/cache";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug") ?? undefined;
  const summary = await loadSeasonSummary({ slug: slug || undefined });
  return cachedJson<SeasonSummary | null>(summary, CACHE_SHORT);
}
