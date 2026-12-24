import type { ObjAddon } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';

export const isAddonEnabled = (
  addon: ObjAddon,
  selectedIds: string[],
  points: Record<string, number>,
): boolean => buildConditions(addon)(selectedIds, points);
