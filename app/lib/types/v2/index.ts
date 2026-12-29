import type { ClipboardItem } from '~/lib/types/v2/clipboard';
import type {
  ProjectGroup,
  ProjectVariable,
  ProjectWord,
} from '~/lib/types/v2/content';
import type { ProjectImage } from '~/lib/types/v2/media';
import type { AnyObject, ChildObject } from '~/lib/types/v2/objects';
import type { ProjectScore } from '~/lib/types/v2/score';
import type { AnyStyle, StyleTarget } from '~/lib/types/v2/styles';

export interface ProjectContent {
  // Index objects (pages, rows, choices, etc.)
  objects: Record<string, AnyObject>;
  // Links between objects (parent -> child relations)
  children: Record<string, ChildObject[]>;
  // Index scores
  scores: Record<string, ProjectScore>;
  groups: Record<string, ProjectGroup>;
  variables: Record<string, ProjectVariable>;
  words: Record<string, ProjectWord>;
}

export interface ProjectBackpack {
  // The page holding the backpack, never shown as a tab
  page: string;
  width?: number;
}

export interface ProjectPages {
  // Which page the CYOA starts on
  main: string;
  // Which pages are display as tabs
  tabs?: string[];
}

export interface ProjectConfig {
  // Pages config
  pages: ProjectPages;
  // Backpack config
  backpack: ProjectBackpack;
}

export interface ProjectStyles {
  // All the project styles rules are stored here and referenced by ID elsewhere
  rules: Record<string, AnyStyle>;
  // Default project styles, per target
  defaults: Partial<Record<StyleTarget, string>>;
}

export interface ProjectMedia {
  images: Record<string, ProjectImage>;
}

/**
 * CYOA Index
 *
 * Structure:
 * pages -> rows -> choices -> components
 */
export interface Project {
  formatVersion: 2;

  // Index content
  content: ProjectContent;

  // Index configuration
  config: ProjectConfig;

  // Index styling
  styles: ProjectStyles;

  // Index media files
  media: ProjectMedia;

  clipboard: ClipboardItem[];
}
