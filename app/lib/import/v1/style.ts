/** V1 style settings as V2 rules. Units and on/off rules follow the viewer. */
import type { PointType } from '~/lib/types/v1';
import type {
  ObjStyles,
  RowStyles,
  ProjectStyles as V1ProjectStyles,
} from '~/lib/types/v1/styles';
import { createId } from '~/lib/types/v2/id';
import {
  type AnySimpleStyle,
  type SimpleBackgroundStyle,
  type SimpleBorderStyle,
  type SimpleFilterStyle,
  type SimpleMarginStyle,
  type SimpleScoreStyle,
  type SimpleShadowStyle,
  type SimpleTextStyle,
  StyleTarget,
  StyleType,
} from '~/lib/types/v2/styles';
import {
  type Settings,
  borderRadius,
  color,
  gradient,
  isOn,
  num,
  text,
} from '~/lib/viewer/style/values';

/** Drops what is unset, and objects that end up empty. */
function compact<T>(value: T): T | undefined {
  if (typeof value !== 'object' || value === null) {
    return value === '' ? undefined : value;
  }

  const entries = Object.entries(value)
    .map(([key, child]) => [key, compact(child)] as const)
    .filter(([, child]) => child !== undefined);
  return entries.length === 0 ? undefined : (Object.fromEntries(entries) as T);
}

// V1 private styling replaces the project's, so what it switches off must not
// show through from the project's rules, which V2 cascades under it.
const OFF: Record<string, unknown> = {
  'border.style': 'none',
  'border.width': '0px',
  'border.color': 'transparent',
  'border.radius': '0px',
  'border.overflow': 'visible',
  'background.color': 'transparent',
  'background.imageUrl': 'none',
  'background.gradient': 'none',
  'shadow.x': '0px',
  'shadow.y': '0px',
  'shadow.blur': '0px',
  'shadow.color': 'transparent',
  'image.fit': 'initial',
  'image.height': 'auto',
  'filters.blur': '0px',
  'filters.brightness': '100%',
  'filters.contrast': '100%',
  'filters.grayscale': '0%',
  'filters.hue': '0deg',
  'filters.invert': '0%',
  'filters.opacity': '100%',
  'filters.saturate': '1',
  'filters.sepia': '0%',
  'blocked.hidden': false,
  'contents.equalHeight': true,
};

/** Writes an off value wherever only the inherited rule sets something. */
function switchOff(own: any, inherited: any, parent = ''): void {
  for (const [key, value] of Object.entries(inherited)) {
    if (typeof value === 'object' && value !== null) {
      const child = { ...own[key] };
      switchOff(child, value, key);
      if (Object.keys(child).length > 0) own[key] = child;
    } else {
      // `equalHeight` is inherited as `false`, and `true` switches it off.
      const off = OFF[`${parent}.${key}`];
      if (own[key] === undefined && off !== undefined) own[key] = off;
    }
  }
}

function overriding(
  rules: AnySimpleStyle[],
  inherited: AnySimpleStyle[],
): AnySimpleStyle[] {
  for (const own of rules) {
    const under = inherited.find((r) => r.target === own.target);
    if (under) switchOff(own, under);
  }
  return rules;
}

const str = (s: Settings, key: string): string | undefined => {
  const value = text(s, key);
  return value === 'initial' ? undefined : value;
};

const unit = (s: Settings, key: string, suffix: string): string | undefined => {
  const value = num(s, key);
  return value === undefined ? undefined : `${value}${suffix}`;
};

const colour = (s: Settings, key: string): string | undefined =>
  color((s as Record<string, unknown>)[key]);

const sides = (value: string | undefined): SimpleMarginStyle => ({
  top: value,
  right: value,
  bottom: value,
  left: value,
});

/** A font, size, colour and alignment, stored under one naming scheme. */
const textStyle = (
  s: Settings,
  keys: { font: string; size: string; color: string; align: string },
): SimpleTextStyle => ({
  fontFamily: str(s, keys.font),
  fontSize: unit(s, keys.size, '%'),
  textColor: str(s, keys.color),
  align: str(s, keys.align) as SimpleTextStyle['align'],
});

