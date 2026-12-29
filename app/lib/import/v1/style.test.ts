import { describe, expect, it } from 'vitest';

import {
  convertChoiceStyles,
  convertPointColors,
  convertProjectStyles,
  convertRowStyles,
} from './style';

import type { PointType } from '~/lib/types/v1';
import type { ProjectStyles as V1ProjectStyles } from '~/lib/types/v1/styles';
import type {
  SimpleChoiceStyle,
  SimpleRowStyle,
  SimpleScoreBarStyle,
} from '~/lib/types/v2/styles';

// Typed so that adding a V1 setting without listing it is a type error.
const ALL: Record<keyof Required<V1ProjectStyles>, unknown> = {
  scoreText: 'x',
  scoreTextAlign: 'center',
  scoreTextColor: '#111111',
  scoreTextSize: 1,
  addonText: 'x',
  addonTextAlign: 'center',
  addonTextColor: '#111111',
  addonTextTextSize: 1,
  addonTitle: 'x',
  addonTitleAlign: 'center',
  addonTitleColor: '#111111',
  addonTitleTextSize: 1,
  objectTitle: 'x',
  objectTitleTextSize: 1,
  objectTitleColor: '#111111',
  objectTitleAlign: 'center',
  objectText: 'x',
  objectTextTextSize: 1,
  objectTextAlign: 'center',
  objectTextColor: '#111111',
  objectTextPadding: 1,
  objectImageWidth: 1,
  objectImageMarginTop: 1,
  objectImageMarginBottom: 1,
  objectBgColorIsOn: true,
  objectBgColor: '#111111',
  objectBackgroundImage: 'x',
  objectBorderIsOn: true,
  objectBorderColor: '#111111',
  objectBorderStyle: 'x',
  objectBorderWidth: 1,
  objectBorderRadiusTopLeft: 1,
  objectBorderRadiusTopRight: 1,
  objectBorderRadiusBottomRight: 1,
  objectBorderRadiusBottomLeft: 1,
  objectBorderRadiusIsPixels: true,
  objectImgBorderColor: '#111111',
  objectImgBorderIsOn: true,
  objectImgFillIsOn: true,
  objectImgObjectFillIsOn: true,
  objectImgObjectFillStyle: 'x',
  objectImgObjectFillHeight: 1,
  objectImgOverflowIsOn: true,
  objectMargin: 1,
  objectHeight: true,
  objectOverflowIsOn: true,
  selBgColorIsOn: true,
  selFilterBgColor: '#111111',
  reqBgColorIsOn: true,
  reqFilterBgColor: '#111111',
  reqFilterVisibleIsOn: true,
  objectImgBorderStyle: 'x',
  objectImgBorderWidth: 1,
  multiChoiceTextFont: 'x',
  multiChoiceTextSize: 1,
  objectImgBorderRadiusTopLeft: 1,
  objectImgBorderRadiusTopRight: 1,
  objectImgBorderRadiusBottomRight: 1,
  objectImgBorderRadiusBottomLeft: 1,
  objectImgBorderRadiusIsPixels: true,
  objectGradientIsOn: true,
  objectGradient: 'x',
  objectGradientOnSelect: 'x',
  objectGradientOnReq: 'x',
  selFilterBlurIsOn: true,
  selFilterBlur: 1,
  selFilterBrightIsOn: true,
  selFilterBright: 1,
  selFilterContIsOn: true,
  selFilterCont: 1,
  selFilterGrayIsOn: true,
  selFilterGray: 1,
  selFilterHueIsOn: true,
  selFilterHue: 1,
  selFilterInvertIsOn: true,
  selFilterInvert: 1,
  selFilterOpacIsOn: true,
  selFilterOpac: 1,
  selFilterSaturIsOn: true,
  selFilterSatur: 1,
  selFilterSepiaIsOn: true,
  selFilterSepia: 1,
  reqFilterBlurIsOn: true,
  reqFilterBlur: 1,
  reqFilterBrightIsOn: true,
  reqFilterBright: 1,
  reqFilterContIsOn: true,
  reqFilterCont: 1,
  reqFilterGrayIsOn: true,
  reqFilterGray: 1,
  reqFilterHueIsOn: true,
  reqFilterHue: 1,
  reqFilterInvertIsOn: true,
  reqFilterInvert: 1,
  reqFilterOpacIsOn: true,
  reqFilterOpac: 1,
  reqFilterSaturIsOn: true,
  reqFilterSatur: 1,
  reqFilterSepiaIsOn: true,
  reqFilterSepia: 1,
  objectDropShadowIsOn: true,
  objectDropShadowH: 1,
  objectDropShadowV: 1,
  objectDropShadowBlur: 1,
  objectDropShadowColor: '#111111',
  rowButtonXPadding: 1,
  rowButtonYPadding: 1,
  rowTitle: 'x',
  rowTitleColor: '#111111',
  rowTitleAlign: 'center',
  rowTitleTextSize: 1,
  rowText: 'x',
  rowTextColor: '#111111',
  rowTextAlign: 'center',
  rowTextPaddingX: 1,
  rowTextPaddingY: 1,
  rowTextTextSize: 1,
  rowBgColor: '#111111',
  rowBgColorIsOn: true,
  rowBackgroundImage: 'x',
  rowBodyMarginBottom: 1,
  rowBodyMarginSides: 1,
  rowBodyMarginTop: 1,
  rowBorderColor: '#111111',
  rowBorderIsOn: true,
  rowBorderStyle: 'x',
  rowBorderWidth: 1,
  rowOverflowIsOn: true,
  rowBorderRadiusTopLeft: 1,
  rowBorderRadiusTopRight: 1,
  rowBorderRadiusBottomRight: 1,
  rowBorderRadiusBottomLeft: 1,
  rowBorderRadiusIsPixels: true,
  rowImageMarginTop: 1,
  rowImageMarginBottom: 1,
  rowImageWidth: 1,
  rowImgBorderColor: '#111111',
  rowImgBorderIsOn: true,
  rowImgBorderStyle: 'x',
  rowImgBorderWidth: 1,
  rowImgOverflowIsOn: true,
  rowMargin: 1,
  rowImgBorderRadiusTopLeft: 1,
  rowImgBorderRadiusTopRight: 1,
  rowImgBorderRadiusBottomRight: 1,
  rowImgBorderRadiusBottomLeft: 1,
  rowImgBorderRadiusIsPixels: true,
  rowGradientIsOn: true,
  rowGradient: 'x',
  backgroundImage: 'x',
  backgroundColor: '#111111',
  rowDropShadowIsOn: true,
  rowDropShadowH: 1,
  rowDropShadowV: 1,
  rowDropShadowBlur: 1,
  rowDropShadowColor: '#111111',
  barTextFont: 'x',
  barTextSize: 1,
  barTextColor: '#111111',
  barTextMargin: 1,
  barTextPadding: 1,
  barBackgroundColor: '#222222',
  barMargin: 1,
  barPadding: 1,
  barPointPos: 'x',
  barPointNeg: 'x',
  backPackWidth: 1,
};

