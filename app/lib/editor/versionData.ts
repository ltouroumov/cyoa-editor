/** The stored form of a version's data. Also used by the maintenance worker. */
import type { Project } from '~/lib/types/v2';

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
