/** V1 sizes, templates and alignments as V2 layout values. */
import type { HeaderLayout } from '~/lib/types/v2/objects/components/header';
import type { RowLayoutProps } from '~/lib/types/v2/objects/layout';

// Base grid is 60 columns to handle multiples of 2, 3, 4, 5, and 6
const ObjectSizeMap: Record<string, number> = {
  'col-12': 60,
  'col-sm-11': 55,
  'col-sm-10': 50,
  'col-sm-9': 45,
  'col-sm-8': 40,
  'col-sm-7': 35,
  'col-sm-6': 30,
  'col-sm-5': 25,
  'col-md-4': 20,
  'col-md-3': 15,
  'w-20': 12,
  'col-lg-2': 10,
  'w-10': 6,
  'col-xl-1': 5,

  // Deprecated sizes, rounded to nearest supported value
  'w-14': 6,
  'w-12': 6,
  'w-11': 6,
  'w-9': 5,
};

export const classToWidth = (widthClass: string): number | undefined =>
  ObjectSizeMap[widthClass];

// Choices and rows number their templates differently.
export const ChoiceLayouts: Record<string, HeaderLayout> = {
  '1': 'top',
  '2': 'left',
  '3': 'right',
};

export const RowLayouts: Record<string, HeaderLayout> = {
  '1': 'top',
  '2': 'right',
  '3': 'left',
  '4': 'bottom',
};

// `rowJustify` holds Vuetify `justify` values.
const Alignments: Record<string, RowLayoutProps['itemAlign']> = {
  center: 'center',
  end: 'right',
  'space-around': 'space-around',
  'space-between': 'space-between',
};

export const itemAlign = (justify?: string): RowLayoutProps['itemAlign'] =>
  Alignments[justify ?? ''] ?? 'left';
