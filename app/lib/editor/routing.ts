export type HashState = {
  projectId?: number;
  root?: string;
  screen?: string;
};

export function parseHash(value: string): HashState {
  if (!value) return {};

  const hash = value.slice(1); // Remove '#'
  const params = new URLSearchParams(hash);

  const state: HashState = {};

  const projectId = params.get('projectId');
  if (projectId) state.projectId = parseInt(projectId, 10);

  const root = params.get('root');
  if (root) state.root = root;

  const screen = params.get('screen');
  if (screen) state.screen = screen;

  return state;
}

export function buildHash(state: HashState): string {
  const params = new URLSearchParams();

  if (state.projectId !== undefined) {
    params.set('projectId', state.projectId.toString());
  }
  if (state.root) {
    params.set('root', state.root);
  }
  if (state.screen) {
    params.set('screen', state.screen);
  }

  return params.size > 0 ? `#${params.toString()}` : '';
}

export function serializeScreen(screen: any): string {
  switch (screen.type) {
    case 'edit-page':
      return `object:${screen.pageId}`;
    case 'edit-row':
      return `object:${screen.rowId}`;
    case 'edit-choice':
      return `object:${screen.choiceId}`;
    case 'edit-addon':
      return `object:${screen.addonId}`;
    case 'edit-button':
      return `object:${screen.buttonId}`;
    case 'edit-style':
      return `style:${screen.styleId}`;
    case 'edit-image':
      return `image:${screen.imageId}`;
    case 'edit-score':
      return `score:${screen.scoreId}`;
    default:
      return '';
  }
}

export function deserializeScreen(
  screenStr: string,
): { type: string; objectId: string } | null {
  if (!screenStr) return null;

  const [type, objectId] = screenStr.split(':');
  if (!objectId) return null;

  return { type, objectId };
}
