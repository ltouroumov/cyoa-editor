import type { MaybeRefOrGetter } from 'vue';

import { useDraft } from '~/composables/editor/draft/useDraft';
import { useProjectStore } from '~/composables/project/useProjectStore';
import type { ObjectMap } from '~/lib/types/v2/objects';
import type { ObjectType } from '~/lib/types/v2/objects/base';

export function useDraftObject<T extends ObjectType>(
  source: MaybeRefOrGetter<string>,
  type: T,
): Ref<ObjectMap[T]> {
  const $project = useProjectStore();

  return useDraft<ObjectMap[T]>(
    () => $project.get(toValue(source), type),
    (value) => {
      $project.objects.set(toValue(source), value);
    },
  );
}
