import type { RallyFilters } from "@/types/rally";

// The address of a page of the result or history list, with its filters.
export function rallyPageHref(base: string, filters: RallyFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.post) params.set("post", filters.post);
  if (filters.team) params.set("team", filters.team);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
