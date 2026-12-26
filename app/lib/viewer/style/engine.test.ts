import { describe, expect, it } from 'vitest';

import {
  ObjStylesGen,
  ProjectStylesGen,
  RowStylesGen,
  createStyles,
} from './engine';

import type { ProjectStyles } from '~/lib/types/v1/styles';

/** Every setting the original template read. */
export const baseStyles = {
  backgroundColor: '#101010',
  rowTitle: 'Times New Roman',
  rowTitleTextSize: 200,
  rowTitleAlign: 'center',
  rowTitleColor: '#111111',
  rowText: 'Arial',
  rowTextAlign: 'left',
  rowTextTextSize: 100,
  rowTextColor: '#222222',
  rowTextPaddingX: 5,
  rowTextPaddingY: 1,
  rowImageWidth: 80,
  rowImageMarginTop: 1,
  rowImageMarginBottom: 2,
  rowImgBorderIsOn: true,
  rowImgBorderWidth: 2,
  rowImgBorderStyle: 'solid',
  rowImgBorderColor: '#333333',
  rowImgOverflowIsOn: true,
  rowBgColorIsOn: true,
  rowBgColor: '#444444',
  rowMargin: 3,
  rowBorderIsOn: true,
  rowBorderWidth: 1,
  rowBorderStyle: 'dashed',
  rowBorderColor: '#555555',
  rowBorderRadiusTopLeft: '1',
  rowBorderRadiusTopRight: '2',
  rowBorderRadiusBottomRight: '3',
  rowBorderRadiusBottomLeft: '4',
  rowBorderRadiusIsPixels: true,
  rowBodyMarginTop: 25,
  rowBodyMarginSides: 2,
  rowBodyMarginBottom: 30,
  rowOverflowIsOn: true,
  objectTitle: 'Times New Roman',
  objectTitleTextSize: 150,
  objectTitleAlign: 'center',
  objectTitleColor: '#666666',
  objectText: 'Arial',
  objectTextAlign: 'left',
  objectTextTextSize: 100,
  objectTextColor: '#777777',
  objectTextPadding: 10,
  objectImageWidth: 90,
  objectImageMarginTop: 3,
  objectImageMarginBottom: 4,
  objectImgObjectFillIsOn: true,
  objectImgObjectFillStyle: 'cover',
  objectImgObjectFillHeight: '200',
  addonText: 'Arial',
  addonTextTextSize: 90,
  addonTextColor: '#888888',
  addonTextAlign: 'left',
  addonTitle: 'Arial',
  addonTitleTextSize: 110,
  addonTitleColor: '#999999',
  addonTitleAlign: 'center',
  scoreText: 'Courier',
  scoreTextSize: 95,
  scoreTextAlign: 'center',
  scoreTextColor: '#aaaaaa',
  objectBgColorIsOn: true,
  objectBgColor: '#bbbbbb',
  objectMargin: 10,
  objectBorderIsOn: true,
  objectBorderWidth: 2,
  objectBorderStyle: 'solid',
  objectBorderColor: '#cccccc',
  objectBorderRadiusTopLeft: '1',
  objectBorderRadiusTopRight: '1',
  objectBorderRadiusBottomRight: '1',
  objectBorderRadiusBottomLeft: '1',
  objectBorderRadiusIsPixels: false,
  selBgColorIsOn: true,
  selFilterBgColor: '#dddddd',
  selFilterGrayIsOn: true,
  selFilterGray: 20,
  reqBgColorIsOn: true,
  reqFilterBgColor: '#eeeeee',
  reqFilterGrayIsOn: true,
  reqFilterGray: 50,
} as unknown as ProjectStyles;

export const vars = (css: string): Record<string, string> =>
  Object.fromEntries(
    [...css.matchAll(/(--[a-z-]+):\s*([^;]*);/g)].map((m) => [m[1], m[2]]),
  );

