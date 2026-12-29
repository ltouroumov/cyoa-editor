export interface RowLayoutProps {
  itemAlign: 'left' | 'center' | 'right' | 'space-around' | 'space-between';
  itemWidth: number;
  /** One template and width for all choices. */
  uniformItems?: boolean;
  hideItemText?: boolean;
}

export interface LayoutChildProps {
  width?: number;
}
