import { parseImportCode } from '~/lib/viewer/importCode';

export function useBackpackImport() {
  return { readImportCode: parseImportCode };
}
