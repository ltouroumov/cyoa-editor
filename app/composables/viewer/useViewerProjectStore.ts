import { defineStore, storeToRefs } from 'pinia';
import * as R from 'ramda';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';

import type {
  EditorProject,
  EditorProjectVersion,
} from '~/lib/shared/tables/editor_projects';
import type { SavedBuildData } from '~/lib/shared/tables/viewer_builds';
import type {
  LoadingProjectStore,
  ObjAddon,
  PointType,
  ProjectFile,
  ProjectNote,
  ProjectObj,
  ProjectRow,
  ProjectStore,
} from '~/lib/types/v1';
import type {
  IndexMapT,
  ProjectLookup,
  Selections,
} from '~/lib/types/viewer/selection';
import { parseProjectFile } from '~/lib/viewer/projectFile';
import {
  buildIndexMap,
  findAddon,
  indexObjects,
  indexPointTypes,
  indexRows,
  mapObjectRows,
} from '~/lib/viewer/projectIndex';
import {
  applySelection,
  decrementAmount,
  incrementAmount,
} from '~/lib/viewer/selection/select';

export type LoadProjectData =
  | {
      fileContents: string;
      fileName: string;
      projectId?: string;
      local?: boolean;
      origin?: 'local' | 'remote';
    }
  | {
      project: EditorProject;
      version: EditorProjectVersion;
    };

type SetProgressF = (progress: string) => Promise<void>;
type ProjectProvider = (
  setProgress: SetProgressF,
) => Promise<LoadProjectData | undefined>;

export const useViewerProjectStore = defineStore('project', () => {
  const store = shallowRef<ProjectStore>({
    status: 'empty',
  });

  const project = computed<ProjectFile | null>(() => {
    if (store.value.status === 'loaded') return store.value.file;
    else return null;
  });
  const isLocal = computed<boolean>(() => {
    if (store.value.status === 'loaded') return store.value.local;
    else return false;
  });
  const isOriginLocal = computed<boolean>(() => {
    if (store.value.status === 'loaded') return store.value.origin === 'local';
    else return false;
  });

  const selected = ref<Selections>({});
  const selectedIds = computed(() => R.keys(selected.value));

  const buildData = ref<SavedBuildData | null>(null);
  const buildNotes = ref<Record<string, ProjectNote>>({});
  const buildModified = ref<boolean>(false);

  const backpack: ComputedRef<ProjectRow[]> = computed(
    () => project.value?.data.backpack ?? [],
  );

  const pointTypes: ComputedRef<PointType[]> = computed(
    () => project.value?.data.pointTypes ?? [],
  );

  const projectRows: ComputedRef<ProjectRow[]> = computed(
    () => project.value?.data.rows ?? [],
  );

  const rowsById = computed(() => indexRows(projectRows.value));
  const objectsById = computed(() => indexObjects(projectRows.value));
  const objectRows = computed(() => mapObjectRows(projectRows.value));
  const pointTypesById = computed(() => indexPointTypes(pointTypes.value));

  const getRow = computed(() => {
    const rows = rowsById.value;
    return (id: string): ProjectRow => rows[id];
  });
  const getObject = computed(() => {
    const objects = objectsById.value;
    return (id: string): ProjectObj => objects[id];
  });
  const getObjectRow = computed(() => {
    const mapping = objectRows.value;
    return (id: string): string => mapping[id];
  });
  const getPointType = computed(() => {
    const types = pointTypesById.value;
    return (id: string): PointType => types[id];
  });

  const getObjectAddon = (
    objId: string,
    addonId: string | number,
  ): { index: number; data: ObjAddon } | undefined => {
    const obj = getObject.value(objId);
    return obj ? findAddon(obj, addonId) : undefined;
  };

  const indexMap: ComputedRef<IndexMapT> = computed(() =>
    buildIndexMap(projectRows.value),
  );

  const lookup = computed<ProjectLookup>(() => ({
    rows: projectRows.value,
    groups: project.value?.data.groups ?? [],
    pointTypes: pointTypes.value,
    getObject: getObject.value,
    getRow: getRow.value,
    getObjectRow: getObjectRow.value,
    getPointType: getPointType.value,
  }));

  const isLoaded = computed(() => !!project.value);

  const loadProject = async (provider: ProjectProvider) => {
    store.value = { status: 'loading' };
    selected.value = {};

    const setProgress = (progress: string): Promise<void> =>
      nextTick(() => {
        (store.value as LoadingProjectStore).progress = progress;
        triggerRef(store);
      });

    try {
      const result = await provider(setProgress);
      if (!result) {
        store.value = { status: 'empty' };
        return;
      }

      if ('fileContents' in result) {
        const { fileContents, fileName } = result;

        const projectFile = await parseProjectFile(
          fileContents,
          fileName,
          result.projectId,
        );

        store.value = {
          status: 'loaded',
          file: projectFile,
          local: result.local ?? false,
          origin: result.origin,
        };
        triggerRef(store);
      } else {
        // $toast.error('Failed to load the project :(');
        store.value = { status: 'empty' };
      }
    } catch (e) {
      // $toast.error('Failed to load the project :(');
      console.log(e);
      store.value = { status: 'empty' };
    }
  };
  const unloadProject = () => {
    store.value = { status: 'empty' };
    selected.value = {};
  };

  const setSelected = (
    selectObj: string | Selections,
    isSelected: boolean,
    clearChoices: boolean = false,
  ): void => {
    const newSelected = applySelection(
      lookup.value,
      selected.value,
      selectObj,
      isSelected,
      clearChoices,
    );
    if (newSelected === null) return;

    selected.value = newSelected;
    buildModified.value = true;
  };

  const incSelected = (id: string, incValue: number = 1) => {
    if (!R.has(id, selected.value)) {
      setSelected(id, true);
    } else {
      const obj = getObject.value(id);
      selected.value[id] = incrementAmount(obj, selected.value[id], incValue);
    }
  };

  const decSelected = (id: string, decValue: number = 1) => {
    if (R.has(id, selected.value)) {
      const obj = getObject.value(id);
      const nextValue = decrementAmount(obj, selected.value[id], decValue);
      if (nextValue <= 0) {
        setSelected(id, false);
      } else {
        selected.value[id] = nextValue;
      }
    }
  };

  return {
    store,
    project,
    isLocal,
    isOriginLocal,
    projectRows,
    backpack,
    pointTypes,
    selected,
    selectedIds,
    buildData,
    buildNotes,
    buildModified,
    isLoaded,
    loadProject,
    unloadProject,
    getRow,
    getObject,
    getObjectAddon,
    getObjectRow,
    getPointType,
    indexMap,
    lookup,
    setSelected,
    incSelected,
    decSelected,
  };
});

export const useViewerProjectRefs = () => storeToRefs(useViewerProjectStore());