function border(s: Settings, prefix: string): SimpleBorderStyle {
  const radius = borderRadius(s, prefix);
  const on = isOn(s, `${prefix}IsOn`);
  const style = str(s, `${prefix}Style`);
  const width = unit(s, `${prefix}Width`, 'px');
  const lineColor = str(s, `${prefix}Color`);

  return {
    ...(on ? { style, width, color: lineColor } : {}),
    radius: radius === 'initial' ? undefined : radius,
  };
}

function shadow(
  s: Settings,
  prefix: 'row' | 'object',
): SimpleShadowStyle | undefined {
  const [x, y, blur] = ['H', 'V', 'Blur'].map(
    (part) => `${num(s, `${prefix}DropShadow${part}`) ?? 0}px`,
  );
  const shadowColor = colour(s, `${prefix}DropShadowColor`);
  if (!isOn(s, `${prefix}DropShadowIsOn`) || !shadowColor) return undefined;
  return { x, y, blur, color: shadowColor };
}

const FILTERS: [keyof SimpleFilterStyle, string, string][] = [
  ['blur', 'Blur', 'px'],
  ['brightness', 'Bright', '%'],
  ['contrast', 'Cont', '%'],
  ['grayscale', 'Gray', '%'],
  ['hue', 'Hue', 'deg'],
  ['invert', 'Invert', '%'],
  ['opacity', 'Opac', '%'],
  ['saturate', 'Satur', ''],
  ['sepia', 'Sepia', '%'],
];

function filters(
  s: Settings,
  prefix: 'selFilter' | 'reqFilter',
): SimpleFilterStyle {
  return Object.fromEntries(
    FILTERS.map(([field, name, suffix]) => {
      const value = unit(s, `${prefix}${name}`, suffix);
      return [field, isOn(s, `${prefix}${name}IsOn`) ? value : undefined];
    }),
  );
}

const backgroundColor = (s: Settings, toggle: string, key: string) =>
  isOn(s, toggle) ? str(s, key) : undefined;

type StyleFor<T extends StyleTarget> = Extract<AnySimpleStyle, { target: T }>;

/** One rule, with everything unset left out of its body. */
function rule<T extends StyleTarget>(
  target: T,
  name: string,
  body: Omit<StyleFor<T>, 'id' | 'type' | 'target' | 'name'>,
): StyleFor<T> {
  return {
    id: createId('style'),
    type: StyleType.simple,
    target,
    name,
    ...compact(body),
  } as unknown as StyleFor<T>;
}

function choiceRule(s: Settings, name: string): AnySimpleStyle {
  const gradientFor = (key: string) => gradient(s, 'objectGradientIsOn', key);
  // `objectImgObjectFillIsOn` is what legacy reads; `objectImgFillIsOn` only
  // stands in for files that lack it.
  const older = isOn(s, 'objectImgFillIsOn');
  const fill =
    'objectImgObjectFillIsOn' in s ? isOn(s, 'objectImgObjectFillIsOn') : older;

  return rule(StyleTarget.choice, name, {
    header: {
      margins: sides(unit(s, 'objectMargin', 'px')),
      background: {
        color: backgroundColor(s, 'objectBgColorIsOn', 'objectBgColor'),
        imageUrl: str(s, 'objectBackgroundImage'),
        gradient: gradientFor('objectGradient'),
      },
      border: {
        ...border(s, 'objectBorder'),
        overflow: isOn(s, 'objectOverflowIsOn') ? 'hidden' : undefined,
      },
      title: textStyle(s, {
        font: 'objectTitle',
        size: 'objectTitleTextSize',
        color: 'objectTitleColor',
        align: 'objectTitleAlign',
      }),
      text: {
        ...textStyle(s, {
          font: 'objectText',
          size: 'objectTextTextSize',
          color: 'objectTextColor',
          align: 'objectTextAlign',
        }),
        padding: unit(s, 'objectTextPadding', 'px'),
      },
      image: {
        width: unit(s, 'objectImageWidth', '%'),
        margins: {
          top: unit(s, 'objectImageMarginTop', 'px'),
          bottom: unit(s, 'objectImageMarginBottom', 'px'),
        },
        fit: fill ? str(s, 'objectImgObjectFillStyle') : undefined,
        height:
          fill && num(s, 'objectImgObjectFillHeight')
            ? unit(s, 'objectImgObjectFillHeight', 'px')
            : undefined,
        border: {
          ...border(s, 'objectImgBorder'),
          overflow: isOn(s, 'objectImgOverflowIsOn') ? 'hidden' : undefined,
        },
      },
      shadow: shadow(s, 'object'),
    },
    multiSelect: {
      fontFamily: str(s, 'multiChoiceTextFont'),
      fontSize: unit(s, 'multiChoiceTextSize', '%'),
    },
    selected: {
      background: {
        color: backgroundColor(s, 'selBgColorIsOn', 'selFilterBgColor'),
        gradient: gradientFor('objectGradientOnSelect'),
      },
      filters: filters(s, 'selFilter'),
    },
    blocked: {
      background: {
        color: backgroundColor(s, 'reqBgColorIsOn', 'reqFilterBgColor'),
        gradient: gradientFor('objectGradientOnReq'),
      },
      filters: filters(s, 'reqFilter'),
      hidden: isOn(s, 'reqFilterVisibleIsOn') || undefined,
    },
  });
}

