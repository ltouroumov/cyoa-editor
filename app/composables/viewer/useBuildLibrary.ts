import * as R from 'ramda';
import { clone, isNotEmpty } from 'ramda';

import { useDexie } from '~/composables/shared/useDexie';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import type {
  SavedBuildData,
  SavedBuildItem,
} from '~/lib/shared/tables/viewer_builds';
import type { Selections } from '~/lib/types/viewer/selection';
import { getProjectInfo, getSelectedItems } from '~/lib/viewer/builds';

type UpdateBuildOptions = Partial<Omit<SavedBuildData, 'id'>> & {
  $choices?: boolean;
  $notes?: boolean;
};

export function useBuildLibrary() {
  const db = useDexie()!;

  const { setSelected } = useViewerProjectStore();
  const $store = useViewerProjectRefs();

  const loadBuilds = async (): Promise<SavedBuildData[]> => {
    return db.viewer_builds.toArray();
  };

  const saveBuild = async (buildName: string): Promise<SavedBuildData> => {
    const today = new Date();
    const entry: Omit<SavedBuildData, 'id'> = {
      name: buildName,
      createdAt: today,
      updatedAt: today,
      project: getProjectInfo($store.store.value),
      groups: getSelectedItems(
        $store.selected.value,
        $store.backpack.value,
        $store.getObject.value,
        $store.getObjectRow.value,
        $store.getRow.value,
      ),
      notes: clone($store.buildNotes.value),
    };
    const entryId = await db.viewer_builds.add(entry);
    return R.assoc('id', entryId, entry);
  };

  const updateBuild = async (
    build: SavedBuildData,
    { $notes, $choices, ...rest }: UpdateBuildOptions = {},
  ): Promise<SavedBuildData> => {
    // Do not accidentally write an empty build
    if ($choices && R.isEmpty($store.selected.value)) {
      return build;
    }

    const entry: SavedBuildData = clone(build);
    entry.updatedAt = new Date();

    if (isNotEmpty(rest)) {
      // Copy the updated properties into the object
      Object.assign(entry, rest);
    }
    if ($notes) {
      entry.notes = clone($store.buildNotes.value);
    }
    if ($choices) {
      entry.project = getProjectInfo($store.store.value);
      entry.groups = getSelectedItems(
        $store.selected.value,
        $store.backpack.value,
        $store.getObject.value,
        $store.getObjectRow.value,
        $store.getRow.value,
      );
    }
    await db.viewer_builds.put(entry);

    return entry;
  };

  const deleteBuild = async (build: SavedBuildData) => {
    await db.viewer_builds.delete(build.id);
  };

  const loadBuild = (build: SavedBuildData) => {
    if (build.selected) {
      setSelected(build.selected, true, true);
    } else {
      const selections: Selections = R.reduceRight(
        (sel: SavedBuildItem, acc: Selections) =>
          R.assoc(sel.objId, sel.count, acc),
        {},
        R.chain(R.prop('items'), build.groups),
      );
      setSelected(selections, true, true);
    }

    $store.buildNotes.value = build.notes ?? {};
    $store.buildData.value = build;
    $store.buildModified.value = false;
  };

  const exportBuilds = async () => {
    const allBuilds = await db.viewer_builds.toArray();
    const envelope = {
      version: 1,
      exportedAt: new Date().toISOString(),
      builds: allBuilds,
    };
    const json = JSON.stringify(envelope);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const date = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.style.display = 'none';
    link.download = `cyoa-builds-backup-${date}.json`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const importBuilds = async (
    importedBuilds: SavedBuildData[],
  ): Promise<{ imported: number; skipped: number }> => {
    let imported = 0;
    let skipped = 0;

    for (const build of importedBuilds) {
      // Deserialize date strings back to Date objects
      build.createdAt = new Date(build.createdAt);
      build.updatedAt = new Date(build.updatedAt);

      const existing = await db.viewer_builds.get(build.id);
      if (existing) {
        const existingUpdated = new Date(existing.updatedAt).getTime();
        const importedUpdated = build.updatedAt.getTime();
        if (importedUpdated > existingUpdated) {
          await db.viewer_builds.put(build);
          imported++;
        } else {
          skipped++;
        }
      } else {
        await db.viewer_builds.put(build);
        imported++;
      }
    }

    return { imported, skipped };
  };

  return {
    loadBuilds,
    loadBuild,
    saveBuild,
    updateBuild,
    deleteBuild,
    exportBuilds,
    importBuilds,
  };
}
