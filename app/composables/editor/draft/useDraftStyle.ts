import type { MaybeRefOrGetter } from 'vue';

import { useDraft } from '~/composables/editor/draft/useDraft';
import { useProjectStore } from '~/composables/project/useProjectStore';
import type { AnyStyle } from '~/lib/types/v2/styles';

export function useDraftStyle(source: MaybeRefOrGetter<string>): Ref<AnyStyle> {
  const $project = useProjectStore();

  return useDraft<AnyStyle>(
    () => $project.styles.rules[toValue(source)],
    (value) => {
      $project.styles.rules[toValue(source)] = value;
    },
  );
}
