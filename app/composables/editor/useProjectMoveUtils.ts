import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import {
  moveRelative as moveBy,
  moveAbsolute as moveTo,
  setChildWidth,
} from '~/lib/editor/tree';
import type { ChildObject } from '~/lib/types/v2/objects';

export function useProjectMoveUtils() {
  const editorStore = useEditorStore();
  const projectStore = useProjectStore();

  function reorder(
    objectId: string,
    order: (siblings: ChildObject[]) => ChildObject[] | null,
  ) {
    if (editorStore.readOnly) return;
    const parentId: string = projectStore.getParent(objectId)!;
    const siblings = order(projectStore.children.get(parentId)!);
    if (siblings) {
      projectStore.children.set(parentId, siblings);
      projectStore.markDirty();
    }
  }

  const moveRelative = (objectId: string, offset: number) =>
    reorder(objectId, (siblings) => moveBy(siblings, objectId, offset));

  const moveAbsolute = (objectId: string, position: number) =>
    reorder(objectId, (siblings) => moveTo(siblings, objectId, position));

  const setWidth = (objectId: string, width: number | undefined) =>
    reorder(objectId, (siblings) => setChildWidth(siblings, objectId, width));

  return {
    moveRelative,
    moveAbsolute,
    setWidth,
  };
}