describe('V1 style conversion', () => {
  it('gives every V1 setting a destination', () => {
    const read = new Set<string>();
    const spy = new Proxy(ALL, {
      get: (target, key) => (read.add(String(key)), Reflect.get(target, key)),
    });
    convertProjectStyles(spy as never);
    expect(Object.keys(ALL).filter((key) => !read.has(key))).toEqual([
      'backPackWidth',
    ]);
  });

  it('covers every target', () => {
    const { rules, defaults } = convertProjectStyles(ALL as never);
    const targets = rules.map((rule) => rule.target);
    expect(targets).toEqual(
      'page row choice addon button score scoreBar'.split(' '),
    );
    expect(Object.keys(defaults)).toEqual(targets);
  });

  it('splits choice settings by target', () => {
    expect(
      convertChoiceStyles(
        { objectTitle: 'Arial', scoreTextColor: '#111111' },
        'x',
      ).map((style) => style.target),
    ).toEqual(['choice', 'addon', 'score']);
  });

  it('leaves out what is switched off', () => {
    const [choice] = convertChoiceStyles(
      {
        objectBorderIsOn: false,
        objectBorderColor: '#111111',
        selFilterBlurIsOn: false,
        selFilterBlur: 5,
      },
      'x',
    ) as [SimpleChoiceStyle];
    expect(choice.header?.border).toBeUndefined();
    expect(choice.selected?.filters).toBeUndefined();
  });

  it('scales corner radii as legacy does', () => {
    const [choice] = convertChoiceStyles(
      {
        objectBorderIsOn: true,
        objectBorderStyle: 'solid',
        objectBorderWidth: 2,
        objectBorderColor: '#111111',
        objectBorderRadiusTopLeft: 1,
        objectBorderRadiusTopRight: 1,
        objectBorderRadiusBottomRight: 1,
        objectBorderRadiusBottomLeft: 1,
        objectBorderRadiusIsPixels: true,
      },
      'x',
    ) as [SimpleChoiceStyle];
    expect(choice.header?.border).toMatchObject({
      width: '2px',
      radius: '10px 10px 10px 10px',
    });
  });

  it('keeps the page background off the rows of a whole project', () => {
    const settings = { backgroundColor: '#111111', objectHeight: false };
    const { rules } = convertProjectStyles(settings as never);
    expect(rules[0]).toMatchObject({ background: { color: '#111111' } });
    expect((rules[1] as SimpleRowStyle).body).toBeUndefined();
    expect((rules[1] as SimpleRowStyle).contents?.equalHeight).toBe(false);

    const [row] = convertRowStyles(settings, 'x') as [SimpleRowStyle];
    expect(row.body?.background?.color).toBe('#111111');
  });

  it('adds a button style to a row only when it sets button padding', () => {
    expect(convertRowStyles({}, 'x').map((s) => s.target)).toEqual([
      'row',
      'choice',
      'addon',
      'score',
    ]);
    expect(
      convertRowStyles({ rowButtonXPadding: 4 }, 'x').map((s) => s.target),
    ).toContain('button');
  });

  it('treats a white point bar as unset', () => {
    const { rules } = convertProjectStyles({
      barBackgroundColor: '#FFFFFF',
      barTextColor: '#000000',
    } as never);
    expect((rules[6] as SimpleScoreBarStyle).background).toBeUndefined();
    expect((rules[6] as SimpleScoreBarStyle).text).toBeUndefined();
  });

  it('colours gains and costs', () => {
    expect(
      convertPointColors({
        pointColorsIsOn: true,
        positiveColor: { hex: '#00ff00' },
        negativeColor: '#ff0000',
      } as PointType),
    ).toMatchObject({
      target: 'score',
      gain: { textColor: '#00ff00' },
      cost: { textColor: '#ff0000' },
    });
    expect(convertPointColors({} as PointType)).toBeNull();
  });
});

