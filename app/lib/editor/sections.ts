/** A top-level part of the project, named by `root` in the editor URL. */
export type EditorRoot =
  'content' | 'scores' | 'variables' | 'groups' | 'words' | 'styles' | 'media';

export type Section = {
  label: string;
  icon: string;
  /** Set while the section has no screen of its own: what it will hold. */
  stub?: string;
};

export const SECTIONS: Record<EditorRoot, Section> = {
  content: {
    label: 'Pages',
    icon: 'iconify solar--documents-line-duotone',
  },
  scores: {
    label: 'Scores',
    icon: 'iconify solar--card-2-line-duotone',
  },
  variables: {
    label: 'Variables',
    icon: 'iconify solar--card-line-duotone',
    stub: 'On/off values that conditions can test and buttons can flip.',
  },
  groups: {
    label: 'Groups',
    icon: 'iconify solar--layers-line-duotone',
    stub: 'Named sets of choices and rows, used by conditions, effects and backpack views.',
  },
  words: {
    label: 'Words',
    icon: 'iconify solar--text-field-line-duotone',
    stub: 'Phrases written as {{id}} in text, which can change with conditions.',
  },
  styles: {
    label: 'Styles',
    icon: 'iconify solar--pallete-2-line-duotone',
  },
  media: {
    label: 'Images',
    icon: 'iconify solar--gallery-wide-line-duotone',
  },
};

/** The menu bar. A menu with one section opens it directly. */
export const SECTION_MENUS: {
  label: string;
  icon: string;
  roots: EditorRoot[];
}[] = [
  {
    label: 'Content',
    icon: 'iconify solar--documents-minimalistic-line-duotone',
    roots: ['content'],
  },
  {
    label: 'Logic',
    icon: 'iconify solar--branching-paths-up-line-duotone',
    roots: ['scores', 'variables', 'groups', 'words'],
  },
  {
    label: 'Design',
    icon: 'iconify solar--pallete-2-line-duotone',
    roots: ['styles', 'media'],
  },
];

export function toEditorRoot(value: string | undefined): EditorRoot {
  return value !== undefined && Object.hasOwn(SECTIONS, value)
    ? (value as EditorRoot)
    : 'content';
}
