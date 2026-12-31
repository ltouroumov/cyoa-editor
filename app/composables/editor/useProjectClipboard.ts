import { clone, isNil } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { EntityType } from '~/lib/types/v2/base';
import { createId } from '~/lib/types/v2/id';

export function useProjectClipboard() {
  const $editor = useEditorStore();
  const $project = useProjectStore();
  const $toast = useToast();

  const copyObject = (objectId: string, from?: string) => {
    if ($editor.readOnly) return;
    const objectData = $project.objects.get(objectId);
    if (isNil(objectData)) return;

    $project.clipboard.push({
      type: EntityType.Object,
      id: createId(),
      data: clone(objectData),
      from: from,
    });
    $project.markDirty();
    $toast.add({
      severity: 'success',
      summary: 'Copied to clipboard',
      life: 1000,
    });
  };

  const copyScore = (scoreId: string) => {
    if ($editor.readOnly) return;
    const objectData = $project.scores.get(scoreId);
    if (isNil(objectData)) return;

    $project.clipboard.push({
      type: EntityType.Score,
      id: createId(),
      data: clone(objectData),
    });
    $project.markDirty();
    $toast.add({
      severity: 'success',
      summary: 'Copied to clipboard',
      life: 1000,
    });
  };

  const removeFromClipboard = (id: string) => {
    if ($editor.readOnly) return;
    $project.clipboard = $project.clipboard.filter((item) => item.id !== id);
    $project.markDirty();
  };

  return {
    clipboard: $project.clipboard,
    // Functions
    copyObject,
    copyScore,
    removeFromClipboard,
  };
}
