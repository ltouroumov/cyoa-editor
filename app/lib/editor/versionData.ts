/** The stored form of a version's data. Also used by the maintenance worker. */
import type { VersionCounts } from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';
import { ObjectType } from '~/lib/types/v2/objects/base';

/**
 * Counts what is linked into the project: deletions leave orphaned objects
 * behind. The backpack page is not counted, but what it holds is.
 */
export function countContent({ content }: Project): VersionCounts {
  const counts = { pages: 0, choices: 0 };
  const seen = new Set<string>();
  const queue = ['@root'];
  for (const parentId of queue) {
    for (const { id } of content.children[parentId] ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(id);
      const object = content.objects[id];
      const type = object?.type;
      if (type === ObjectType.choice) counts.choices++;
      if (object?.type === ObjectType.page && object.pageType !== 'backpack') {
        counts.pages++;
      }
    }
  }
  return counts;
}

export function compressData(data: Project): Promise<Blob> {
  const stream = new Blob([JSON.stringify(data)])
    .stream()
    .pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

/** Compressed data is read back; anything else is returned as it is. */
export async function readVersionData(data: unknown): Promise<unknown> {
  if (!(data instanceof Blob)) return data;
  const stream = data.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
