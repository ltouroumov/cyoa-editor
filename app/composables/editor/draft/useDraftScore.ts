import type { MaybeRefOrGetter } from 'vue';

import { useDraft } from '~/composables/editor/draft/useDraft';
import { useProjectStore } from '~/composables/project/useProjectStore';
import type { ProjectScore } from '~/lib/types/v2/score';

export function useDraftScore(
  source: MaybeRefOrGetter<string>,
): Ref<ProjectScore> {
  const $project = useProjectStore();

  return useDraft<ProjectScore>(
    () => $project.scores.get(toValue(source)),
    (value) => {
      $project.scores.set(toValue(source), value);
    },
  );
}
