import { defineStore } from 'pinia';
import { clone, isNil } from 'ramda';

import {
  DefaultProject,
  DefaultProjectConfig,
  DefaultProjectMedia,
  DefaultProjectStyles,
  FORMAT_VERSION,
} from '~/lib/editor/defaults';
import { copyData } from '~/lib/shared/copy';
import type {
  Project,
  ProjectConfig,
  ProjectMedia,
  ProjectStyles,
} from '~/lib/types/v2';
import type { ClipboardItem } from '~/lib/types/v2/clipboard';
import type {
  ProjectGroup,
  ProjectVariable,
  ProjectWord,
} from '~/lib/types/v2/content';
import type { AnyObject, ChildObject, ObjectMap } from '~/lib/types/v2/objects';
import type { ObjectType } from '~/lib/types/v2/objects/base';
import type { ProjectScore } from '~/lib/types/v2/score';

function copyToMap<V>(data: Record<string, V>): Map<string, V> {
  return new Map(Object.entries(data));
}

function copyToObject<V>(data: Map<string, V>): Record<string, V> {
  return Object.fromEntries(data.entries());
}

export const useProjectStore = defineStore('project-v2', () => {
  const objects = ref<Map<string, AnyObject>>(new Map());
  const children = ref<Map<string, ChildObject[]>>(new Map());
  const scores = ref<Map<string, ProjectScore>>(new Map());

  const groups = ref<Map<string, ProjectGroup>>(new Map());
  const variables = ref<Map<string, ProjectVariable>>(new Map());
  const words = ref<Map<string, ProjectWord>>(new Map());

  const config = ref<ProjectConfig>(DefaultProjectConfig);
  const styles = ref<ProjectStyles>(DefaultProjectStyles);
  const media = ref<ProjectMedia>(DefaultProjectMedia);

  const clipboard = ref<ClipboardItem[]>([]);

  const changeVersion = ref(0);
  function markDirty() {
    changeVersion.value++;
  }

  const parents = computed((): Map<string, string> => {
    const _parents = new Map();
    for (const [parentId, childObjects] of children.value.entries()) {
      for (const child of childObjects) {
        _parents.set(child.id, parentId);
      }
    }

    return _parents;
  });

  function importData(project: Project) {
    // Content Section
    objects.value = copyToMap(project.content.objects);
    children.value = copyToMap(project.content.children);
    scores.value = copyToMap(project.content.scores);
    groups.value = copyToMap(project.content.groups);
    variables.value = copyToMap(project.content.variables);
    words.value = copyToMap(project.content.words);

    config.value = project.config;
    styles.value = project.styles;
    media.value = project.media;
    clipboard.value = project.clipboard;
  }

  function exportData(): Project {
    return {
      formatVersion: FORMAT_VERSION,
      content: {
        objects: copyToObject(objects.value),
        children: copyToObject(children.value),
        scores: copyToObject(scores.value),
        groups: copyToObject(groups.value),
        variables: copyToObject(variables.value),
        words: copyToObject(words.value),
      },
      config: copyData(config.value),
      styles: copyData(styles.value),
      media: copyData(media.value),
      clipboard: copyData(clipboard.value),
    };
  }

  function clearData() {
    // The defaults hold arrays that editing mutates.
    importData(clone(DefaultProject));
  }

  function get<T extends ObjectType>(
    id: string,
    type: T,
  ): ObjectMap[T] | undefined {
    const object: AnyObject | undefined = getObject(id);
    if (isNil(object)) {
      return undefined;
    } else if (object.type === type) {
      return object as ObjectMap[T];
    } else {
      return undefined;
    }
  }
  function getObject(id: string): AnyObject | undefined {
    return objects.value.get(id);
  }

  /** The display name of whatever a condition refers to. */
  function getName(id: string): string {
    return (
      getObject(id)?.name ??
      scores.value.get(id)?.title ??
      variables.value.get(id)?.name ??
      groups.value.get(id)?.name ??
      '???'
    );
  }

  function getChildren(id: string): ChildObject[] {
    return children.value.get(id) ?? [];
  }
  function getParent(id: string): string | undefined {
    return parents.value.get(id);
  }
  /**
   * The objects from the page down to this one. None if one of them is gone:
   * deleting an object keeps what was inside it.
   */
  function getParents(objectId: string): string[] {
    const chain: string[] = [];
    for (let id: string | undefined = objectId; id !== '@root';) {
      // A file may hold a cycle, which never reaches `@root`.
      if (id === undefined || chain.includes(id)) return [];
      if (!objects.value.has(id)) return [];
      chain.push(id);
      id = parents.value.get(id);
    }
    return chain.reverse();
  }

  return {
    // Reactive Data
    objects,
    children,
    parents,
    scores,
    groups,
    variables,
    words,
    config,
    styles,
    media,
    clipboard,
    changeVersion,
    // Getters
    get,
    getObject,
    getName,
    getChildren,
    getParent,
    getParents,
    // Utility Functions
    importData,
    exportData,
    clearData,
    markDirty,
  };
});

export const useProjectStoreRefs = () => {
  return storeToRefs(useProjectStore());
};