describe('a private style', () => {
  const project = {
    objectBorderIsOn: true,
    objectBorderStyle: 'solid',
    objectBgColorIsOn: true,
    objectBgColor: '#111111',
    objectOverflowIsOn: true,
    reqFilterVisibleIsOn: true,
    reqFilterBlurIsOn: true,
    reqFilterBlur: 2,
    objectHeight: false,
  };

  it('switches off what the project switches on', () => {
    const [choice] = convertChoiceStyles(
      { objectHeight: true },
      'x',
      project,
    ) as [SimpleChoiceStyle];

    expect(choice.header?.border).toMatchObject({ style: 'none' });
    expect(choice.header?.border?.overflow).toBe('visible');
    expect(choice.header?.background?.color).toBe('transparent');
    expect(choice.blocked?.hidden).toBe(false);
    expect(choice.blocked?.filters?.blur).toBe('0px');

    const [row] = convertRowStyles(
      { objectHeight: true } as never,
      'x',
      project,
    ) as [SimpleRowStyle];
    expect(row.contents?.equalHeight).toBe(true);
  });

  it('says nothing about what the project does not set', () => {
    const [choice] = convertChoiceStyles({}, 'x', {}) as [SimpleChoiceStyle];

    expect(choice.header).toBeUndefined();
    expect(choice.blocked).toBeUndefined();
  });
});
