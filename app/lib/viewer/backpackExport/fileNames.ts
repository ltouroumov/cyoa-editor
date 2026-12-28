import { format } from 'date-fns';

export const exportFileName = (
  ext: 'png' | 'zip' | 'html',
  date: Date,
): string => `backpack-${format(date, 'yyyy-MM-dd')}.${ext}`;

/** `index` counts from 0. */
export const partFileName = (index: number, total: number): string => {
  const width = Math.max(2, String(total).length);
  return `backpack-${String(index + 1).padStart(width, '0')}.png`;
};
