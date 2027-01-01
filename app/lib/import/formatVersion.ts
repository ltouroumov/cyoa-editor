import { FORMAT_VERSION } from '~/lib/editor/defaults';
import { ImportError } from '~/lib/import/ImportError';

/** Throws `ImportError` for data from a newer editor. */
export function assertSupportedVersion(data: unknown): void {
  const version = (data as { formatVersion?: number } | null)?.formatVersion;
  if (version !== undefined && version > FORMAT_VERSION) {
    throw new ImportError(
      'This project was made with a newer version of the editor.',
    );
  }
}
