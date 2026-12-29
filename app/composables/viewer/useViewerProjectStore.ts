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
  BuildState,
  ButtonState,
  IndexMapT,
  Pictures,
  ProjectLookup,
  Selections,
} from '~/lib/types/viewer/selection';
import * as buttonPress from '~/lib/viewer/buttons/press';
import {
  buttonKind,
  emptyButtonState,
  variableIds,
} from '~/lib/viewer/buttons/rules';
import {
  meetsRequirements,
  selectForPicture,
} from '~/lib/viewer/pictures/select';
import { isPictureValue, readPictures } from '~/lib/viewer/pictures/values';
import { parseProjectFile } from '~/lib/viewer/projectFile';
import {
  buildIndexMap,
  findAddon,
  indexObjects,
  indexPointTypes,
  indexRows,
  mapObjectRows,
} from '~/lib/viewer/projectIndex';
import { requirementName } from '~/lib/viewer/requirementNames';
import {
  applyButtonState,
  applySelection,
  nextAmount,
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

  const variables = ref<string[]>([]);
  const amounts = ref<Record<string, number>>({});
  // Held beside the selection: deselecting a choice keeps its picture.
  const pictures = ref<Pictures>({});
  const buttons = computed<ButtonState>(() => ({
    variables: variables.value,
    amounts: amounts.value,
  }));
  // What requirements are checked against.
  const activeIds = computed<string[]>(() => [
    ...selectedIds.value,
    ...variables.value,
  ]);
  const hasChoices = computed(
    () =>
      !R.isEmpty(selected.value) ||
      variables.value.length > 0 ||
      !R.isEmpty(amounts.value) ||
      !R.isEmpty(pictures.value),
  );

  const buildData = ref<SavedBuildData | null>(null);
  const buildNotes = ref<Record<string, ProjectNote>>({});
  const buildModified = ref<boolean>(false);

  // A loaded build belongs to its project: saving must not reach it afterwards.
  const forgetLoadedBuild = (): void => {
    buildData.value = null;
    buildModified.value = false;
  };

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

  const knownVariables = computed<string[]>(() =>
    project.value ? variableIds(project.value.data) : [],
  );
  const nameRequirement = (id: string): string | null =>
    requirementName(
      id,
      getObject.value,
      projectRows.value,
      knownVariables.value,
    );

  const buildState = (): BuildState => ({
    selected: selected.value,
    ...buttons.value,
  });
  const setBuildState = (next: BuildState): void => {
    selected.value = next.selected;
    variables.value = next.variables;
    amounts.value = next.amounts;
  };
  const resetBuildState = (): void => {
    setBuildState({ selected: {}, ...emptyButtonState() });
    pictures.value = {};
  };

  const takesPicture = (id: string): boolean =>
    !!lookup.value.getObject(id)?.isImageUpload;

  const setPicture = (objId: string, picture: string): boolean => {
    if (
      !takesPicture(objId) ||
      !isPictureValue(picture) ||
      !meetsRequirements(lookup.value, buildState(), objId)
    )
      return false;

    pictures.value = { ...pictures.value, [objId]: picture };
    const next = selectForPicture(lookup.value, buildState(), objId);
    if (next) setBuildState(next);
    buildModified.value = true;
    return true;
  };

  const removePicture = (objId: string): void => {
    pictures.value = R.omit([objId], pictures.value);
    buildModified.value = true;
  };

  const loadProject = async (provider: ProjectProvider) => {
    store.value = { status: 'loading' };
    resetBuildState();
    forgetLoadedBuild();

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
    resetBuildState();
    forgetLoadedBuild();
  };

  const setSelected = (
    selectObj: string | Selections,
    isSelected: boolean,
    clearChoices: boolean = false,
  ): void => {
    const next = applySelection(
      lookup.value,
      buildState(),
      selectObj,
      isSelected,
      clearChoices,
    );
    if (next === null) return;

    setBuildState(next);
    buildModified.value = true;
  };

  const setButtons = (next: ButtonState): void => {
    setBuildState(applyButtonState(lookup.value, selected.value, next));
    buildModified.value = true;
  };

  const isButtonDisabled = (rowId: string): boolean =>
    buttonPress.isButtonDisabled(
      lookup.value,
      lookup.value.getRow(rowId),
      buildState(),
    );

  const pressButton = (rowId: string): void => {
    const state = buildState();
    const next = buttonPress.pressButton(
      lookup.value,
      lookup.value.getRow(rowId),
      state,
    );
    if (next === state) return;

    setBuildState(next);
    buildModified.value = true;
  };

  /** Replaces the whole build, as when loading a saved one or a code. */
  const loadSelection = (
    selections: Selections,
    state: ButtonState & { pictures?: Pictures } = emptyButtonState(),
  ): void => {
    const known = new Set(knownVariables.value);
    const loaded: ButtonState = {
      variables: state.variables.filter((id) => known.has(id)),
      amounts: R.pickBy((_, rowId) => {
        const row = lookup.value.getRow(rowId);
        return !!row?.isButtonRow && buttonKind(row) === 'points';
      }, state.amounts),
    };

    const next = applySelection(
      lookup.value,
      { selected: {}, ...loaded },
      selections,
      true,
    );
    if (next === null) return;

    setBuildState(next);
    pictures.value = R.pickBy(
      (_, objId: string) => takesPicture(objId),
      readPictures(state.pictures),
    );
    buildModified.value = true;
  };

  const clearChoices = (): void => {
    resetBuildState();
    buildModified.value = true;
  };

  const incSelected = (id: string, incValue: number = 1) => {
    if (!R.has(id, selected.value)) {
      setSelected(id, true);
    } else {
      const obj = getObject.value(id);
      selected.value[id] = nextAmount(
        lookup.value,
        buildState(),
        obj,
        incValue,
      );
      buildModified.value = true;
    }
  };

  const decSelected = (id: string, decValue: number = 1) => {
    if (R.has(id, selected.value)) {
      const obj = getObject.value(id);
      const nextValue = nextAmount(lookup.value, buildState(), obj, -decValue);
      if (nextValue <= 0) {
        setSelected(id, false);
      } else {
        selected.value[id] = nextValue;
        buildModified.value = true;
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
    variables,
    amounts,
    pictures,
    buttons,
    activeIds,
    hasChoices,
    knownVariables,
    nameRequirement,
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
    setButtons,
    loadSelection,
    clearChoices,
    setPicture,
    removePicture,
    pressButton,
    isButtonDisabled,
    incSelected,
    decSelected,
  };
});

export const useViewerProjectRefs = () => storeToRefs(useViewerProjectStore());
