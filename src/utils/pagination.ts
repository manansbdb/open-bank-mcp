import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../constants.js";
import type { Page } from "../types.js";

export function paginate<T>(items: readonly T[], limit = DEFAULT_PAGE_SIZE, offset = 0): Page<T> {
  const safeLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
  const safeOffset = Math.max(offset, 0);
  const slice = items.slice(safeOffset, safeOffset + safeLimit);
  const next = safeOffset + slice.length;
  const hasMore = next < items.length;
  const page: Page<T> = {
    total: items.length,
    count: slice.length,
    offset: safeOffset,
    limit: safeLimit,
    items: slice,
    has_more: hasMore,
  };
  if (hasMore) {
    page.next_offset = next;
  }
  return page;
}
