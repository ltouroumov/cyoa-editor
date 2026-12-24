import type { MaybeRefOrGetter } from 'vue';

import { useDraft } from '~/composables/editor/draft/useDraft';
import { useProjectStore } from '~/composables/project/useProjectStore';
import type { ProjectImage } from '~/lib/types/v2/media';

export function useDraftImage(
  source: MaybeRefOrGetter<string>,
): Ref<ProjectImage> {
  const $project = useProjectStore();

  return useDraft<ProjectImage>(
    () => $project.media.images[toValue(source)],
    (value) => {
      $project.media.images[toValue(source)] = value;
    },
  );
}