function addonRule(s: Settings, name: string): AnySimpleStyle {
  return rule(StyleTarget.addon, name, {
    title: textStyle(s, {
      font: 'addonTitle',
      size: 'addonTitleTextSize',
      color: 'addonTitleColor',
      align: 'addonTitleAlign',
    }),
    text: textStyle(s, {
      font: 'addonText',
      size: 'addonTextTextSize',
      color: 'addonTextColor',
      align: 'addonTextAlign',
    }),
  });
}

function scoreRule(s: Settings, name: string): AnySimpleStyle {
  return rule(StyleTarget.score, name, {
    text: textStyle(s, {
      font: 'scoreText',
      size: 'scoreTextSize',
      color: 'scoreTextColor',
      align: 'scoreTextAlign',
    }),
  });
}

/** The page background a row with its own style paints behind itself. */
function bodyBackground(s: Settings): SimpleBackgroundStyle {
  return {
    color: str(s, 'backgroundColor'),
    imageUrl: str(s, 'backgroundImage'),
  };
}

function rowRule(
  s: Settings,
  name: string,
  background: SimpleBackgroundStyle | undefined,
): AnySimpleStyle {
  const rowMargin = unit(s, 'rowMargin', '%');
  const bodySides = unit(s, 'rowBodyMarginSides', '%');
  const paddingX = unit(s, 'rowTextPaddingX', 'px');
  const paddingY = unit(s, 'rowTextPaddingY', '%');

  return rule(StyleTarget.row, name, {
    header: {
      margins: { left: rowMargin, right: rowMargin },
      background: {
        color: backgroundColor(s, 'rowBgColorIsOn', 'rowBgColor'),
        imageUrl: str(s, 'rowBackgroundImage'),
        gradient: gradient(s, 'rowGradientIsOn', 'rowGradient'),
      },
      border: {
        ...border(s, 'rowBorder'),
        overflow: isOn(s, 'rowOverflowIsOn') ? 'hidden' : undefined,
      },
      title: textStyle(s, {
        font: 'rowTitle',
        size: 'rowTitleTextSize',
        color: 'rowTitleColor',
        align: 'rowTitleAlign',
      }),
      text: {
        ...textStyle(s, {
          font: 'rowText',
          size: 'rowTextTextSize',
          color: 'rowTextColor',
          align: 'rowTextAlign',
        }),
        padding:
          paddingX || paddingY
            ? `${paddingY ?? 0} ${paddingX ?? 0}`
            : undefined,
      },
      image: {
        width: unit(s, 'rowImageWidth', '%'),
        margins: {
          top: unit(s, 'rowImageMarginTop', '%'),
          bottom: unit(s, 'rowImageMarginBottom', '%'),
        },
        border: {
          ...border(s, 'rowImgBorder'),
          overflow: isOn(s, 'rowImgOverflowIsOn') ? 'hidden' : undefined,
        },
      },
      shadow: shadow(s, 'row'),
    },
    contents: {
      equalHeight:
        (s as Partial<ObjStyles>).objectHeight === false ? false : undefined,
    },
    body: {
      margins: {
        top: unit(s, 'rowBodyMarginTop', 'px'),
        right: bodySides,
        bottom: unit(s, 'rowBodyMarginBottom', 'px'),
        left: bodySides,
      },
      background,
    },
  });
}

