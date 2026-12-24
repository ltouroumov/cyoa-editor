import type { ObjAddon, Project, ProjectObj, ProjectRow } from '~/lib/types/v1';

export type SearchEvent =
  | { type: 'init'; project: Project }
  | { type: 'search'; query: string; replyTo?: string };

export type WorkerSearchResult =
  | { type: 'object'; rowId: string; objId: string }
  | {
      type: 'addon';
      rowId: string;
      objId: string;
      addonId: string | number;
    };

export type SearchResult =
  | { type: 'object'; key: string; row: ProjectRow; obj: ProjectObj }
  | {
      type: 'addon';
      key: string;
      row: ProjectRow;
      obj: ProjectObj;
      addon: ObjAddon;
      index: number;
    };
