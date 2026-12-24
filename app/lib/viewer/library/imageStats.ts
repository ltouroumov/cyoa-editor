import type { CacheItem } from '~/lib/shared/tables/viewer_projects';
import { isCacheable } from '~/lib/shared/url';
import type { Project } from '~/lib/types/v1';
import type { RowInfo } from '~/lib/types/viewer/library';

export function countProjectImages(project: Project): {
  totalRows: number;
  totalImages: number;
} {
  let totalRows = 0;
  let totalImages = 0;
  for (const row of project.rows) {
    totalRows++;

    if (isCacheable(row.image)) {
      totalImages++;
    }
    for (const obj of row.objects) {
      if (isCacheable(obj.image)) {
        totalImages++;
      }

      for (const addon of obj.addons) {
        if (isCacheable(addon.image)) {
          totalImages++;
        }
      }
    }
  }

  return { totalRows, totalImages };
}

export const sumCachedImages = (
  items: CacheItem[],
): { count: number; size: number } =>
  items.reduce(
    (acc, item) =>
      item.type === 'images.row'
        ? { count: acc.count + item.count, size: acc.size + (item.size ?? 0) }
        : acc,
    { count: 0, size: 0 },
  );

export function selectionImageStats(
  rows: RowInfo[],
  items: CacheItem[],
): { total: number; cached: number } {
  if (rows.length === 0) return { total: 0, cached: 0 };

  const total = rows.reduce((acc, r) => acc + (r.totalImageCount || 0), 0);

  const cachedByRow = items.reduce(
    (acc, item) => {
      if (item.type === 'images.row') acc[item.rowId] = item.count;
      return acc;
    },
    {} as Record<string, number>,
  );
  const cached = rows.reduce((acc, r) => acc + (cachedByRow[r.id] ?? 0), 0);

  return { total, cached };
}