// Legacy: X pads the top and bottom, Y the sides.
function buttonRule(s: Settings, name: string): AnySimpleStyle {
  const padding = (key: string) =>
    (num(s, key) ?? 0) > 0 ? unit(s, key, 'px') : undefined;
  const block = padding('rowButtonXPadding');
  const inline = padding('rowButtonYPadding');

  return rule(StyleTarget.button, name, {
    margins: { top: block, right: inline, bottom: block, left: inline },
  });
}

function scoreBarRule(s: Settings, name: string): AnySimpleStyle {
  // White is the legacy default for the point bar, and counts as unset.
  const barColor = colour(s, 'barBackgroundColor');
  const textColor = colour(s, 'barTextColor');
  const isWhite = /^#(fff|ffffff(ff)?)$/i.test(barColor ?? '');

  return rule(StyleTarget.scoreBar, name, {
    text: {
      fontFamily: str(s, 'barTextFont'),
      fontSize: unit(s, 'barTextSize', 'px'),
      textColor: isWhite ? undefined : textColor,
      margin: unit(s, 'barTextMargin', 'px'),
      padding: unit(s, 'barTextPadding', 'px'),
    },
    background: { color: isWhite ? undefined : barColor },
    margins: sides(unit(s, 'barMargin', 'px')),
    padding: unit(s, 'barPadding', 'px'),
    positiveColor: colour(s, 'barPointPos'),
    negativeColor: colour(s, 'barPointNeg'),
  });
}

const choiceRules = (s: Settings, name: string): AnySimpleStyle[] => [
  choiceRule(s, name),
  addonRule(s, name),
  scoreRule(s, name),
];

/** `project` is the styling that private `styles` replace. */
export function convertChoiceStyles(
  styles: Partial<ObjStyles>,
  name: string,
  project: Partial<V1ProjectStyles> = {},
): AnySimpleStyle[] {
  return overriding(choiceRules(styles, name), choiceRules(project, name));
}

export function convertRowStyles(
  styles: Partial<RowStyles>,
  name: string,
  project: Partial<V1ProjectStyles> = {},
): AnySimpleStyle[] {
  const button = buttonRule(styles, name);
  const hasPadding = 'margins' in button;
  const inherited = [
    rowRule(project, name, undefined),
    ...choiceRules(project, name),
  ];

  return [
    ...overriding(
      [
        rowRule(styles, name, bodyBackground(styles)),
        ...choiceRules(styles, name),
      ],
      inherited,
    ),
    ...(hasPadding ? [button] : []),
  ];
}

export function convertProjectStyles(styles: Partial<V1ProjectStyles>): {
  rules: AnySimpleStyle[];
  defaults: Partial<Record<StyleTarget, string>>;
} {
  const [choice, addon, score] = choiceRules(styles, 'Default Choice Style');
  const rules = [
    // The page background is the page's own, not a strip behind each row.
    rule(StyleTarget.page, 'Default Page Style', {
      background: bodyBackground(styles),
    }),
    rowRule(styles, 'Default Row Style', undefined),
    choice!,
    addon!,
    buttonRule(styles, 'Default Button Style'),
    score!,
    scoreBarRule(styles, 'Default Score Bar Style'),
  ];

  return {
    rules,
    defaults: Object.fromEntries(rules.map((r) => [r.target, r.id])),
  };
}

/** A point type's own colours, applied over the choice's score style. */
export function convertPointColors(
  pointType: PointType,
): SimpleScoreStyle | null {
  if (!pointType.pointColorsIsOn) return null;

  // A negative V1 value is a gain, and takes the "positive" colour.
  return rule(StyleTarget.score, pointType.name, {
    gain: { textColor: color(pointType.positiveColor) },
    cost: { textColor: color(pointType.negativeColor) },
  });
}
