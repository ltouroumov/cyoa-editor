import { reject } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { createObject, insertChild } from '~/lib/editor/tree';
import { createId } from '~/lib/types/v2/id';
import type { ObjectType } from '~/lib/types/v2/objects/base';

export function useProjectWriter() {
  const editorStore = useEditorStore();
  const projectStore = useProjectStore();

  function addObject(type: ObjectType, parentId: string) {
    if (editorStore.readOnly) return;
    const objectId = createId(type);
    projectStore.objects.set(objectId, createObject(type, objectId));
    addChild(parentId, objectId);
    projectStore.markDirty();
  }

  function addChild(parentId: string, childId: string) {
    if (editorStore.readOnly) return;
    insertChild(projectStore.children, parentId, childId);
    projectStore.markDirty();
  }

  function removeObject(objectId: string) {
    if (editorStore.readOnly) return;
    projectStore.objects.delete(objectId);
    removeChild(objectId);
    projectStore.markDirty();
  }

  function removeChild(childId: string) {
    if (editorStore.readOnly) return;
    const parentId = projectStore.getParent(childId);
    if (parentId) {
      const childObjects = projectStore.children.get(parentId);
      projectStore.children.set(
        parentId,
        reject((child) => child.id === childId, childObjects ?? []),
      );
    }
    projectStore.markDirty();
  }

  return { addObject, addChild, removeObject, removeChild };
}
