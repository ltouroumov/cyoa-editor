import * as R from 'ramda';
import { clone, isNotEmpty } from 'ramda';

import { useDexie } from '~/composables/shared/useDexie';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import { downloadBlob } from '~/lib/shared/download';
import type { SavedBuildData } from '~/lib/shared/tables/viewer_builds';
import {
  createBuildBackup,
  getProjectInfo,
  getSelectedItems,
  selectionsFromBuild,
  shouldReplaceBuild,
} from '~/lib/viewer/builds';
import { expandObject, expandRow } from '~/lib/viewer/words';

type UpdateBuildOptions = Partial<Omit<SavedBuildData, 'id'>> & {
  $choices?: boolean;
  $notes?: boolean;
};

export function useBuildLibrary() {
  const db = useDexie()!;

  const { loadSelection } = useViewerProjectStore();
  const $store = useViewerProjectRefs();

  const { expand } = useWords();

  // A build stores the titles with the phrases in effect when it is saved.
  const selectedItems = () =>
    getSelectedItems(
      $store.selected.value,
      $store.backpack.value.map((row) => expandRow(row, expand.value)),
      (id) => expandObject($store.getObject.value(id), expand.value),
      $store.getObjectRow.value,
      $store.getRow.value,
    );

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
      groups: selectedItems(),
      // The groups lose the selection order, which phrases depend on.
      selected: clone($store.selected.value),
      variables: clone($store.variables.value),
      amounts: clone($store.amounts.value),
      pictures: clone($store.pictures.value),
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
    if ($choices && !$store.hasChoices.value) {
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
      entry.groups = selectedItems();
      entry.selected = clone($store.selected.value);
      entry.variables = clone($store.variables.value);
      entry.amounts = clone($store.amounts.value);
      entry.pictures = clone($store.pictures.value);
    }
    await db.viewer_builds.put(entry);

    return entry;
  };

  /** Writes the current build back to the saved one that was loaded. */
  const saveLoadedBuild = async (): Promise<'saved' | 'empty' | 'missing'> => {
    const loaded = $store.buildData.value;
    // Read it again: it may have been renamed or deleted since it was loaded.
    const current = loaded && (await db.viewer_builds.get(loaded.id));
    if (!current) {
      $store.buildData.value = null;
      return 'missing';
    }
    if (!$store.hasChoices.value) return 'empty';

    $store.buildData.value = await updateBuild(current, {
      $choices: true,
      $notes: true,
    });
    $store.buildModified.value = false;
    return 'saved';
  };

  const deleteBuild = async (build: SavedBuildData) => {
    await db.viewer_builds.delete(build.id);
  };

  const loadBuild = (build: SavedBuildData) => {
    loadSelection(selectionsFromBuild(build), {
      variables: build.variables ?? [],
      amounts: build.amounts ?? {},
      pictures: build.pictures ?? {},
    });

    $store.buildNotes.value = build.notes ?? {};
    $store.buildData.value = build;
    $store.buildModified.value = false;
  };

  const exportBuilds = async () => {
    const allBuilds = await db.viewer_builds.toArray();
    const json = JSON.stringify(createBuildBackup(allBuilds, new Date()));
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(
      new Blob([json], { type: 'application/json' }),
      `cyoa-builds-backup-${date}.json`,
    );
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
      if (shouldReplaceBuild(existing, build)) {
        await db.viewer_builds.put(build);
        imported++;
      } else {
        skipped++;
      }
    }

    return { imported, skipped };
  };

  return {
    loadBuilds,
    loadBuild,
    saveBuild,
    updateBuild,
    saveLoadedBuild,
    deleteBuild,
    exportBuilds,
    importBuilds,
  };
}
