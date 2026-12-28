/**
 * Postgres `uuid` columns reject anything that isn't a full UUID with
 * "invalid input syntax for type uuid" (22P02). Ids arriving from a URL
 * (/api/events/[id], /event/[id], saved items) are untrusted: scanners and
 * copy-pasted links send truncated ids. Check before querying, and treat a
 * malformed id as "no such row" instead of a server error.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
