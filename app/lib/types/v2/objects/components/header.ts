/** The side of the text the image is on. */
export type HeaderLayout = 'top' | 'left' | 'right' | 'bottom';

export interface BaseHeader {
  title: string;
}

export interface RowHeader extends BaseHeader {
  isExtended?: boolean;
  layout?: HeaderLayout;
  image?: string;
  text?: string;
}

export interface ChoiceHeader extends BaseHeader {
  layout?: HeaderLayout;
  image?: string;
  text?: string;
}

export interface AddonHeader extends BaseHeader {
  layout?: HeaderLayout;
  image?: string;
  text?: string;
}
