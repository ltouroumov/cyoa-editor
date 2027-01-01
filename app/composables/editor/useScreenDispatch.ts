import type { MenuItem } from 'primevue/menuitem';
import { isEmpty, last } from 'ramda';

import BlankScreen from '~/components/editor/screens/BlankScreen.vue';
import StubScreen from '~/components/editor/screens/StubScreen.vue';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { SECTIONS } from '~/lib/editor/sections';
import { mapWithIndex } from '~/lib/shared/mapWithIndex';
import { ObjectType } from '~/lib/types/v2/objects/base';

type ScreenComponent = { component: any; props?: any };

const ContentScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/ContentScreen.vue'),
);
const PageScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/PageScreen.vue'),
);
const RowScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/RowScreen.vue'),
);
const ChoiceScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/ChoiceScreen.vue'),
);
const AddonScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/AddonScreen.vue'),
);
const MediaScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/media/MediaScreen.vue'),
);
const EditImageScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/media/EditImageScreen.vue'),
);
const StylesScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/styles/StylesScreen.vue'),
);
const StyleEditScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/styles/EditStyleScreen.vue'),
);
const ScoresScreen = defineAsyncComponent(
  () => import('~/components/editor/screens/content/scores/ScoresScreen.vue'),
);
const EditScoreScreen = defineAsyncComponent(
  () =>
    import('~/components/editor/screens/content/scores/EditScoreScreen.vue'),
);

export function useScreenDispatch() {
  const editorStore = useEditorStore();
  const projectStore = useProjectStore();

  /** For an object with no screen of its own yet. */
  function objectStub(
    object: { id: string; name: string },
    description: string,
  ): ScreenComponent {
    return {
      component: StubScreen,
      // The ID keeps two objects of one name apart.
      props: {
        title: object.name || object.id,
        description,
        'data-id': object.id,
      },
    };
  }

  function dispatchContentScreen(top: any): ScreenComponent {
    switch (top.type) {
      case 'edit-page':
        return { component: PageScreen, props: { pageId: top.pageId } };
      case 'edit-row':
        return { component: RowScreen, props: { rowId: top.rowId } };
      case 'edit-choice':
        return { component: ChoiceScreen, props: { choiceId: top.choiceId } };
      case 'edit-addon':
        return { component: AddonScreen, props: { addonId: top.addonId } };
      case 'edit-button':
        return objectStub(
          projectStore.get(top.buttonId, ObjectType.button)!,
          "The button's header, action and conditions.",
        );
      default:
        return { component: BlankScreen, props: {} };
    }
  }

  function dispatchStyleScreen(top: any): ScreenComponent {
    switch (top.type) {
      case 'edit-style':
        return { component: StyleEditScreen, props: { styleId: top.styleId } };
      default:
        return { component: BlankScreen, props: {} };
    }
  }

  function dispatchMediaScreen(top: any): ScreenComponent {
    switch (top.type) {
      case 'edit-image':
        return { component: EditImageScreen, props: { imageId: top.imageId } };
      default:
        return { component: BlankScreen, props: {} };
    }
  }

  const screen = computed((): ScreenComponent => {
    const { label, stub } = SECTIONS[editorStore.root];
    if (stub) {
      return {
        component: StubScreen,
        props: { title: label, description: stub },
      };
    }

    switch (editorStore.root) {
      case 'content':
        if (isEmpty(editorStore.stack)) {
          return { component: ContentScreen };
        } else {
          const top = last(editorStore.stack);
          return dispatchContentScreen(top);
        }
      case 'scores':
        return { component: ScoresScreen };
      case 'media':
        if (isEmpty(editorStore.stack)) {
          return { component: MediaScreen };
        } else {
          const top = last(editorStore.stack);
          return dispatchMediaScreen(top);
        }
      case 'styles':
        if (isEmpty(editorStore.stack)) {
          return { component: StylesScreen };
        } else {
          const top = last(editorStore.stack);
          return dispatchStyleScreen(top);
        }
      default:
        return { component: BlankScreen, props: {} };
    }
  });

  const bcHome = computed((): MenuItem => {
    const { label, icon } = SECTIONS[editorStore.root];
    return {
      root: true,
      label,
      icon,
      command: () => editorStore.clearStack(),
    };
  });

  const bcStack = computed<MenuItem[]>(() => {
    return mapWithIndex((item: any, index: number) => {
      switch (item.type) {
        case 'edit-page': {
          const page = projectStore.get(item.pageId, ObjectType.page)!;
          return {
            label: page.name,
            icon: 'iconify solar--document-text-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-row': {
          const row = projectStore.get(item.rowId, ObjectType.row)!;
          return {
            label: row.name,
            icon: 'iconify solar--list-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-choice': {
          const choice = projectStore.get(item.choiceId, ObjectType.choice)!;
          return {
            label: choice.name,
            icon: 'iconify solar--box-minimalistic-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-addon': {
          const addon = projectStore.get(item.addonId, ObjectType.addon)!;
          return {
            label: addon.name || addon.id,
            icon: 'iconify solar--add-square-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-button': {
          const button = projectStore.get(item.buttonId, ObjectType.button)!;
          return {
            label: button.name || button.id,
            icon: 'iconify solar--cursor-square-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-style': {
          const style = projectStore.styles.rules[item.styleId];
          return {
            label: style.name || style.id,
            icon: 'iconify solar--pallete-2-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-score': {
          const score = projectStore.scores.get(item.scoreId);
          return {
            label: score?.title || score?.id,
            icon: 'iconify solar--card-2-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        case 'edit-image': {
          const image = projectStore.media.images[item.imageId];
          return {
            label: image?.metadata?.title || image?.id,
            icon: 'iconify solar--gallery-line-duotone',
            command: () => editorStore.popStack(index),
          };
        }
        default:
          return {
            label: '???',
          };
      }
    }, editorStore.stack ?? []);
  });

  return { screen, bcHome, bcStack };
}
