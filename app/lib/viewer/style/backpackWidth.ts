import type { ProjectStyles } from '~/lib/types/v1/styles';

/** The project's backpack width as a CSS length, if it sets a usable one. */
export function backpackWidth(
  styling: Partial<Pick<ProjectStyles, 'backPackWidth'>> | undefined,
): string | undefined {
  const width = Number(styling?.backPackWidth);
  return width > 0 ? `${width}px` : undefined;
}
