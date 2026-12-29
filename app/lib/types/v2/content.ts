import type { Switch } from '~/lib/types/v2/switch';

/** Choices and rows join a group through their `groups` component. */
export interface ProjectGroup {
  id: string;
  name: string;
}

/** A player-wide on/off value. */
export interface ProjectVariable {
  id: string;
  name: string;
  default: boolean;
}

/** Text written as `{{id}}` is replaced by the word's current value. */
export interface ProjectWord {
  id: string;
  name: string;
  value: Switch<string>;
}
