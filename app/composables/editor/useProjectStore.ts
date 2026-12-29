import { defineStore } from 'pinia';
import { clone, isNil, reverse, unfold } from 'ramda';

import {
  DefaultProject,
  DefaultProjectConfig,
  DefaultProjectMedia,
  DefaultProjectStyles,
} from '~/lib/editor/defaults';
import type {
  Project,
  ProjectConfig,
  ProjectMedia,
  ProjectStyles,
} from '~/lib/types/v2';
import type { ClipboardItem } from '~/lib/types/v2/clipboard';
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

    config.value = project.config;
    styles.value = project.styles;
    media.value = project.media;
    clipboard.value = project.clipboard;
  }

  function exportData(): Project {
    return {
      content: {
        objects: copyToObject(objects.value),
        children: copyToObject(children.value),
        scores: copyToObject(scores.value),
      },
      config: clone(config.value),
      styles: clone(styles.value),
      media: clone(media.value),
      clipboard: clone(clipboard.value),
    };
  }

  function clearData() {
    importData(DefaultProject);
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
    return getObject(id)?.name ?? scores.value.get(id)?.title ?? '???';
  }

  function getChildren(id: string): ChildObject[] {
    return children.value.get(id) ?? [];
  }
  function getParent(id: string): string | undefined {
    return parents.value.get(id);
  }
  function getParents(objectId: string): string[] {
    return reverse(
      unfold((childId: string) => {
        if (childId === '@root') return false;
        else {
          const parentId = parents.value.get(childId)!;
          return [childId, parentId];
        }
      }, objectId),
    );
  }

  return {
    // Reactive Data
    objects,
    children,
    parents,
    scores,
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
