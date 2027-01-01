export type MenuBarItemData = {
  label: string;
  icon?: string;
  command?: () => void;
  menu?: MenuBarItemData[];
  /** The current section, or a menu holding it. */
  active?: boolean;
  class?: string;
};
