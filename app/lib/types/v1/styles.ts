type TextAlignT = 'left' | 'center' | 'right';

export type ScoreStyles = {
  scoreText: string;
  scoreTextAlign: TextAlignT;
  scoreTextColor: string;
  scoreTextSize: number;
};

export type AddonStyles = {
  addonText: string;
  addonTextAlign: TextAlignT;
  addonTextColor: string;
  addonTextTextSize: number;
  addonTitle: string;
  addonTitleAlign: TextAlignT;
  addonTitleColor: string;
  addonTitleTextSize: number;
};

export type ObjStyles = ScoreStyles &
  AddonStyles & {
    objectTitle: string;
    objectTitleTextSize: number;
    objectTitleColor: string;
    objectTitleAlign: TextAlignT;

    objectText: string;
    objectTextTextSize: number;
    objectTextAlign: TextAlignT;
    objectTextColor: string;
    objectTextPadding: number;

    objectImageWidth: number;
    objectImageMarginTop: number;
    objectImageMarginBottom: number;

    objectBgColorIsOn: boolean;
    objectBgColor: string;
    objectBackgroundImage: string;

    objectBorderIsOn: boolean;
    objectBorderColor: string;
    objectBorderStyle: string;
    objectBorderWidth: number;
    objectBorderRadiusTopLeft: string | number;
    objectBorderRadiusTopRight: string | number;
    objectBorderRadiusBottomRight: string | number;
    objectBorderRadiusBottomLeft: string | number;
    objectBorderRadiusIsPixels: boolean;

    objectImgBorderColor: string;
    objectImgBorderIsOn: boolean;
    objectImgFillIsOn: boolean;
    /** What the viewer and the legacy editor read; `objectImgFillIsOn` is older. */
    objectImgObjectFillIsOn?: boolean;
    objectImgObjectFillStyle: string;
    objectImgObjectFillHeight: string;
    objectImgOverflowIsOn: boolean;

    objectMargin: number;
    objectHeight: boolean;
    objectOverflowIsOn: boolean;

    selBgColorIsOn: boolean;
    selFilterBgColor: string;

    reqBgColorIsOn: boolean;
    reqFilterBgColor: string;
    reqFilterVisibleIsOn?: boolean;
    objectImgBorderStyle?: string;
    objectImgBorderWidth?: number | string;
    multiChoiceTextFont?: string;
    multiChoiceTextSize?: number | string;
    objectImgBorderRadiusTopLeft?: number | string;
    objectImgBorderRadiusTopRight?: number | string;
    objectImgBorderRadiusBottomRight?: number | string;
    objectImgBorderRadiusBottomLeft?: number | string;
    objectImgBorderRadiusIsPixels?: boolean;
    objectGradientIsOn?: boolean;
    objectGradient?: string;
    objectGradientOnSelect?: string;
    objectGradientOnReq?: string;

    selFilterBlurIsOn?: boolean;
    selFilterBlur?: number | string;
    selFilterBrightIsOn?: boolean;
    selFilterBright?: number | string;
    selFilterContIsOn?: boolean;
    selFilterCont?: number | string;
    selFilterGrayIsOn?: boolean;
    selFilterGray?: number | string;
    selFilterHueIsOn?: boolean;
    selFilterHue?: number | string;
    selFilterInvertIsOn?: boolean;
    selFilterInvert?: number | string;
    selFilterOpacIsOn?: boolean;
    selFilterOpac?: number | string;
    selFilterSaturIsOn?: boolean;
    selFilterSatur?: number | string;
    selFilterSepiaIsOn?: boolean;
    selFilterSepia?: number | string;
    reqFilterBlurIsOn?: boolean;
    reqFilterBlur?: number | string;
    reqFilterBrightIsOn?: boolean;
    reqFilterBright?: number | string;
    reqFilterContIsOn?: boolean;
    reqFilterCont?: number | string;
    reqFilterGrayIsOn?: boolean;
    reqFilterGray?: number | string;
    reqFilterHueIsOn?: boolean;
    reqFilterHue?: number | string;
    reqFilterInvertIsOn?: boolean;
    reqFilterInvert?: number | string;
    reqFilterOpacIsOn?: boolean;
    reqFilterOpac?: number | string;
    reqFilterSaturIsOn?: boolean;
    reqFilterSatur?: number | string;
    reqFilterSepiaIsOn?: boolean;
    reqFilterSepia?: number | string;
    objectDropShadowIsOn?: boolean;
    objectDropShadowH?: number | string;
    objectDropShadowV?: number | string;
    objectDropShadowBlur?: number | string;
    objectDropShadowColor?: string;
  };

export type RowStyles = ObjStyles &
  AddonStyles & {
    rowButtonXPadding?: number;
    rowButtonYPadding?: number;

    rowTitle: string;
    rowTitleColor: string;
    rowTitleAlign: TextAlignT;
    rowTitleTextSize: number;

    rowText: string;
    rowTextColor: string;
    rowTextAlign: TextAlignT;
    rowTextPaddingX: number;
    rowTextPaddingY: number;
    rowTextTextSize: number;

    rowBgColor: string;
    rowBgColorIsOn: boolean;
    rowBackgroundImage: string;

    rowBodyMarginBottom: number | string;
    rowBodyMarginSides: number | string;
    rowBodyMarginTop: number | string;

    rowBorderColor: string;
    rowBorderIsOn: boolean;
    rowBorderStyle: string;
    rowBorderWidth: number;
    rowOverflowIsOn?: boolean;
    rowBorderRadiusTopLeft: string | number;
    rowBorderRadiusTopRight: string | number;
    rowBorderRadiusBottomRight: string | number;
    rowBorderRadiusBottomLeft: string | number;
    rowBorderRadiusIsPixels: boolean;

    rowImageMarginTop: number;
    rowImageMarginBottom: number;
    rowImageWidth: number;
    rowImgBorderColor: string;
    rowImgBorderIsOn: boolean;
    rowImgBorderStyle: string;
    rowImgBorderWidth: number;
    rowImgOverflowIsOn: boolean;

    rowMargin: number;
    rowImgBorderRadiusTopLeft?: number | string;
    rowImgBorderRadiusTopRight?: number | string;
    rowImgBorderRadiusBottomRight?: number | string;
    rowImgBorderRadiusBottomLeft?: number | string;
    rowImgBorderRadiusIsPixels?: boolean;
    rowGradientIsOn?: boolean;
    rowGradient?: string;
    backgroundImage?: string;
    backgroundColor?: string;

    rowDropShadowIsOn?: boolean;
    rowDropShadowH?: number | string;
    rowDropShadowV?: number | string;
    rowDropShadowBlur?: number | string;
    rowDropShadowColor?: string;
  };

type ColorValue = string | { hex: string };

export type BarStyles = {
  barTextFont: string;
  barTextSize?: number | string;
  barTextColor?: ColorValue;
  barTextMargin?: number | string;
  barTextPadding?: number | string;
  barBackgroundColor?: ColorValue;
  barMargin?: number | string;
  barPadding?: number | string;
  barPointPos?: ColorValue;
  barPointNeg?: ColorValue;
};

export type ProjectStyles = RowStyles &
  BarStyles & {
    backgroundColor: string;
    /** In pixels; the backpack fills the window without it. */
    backPackWidth?: number | string;
  };