describe('style engine', () => {
  it('keeps project variables', () => {
    const css = createStyles(baseStyles, [new ProjectStylesGen()]);
    expect(css).toContain('background-color: #101010');
  });

  it('keeps row variables', () => {
    expect(
      vars(createStyles(baseStyles, [new RowStylesGen()])),
    ).toMatchSnapshot();
  });

  it('keeps obj variables', () => {
    expect(
      vars(createStyles(baseStyles, [new ObjStylesGen()])),
    ).toMatchSnapshot();
  });

  it('wraps blocks in the same selectors', () => {
    const css = createStyles(baseStyles, [
      new RowStylesGen({ global: true }),
      new RowStylesGen({ container: '#row-a' }),
      new ObjStylesGen({ container: '#obj-b' }),
    ]);
    expect(css).toContain('.project-row:not(.hasPrivateStyling)');
    expect(css).toContain('#row-a .project-row');
    expect(css).toContain('#obj-b .project-obj');
  });

  it('copes with a project that has no settings', () => {
    const css = createStyles({} as ProjectStyles, [
      new ProjectStylesGen(),
      new RowStylesGen(),
      new ObjStylesGen(),
    ]);
    expect(css).not.toMatch(/undefined|NaN/);
  });

  it('reads the legacy spelling of the row overflow setting', () => {
    const css = createStyles({ rowOverflowIsOn: true } as ProjectStyles, [
      new RowStylesGen(),
    ]);
    expect(vars(css)['--row-overflow']).toBe('hidden');
  });

  it('repeats the shadow in the selected and blocked choice states', () => {
    const v = vars(
      createStyles(
        {
          objectDropShadowIsOn: true,
          objectDropShadowH: 1,
          objectDropShadowV: 2,
          objectDropShadowBlur: 3,
          objectDropShadowColor: '#000',
          selFilterSepiaIsOn: true,
          selFilterSepia: 40,
          reqFilterGrayIsOn: true,
          reqFilterGray: 50,
        } as unknown as ProjectStyles,
        [new ObjStylesGen()],
      ),
    );
    const shadow = 'drop-shadow(1px 2px 3px #000)';
    expect(v['--obj-filter']).toBe(shadow);
    expect(v['--obj-selected-filter']).toBe(`${shadow} sepia(40%)`);
    expect(v['--obj-disabled-filter']).toBe(`${shadow} grayscale(50%)`);
    expect(v['--obj-addon-disabled-filter']).toBe('grayscale(50%)');
  });

  it('gives rows their own drop shadow', () => {
    const v = vars(
      createStyles(
        {
          rowDropShadowIsOn: true,
          rowDropShadowH: 0,
          rowDropShadowV: 0,
          rowDropShadowBlur: 4,
          rowDropShadowColor: 'red',
        } as unknown as ProjectStyles,
        [new RowStylesGen()],
      ),
    );
    expect(v['--row-filter']).toBe('drop-shadow(0px 0px 4px red)');
  });

  it('layers choice gradients and images as legacy does', () => {
    const image = { objectBackgroundImage: 'bg.png' };
    const plain = vars(
      createStyles(image as unknown as ProjectStyles, [new ObjStylesGen()]),
    );
    expect(plain['--obj-bg-image']).toBe('url("bg.png")');
    expect(plain['--obj-selected-bg-image']).toBe('none');
    expect(plain['--obj-disabled-bg-image']).toBe('url("bg.png")');

    const graded = vars(
      createStyles(
        {
          ...image,
          objectGradientIsOn: true,
          objectGradient: 'to right, red, blue',
          objectGradientOnSelect: 'red, green',
          objectGradientOnReq: 'gray, black',
        } as unknown as ProjectStyles,
        [new ObjStylesGen()],
      ),
    );
    expect(graded['--obj-bg-image']).toBe(
      'linear-gradient(to right, red, blue)',
    );
    expect(graded['--obj-selected-bg-image']).toBe(
      'linear-gradient(red, green)',
    );
    expect(graded['--obj-disabled-bg-image']).toBe(
      'linear-gradient(gray, black)',
    );
  });

  it('gives a private row its own page background', () => {
    const styling = {
      backgroundColor: '#123456',
      backgroundImage: 'page.png',
    } as ProjectStyles;
    const own = vars(
      createStyles(styling, [new RowStylesGen({ container: '#row-a' })]),
    );
    expect(own['--row-body-bg-color']).toBe('#123456');
    expect(own['--row-body-bg-image']).toBe('url("page.png")');

    const global = vars(
      createStyles(styling, [new RowStylesGen({ global: true })]),
    );
    expect(global['--row-body-bg-color']).toBe('initial');
    expect(global['--row-body-bg-image']).toBe('initial');

    const project = createStyles(styling, [new ProjectStylesGen()]);
    expect(project).toContain('.project, .backpack-container');
    expect(vars(project)['--project-bg-image']).toBe('url("page.png")');
  });

  it('styles images, overflow and the multi-choice control', () => {
    const styling = {
      objectImgBorderIsOn: true,
      objectImgBorderWidth: 2,
      objectImgBorderStyle: 'solid',
      objectImgBorderColor: 'red',
      objectImgBorderRadiusTopLeft: '1',
      objectImgBorderRadiusIsPixels: true,
      objectImgOverflowIsOn: true,
      rowImgBorderRadiusBottomRight: 2,
      objectOverflowIsOn: true,
      multiChoiceTextFont: 'Arial',
      multiChoiceTextSize: 120,
    } as unknown as ProjectStyles;
    const obj = vars(createStyles(styling, [new ObjStylesGen()]));
    expect(obj['--obj-img-border']).toBe('2px solid red');
    expect(obj['--obj-img-border-radius']).toBe('10px 0px 0px 0px');
    expect(obj['--obj-img-overflow']).toBe('hidden');
    expect(obj['--obj-overflow']).toBe('hidden');
    expect(obj['--obj-multi-font']).toBe('"Arial"');
    expect(obj['--obj-multi-size']).toBe('120%');

    const row = vars(createStyles(styling, [new RowStylesGen()]));
    expect(row['--row-img-border-radius']).toBe('0% 0% 20% 0%');
  });

  it('keeps images sensible when their settings are off or absent', () => {
    const v = vars(
      createStyles(
        { objectImgObjectFillHeight: '200' } as unknown as ProjectStyles,
        [new ObjStylesGen()],
      ),
    );
    expect(v['--obj-img-object-height']).toBe('auto');
    expect(v['--obj-image-width']).toBe('100%');
    expect(v['--obj-img-object-fit']).toBe('contain');
    expect(v['--obj-img-border']).toBe('none');
    // `visible` on an <img> would undo its corner radius and fill cropping
    expect(v['--obj-img-overflow']).toBe('clip');
    expect(v['--obj-overflow']).toBe('visible');
  });

  it('styles the score strip from the point bar settings', () => {
    const v = vars(
      createStyles(
        {
          barTextFont: 'Arial',
          barTextSize: 18,
          barTextColor: '#111',
          barTextMargin: 2,
          barTextPadding: '3',
          barBackgroundColor: { hex: '#222' },
          barMargin: 4,
          barPadding: 5,
          barPointPos: { hex: '#0f0' },
          barPointNeg: { hex: '#f00' },
        } as unknown as ProjectStyles,
        [new ProjectStylesGen()],
      ),
    );
    expect(v).toMatchObject({
      '--bar-font': '"Arial"',
      '--bar-size': '18px',
      '--bar-color': '#111',
      '--bar-text-margin': '2px',
      '--bar-text-padding': '3px',
      '--bar-bg-color': '#222',
      '--bar-margin': '4px',
      '--bar-padding': '5px',
      '--bar-pos-color': '#0f0',
      '--bar-neg-color': '#f00',
    });
  });

  it.each(['#FFFFFFFF', '#ffffff', '#fff'])(
    'leaves the score strip to the theme on a white point bar (%s)',
    (white) => {
      const v = vars(
        createStyles(
          {
            barBackgroundColor: white,
            barTextColor: '#000000',
            barPointPos: { hex: '#0f0' },
          } as unknown as ProjectStyles,
          [new ProjectStylesGen()],
        ),
      );
      expect(v).toMatchObject({
        '--bar-bg-color': 'transparent',
        '--bar-color': 'initial',
        '--bar-pos-color': '#0f0',
      });
    },
  );

  it('keeps a background on selected and blocked choices with empty gradients', () => {
    const v = vars(
      createStyles(
        {
          objectBackgroundImage: 'bg.png',
          objectGradientIsOn: true,
          objectGradient: 'red, blue',
          objectGradientOnSelect: '',
          objectGradientOnReq: '',
        } as unknown as ProjectStyles,
        [new ObjStylesGen()],
      ),
    );
    expect(v['--obj-selected-bg-image']).toBe('linear-gradient(red, blue)');
    expect(v['--obj-disabled-bg-image']).toBe('linear-gradient(red, blue)');
  });

  it('keeps shadows and heavy filters off the text of the details window', () => {
    const v = vars(
      createStyles(
        {
          objectDropShadowIsOn: true,
          objectDropShadowColor: '#000',
          selFilterGrayIsOn: true,
          selFilterGray: 10,
          reqFilterGrayIsOn: true,
          reqFilterGray: 50,
          reqFilterOpacIsOn: true,
          reqFilterOpac: 0,
          reqFilterBlurIsOn: true,
          reqFilterBlur: 8,
        } as unknown as ProjectStyles,
        [new ObjStylesGen()],
      ),
    );
    expect(v['--obj-details-selected-filter']).toBe('grayscale(10%)');
    expect(v['--obj-details-disabled-filter']).toBe('grayscale(50%)');
  });
});
