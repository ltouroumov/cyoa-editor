/** One style setting, or a group of them, turned into a CSS value. */
export type Settings = object;

const read = (s: Settings, key: string): unknown =>
  (s as Record<string, unknown>)[key];

export const isOn = (s: Settings, key: string): boolean =>
  Boolean(read(s, key));

export const num = (s: Settings, key: string): number | undefined => {
  const value = Number.parseFloat(String(read(s, key) ?? ''));
  return Number.isFinite(value) ? value : undefined;
};

export const length = (s: Settings, key: string, unit: string): string => {
  const value = num(s, key);
  return value === undefined ? 'initial' : `${value}${unit}`;
};

export const text = (s: Settings, key: string): string => {
  const value = read(s, key);
  return value === undefined || value === null || value === ''
    ? 'initial'
    : String(value);
};

export const font = (s: Settings, key: string): string => {
  const value = text(s, key);
  return value === 'initial' ? value : JSON.stringify(value);
};

export const color = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value || undefined;
  const hex = (value as { hex?: unknown } | null | undefined)?.hex;
  return typeof hex === 'string' && hex ? hex : undefined;
};

/** `value` while `toggle` is on, `off` otherwise. */
export const toggled = (
  s: Settings,
  toggle: string,
  value: string,
  off: string,
): string => {
  if (!isOn(s, toggle)) return off;
  const result = text(s, value);
  return result === 'initial' ? off : result;
};

export const border = (s: Settings, prefix: string): string => {
  if (!isOn(s, `${prefix}IsOn`)) return 'none';
  const width = num(s, `${prefix}Width`);
  const style = text(s, `${prefix}Style`);
  const colour = text(s, `${prefix}Color`);
  if (width === undefined || style === 'initial' || colour === 'initial') {
    return 'none';
  }
  return `${width}px ${style} ${colour}`;
};

const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

/**
 * Legacy appends a `0` to every stored radius, so the value is ten times what
 * the file says.
 */
export const borderRadius = (s: Settings, prefix: string): string => {
  const values = CORNERS.map((corner) => num(s, `${prefix}Radius${corner}`));
  if (values.every((value) => value === undefined)) return 'initial';
  const unit = isOn(s, `${prefix}RadiusIsPixels`) ? 'px' : '%';
  return values.map((value) => `${(value ?? 0) * 10}${unit}`).join(' ');
};

const FILTERS: [name: string, css: string, unit: string][] = [
  ['Blur', 'blur', 'px'],
  ['Bright', 'brightness', '%'],
  ['Cont', 'contrast', '%'],
  ['Gray', 'grayscale', '%'],
  ['Hue', 'hue-rotate', 'deg'],
  ['Invert', 'invert', '%'],
  ['Opac', 'opacity', '%'],
  ['Satur', 'saturate', ''],
  ['Sepia', 'sepia', '%'],
];

/** The CSS filters switched on for the selected or blocked state. */
export const filters = (
  s: Settings,
  prefix: 'selFilter' | 'reqFilter',
): string[] =>
  FILTERS.flatMap(([name, css, unit]) => {
    const value = num(s, `${prefix}${name}`);
    return isOn(s, `${prefix}${name}IsOn`) && value !== undefined
      ? [`${css}(${value}${unit})`]
      : [];
  });

export const dropShadow = (s: Settings, prefix: 'row' | 'object'): string[] => {
  const colour = color(read(s, `${prefix}DropShadowColor`));
  if (!isOn(s, `${prefix}DropShadowIsOn`) || !colour) return [];
  const [x, y, blur] = ['H', 'V', 'Blur'].map(
    (part) => `${num(s, `${prefix}DropShadow${part}`) ?? 0}px`,
  );
  return [`drop-shadow(${x} ${y} ${blur} ${colour})`];
};

/** Several filter lists as one `filter` value. */
export const filterValue = (...parts: string[][]): string =>
  parts.flat().join(' ') || 'none';

export const cssUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value) return undefined;
  const escaped = value.replace(/[\\"]/g, '\\$&').replace(/\r?\n/g, '\\a ');
  return `url("${escaped}")`;
};

export const gradient = (
  s: Settings,
  isOnKey: string,
  valueKey: string,
): string | undefined => {
  if (!isOn(s, isOnKey)) return undefined;
  const value = text(s, valueKey);
  return value === 'initial' ? undefined : `linear-gradient(${value})`;
};

export const backgroundUrl = (s: Settings, key: string): string | undefined =>
  cssUrl(read(s, key));
