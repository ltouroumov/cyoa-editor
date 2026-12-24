import type { AnyAdvancedStyle } from '~/lib/types/v2/styles/advanced';
import type { CSSStyle } from '~/lib/types/v2/styles/css';
import type { AnySimpleStyle } from '~/lib/types/v2/styles/simple';

export type { BaseStyle } from '~/lib/types/v2/styles/base';
export { StyleType, StyleTarget } from '~/lib/types/v2/styles/base';
export type * from '~/lib/types/v2/styles/simple';
export type * from '~/lib/types/v2/styles/advanced';
export type * from '~/lib/types/v2/styles/css';

export type AnyStyle = AnySimpleStyle | AnyAdvancedStyle | CSSStyle;
