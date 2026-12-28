import { z } from 'zod';

import type {
  ConditionTerm,
  HasImage,
  HasRequirements,
  ObjAddon,
  PointType,
  Project,
  ProjectObj,
  ProjectRow,
  RowGroup,
  Score,
  Variable,
} from '~/lib/types/v1';
import type {
  AddonStyles,
  BarStyles,
  ObjStyles,
  ProjectStyles,
  RowStyles,
  ScoreStyles,
} from '~/lib/types/v1/styles';

// --- Leaf/Base Types ---

const TextAlignSchema = z.enum(['left', 'center', 'right']);

const ColorValueSchema = z.union([z.string(), z.object({ hex: z.string() })]);
const SizeSchema = z.union([z.number(), z.string()]);

const PointTypeSchema = z.toZod<PointType>()(
  z.object({
    id: z.string(),
    name: z.string(),
    startingSum: z.number(),
    activatedId: z.string(),
    afterText: z.string(),
    beforeText: z.string(),
    belowZeroNotAllowed: z.boolean().optional(),
    plussOrMinusAdded: z.boolean().optional(),
    plussOrMinusInverted: z.boolean().optional(),
    iconHeight: z.string().optional(),
    iconWidth: z.string().optional(),
    iconIsOn: z.boolean().optional(),
    image: z.string().optional(),
    imageOnSide: z.boolean().optional(),
    imageSidePlacement: z.boolean().optional(),
    initValue: z.number().optional(),
    pointColorsIsOn: z.boolean().optional(),
    positiveColor: ColorValueSchema.optional(),
    negativeColor: ColorValueSchema.optional(),
  }),
);

const RowGroupSchema = z.toZod<RowGroup>()(
  z.object({
    id: z.string(),
    name: z.string(),
    elements: z.array(z.string()),
  }),
);

const VariableSchema = z.toZod<Variable>()(
  z.object({
    id: z.string(),
    isTrue: z.boolean().optional(),
  }),
);

// --- Styles ---

const ScoreStylesSchema = z.toZod<ScoreStyles>()(
  z.object({
    scoreText: z.string(),
    scoreTextAlign: TextAlignSchema,
    scoreTextColor: z.string(),
    scoreTextSize: z.number(),
  }),
);

const AddonStylesSchema = z.toZod<AddonStyles>()(
  z.object({
    addonText: z.string(),
    addonTextAlign: TextAlignSchema,
    addonTextColor: z.string(),
    addonTextTextSize: z.number(),
    addonTitle: z.string(),
    addonTitleAlign: TextAlignSchema,
    addonTitleColor: z.string(),
    addonTitleTextSize: z.number(),
  }),
);

const ObjStylesSchema = z.toZod<ObjStyles>()(
  z.intersection(
    z.intersection(ScoreStylesSchema, AddonStylesSchema),
    z.object({
      objectTitle: z.string(),
      objectTitleTextSize: z.number(),
      objectTitleColor: z.string(),
      objectTitleAlign: TextAlignSchema,
      objectText: z.string(),
      objectTextTextSize: z.number(),
      objectTextAlign: TextAlignSchema,
      objectTextColor: z.string(),
      objectTextPadding: z.number(),
      objectImageWidth: z.number(),
      objectImageMarginTop: z.number(),
      objectImageMarginBottom: z.number(),
      objectBgColorIsOn: z.boolean(),
      objectBgColor: z.string(),
      objectBackgroundImage: z.string(),
      objectBorderIsOn: z.boolean(),
      objectBorderColor: z.string(),
      objectBorderStyle: z.string(),
      objectBorderWidth: z.number(),
      objectBorderRadiusTopLeft: z.union([z.string(), z.number()]),
      objectBorderRadiusTopRight: z.union([z.string(), z.number()]),
      objectBorderRadiusBottomRight: z.union([z.string(), z.number()]),
      objectBorderRadiusBottomLeft: z.union([z.string(), z.number()]),
      objectBorderRadiusIsPixels: z.boolean(),
      objectImgBorderColor: z.string(),
      objectImgBorderIsOn: z.boolean(),
      objectImgFillIsOn: z.boolean(),
      objectImgObjectFillStyle: z.string(),
      objectImgObjectFillHeight: z.string(),
      objectImgOverflowIsOn: z.boolean(),
      objectMargin: z.number(),
      objectHeight: z.boolean(),
      objectOverflowIsOn: z.boolean(),
      selBgColorIsOn: z.boolean(),
      selFilterBgColor: z.string(),
      reqBgColorIsOn: z.boolean(),
      reqFilterBgColor: z.string(),
      reqFilterVisibleIsOn: z.boolean().optional(),
      objectImgBorderStyle: z.string().optional(),
      objectImgBorderWidth: z.union([z.number(), z.string()]).optional(),
      multiChoiceTextFont: z.string().optional(),
      multiChoiceTextSize: z.union([z.number(), z.string()]).optional(),
      objectImgBorderRadiusTopLeft: z
        .union([z.number(), z.string()])
        .optional(),
      objectImgBorderRadiusTopRight: z
        .union([z.number(), z.string()])
        .optional(),
      objectImgBorderRadiusBottomRight: z
        .union([z.number(), z.string()])
        .optional(),
      objectImgBorderRadiusBottomLeft: z
        .union([z.number(), z.string()])
        .optional(),
      objectImgBorderRadiusIsPixels: z.boolean().optional(),
      objectGradientIsOn: z.boolean().optional(),
      objectGradient: z.string().optional(),
      objectGradientOnSelect: z.string().optional(),
      objectGradientOnReq: z.string().optional(),
      selFilterBlurIsOn: z.boolean().optional(),
      selFilterBlur: z.union([z.number(), z.string()]).optional(),
      selFilterBrightIsOn: z.boolean().optional(),
      selFilterBright: z.union([z.number(), z.string()]).optional(),
      selFilterContIsOn: z.boolean().optional(),
      selFilterCont: z.union([z.number(), z.string()]).optional(),
      selFilterGrayIsOn: z.boolean().optional(),
      selFilterGray: z.union([z.number(), z.string()]).optional(),
      selFilterHueIsOn: z.boolean().optional(),
      selFilterHue: z.union([z.number(), z.string()]).optional(),
      selFilterInvertIsOn: z.boolean().optional(),
      selFilterInvert: z.union([z.number(), z.string()]).optional(),
      selFilterOpacIsOn: z.boolean().optional(),
      selFilterOpac: z.union([z.number(), z.string()]).optional(),
      selFilterSaturIsOn: z.boolean().optional(),
      selFilterSatur: z.union([z.number(), z.string()]).optional(),
      selFilterSepiaIsOn: z.boolean().optional(),
      selFilterSepia: z.union([z.number(), z.string()]).optional(),
      reqFilterBlurIsOn: z.boolean().optional(),
      reqFilterBlur: z.union([z.number(), z.string()]).optional(),
      reqFilterBrightIsOn: z.boolean().optional(),
      reqFilterBright: z.union([z.number(), z.string()]).optional(),
      reqFilterContIsOn: z.boolean().optional(),
      reqFilterCont: z.union([z.number(), z.string()]).optional(),
      reqFilterGrayIsOn: z.boolean().optional(),
      reqFilterGray: z.union([z.number(), z.string()]).optional(),
      reqFilterHueIsOn: z.boolean().optional(),
      reqFilterHue: z.union([z.number(), z.string()]).optional(),
      reqFilterInvertIsOn: z.boolean().optional(),
      reqFilterInvert: z.union([z.number(), z.string()]).optional(),
      reqFilterOpacIsOn: z.boolean().optional(),
      reqFilterOpac: z.union([z.number(), z.string()]).optional(),
      reqFilterSaturIsOn: z.boolean().optional(),
      reqFilterSatur: z.union([z.number(), z.string()]).optional(),
      reqFilterSepiaIsOn: z.boolean().optional(),
      reqFilterSepia: z.union([z.number(), z.string()]).optional(),
      objectDropShadowIsOn: z.boolean().optional(),
      objectDropShadowH: z.union([z.number(), z.string()]).optional(),
      objectDropShadowV: z.union([z.number(), z.string()]).optional(),
      objectDropShadowBlur: z.union([z.number(), z.string()]).optional(),
      objectDropShadowColor: z.string().optional(),
    }),
  ),
);

const RowStylesSchema = z.toZod<RowStyles>()(
  z.intersection(
    z.intersection(ObjStylesSchema, AddonStylesSchema),
    z.object({
      rowButtonXPadding: z.number().optional(),
      rowButtonYPadding: z.number().optional(),
      rowTitle: z.string(),
      rowTitleColor: z.string(),
      rowTitleAlign: TextAlignSchema,
      rowTitleTextSize: z.number(),
      rowText: z.string(),
      rowTextColor: z.string(),
      rowTextAlign: TextAlignSchema,
      rowTextPaddingX: z.number(),
      rowTextPaddingY: z.number(),
      rowTextTextSize: z.number(),
      rowBgColor: z.string(),
      rowBgColorIsOn: z.boolean(),
      rowBackgroundImage: z.string(),
      rowBodyMarginBottom: z.union([z.number(), z.string()]),
      rowBodyMarginSides: z.union([z.number(), z.string()]),
      rowBodyMarginTop: z.union([z.number(), z.string()]),
      rowBorderColor: z.string(),
      rowBorderIsOn: z.boolean(),
      rowBorderStyle: z.string(),
      rowBorderWidth: z.number(),
      rowOverflowIsOn: z.boolean().optional(),
      rowBorderRadiusTopLeft: z.union([z.string(), z.number()]),
      rowBorderRadiusTopRight: z.union([z.string(), z.number()]),
      rowBorderRadiusBottomRight: z.union([z.string(), z.number()]),
      rowBorderRadiusBottomLeft: z.union([z.string(), z.number()]),
      rowBorderRadiusIsPixels: z.boolean(),
      rowImageMarginTop: z.number(),
      rowImageMarginBottom: z.number(),
      rowImageWidth: z.number(),
      rowImgBorderColor: z.string(),
      rowImgBorderIsOn: z.boolean(),
      rowImgBorderStyle: z.string(),
      rowImgBorderWidth: z.number(),
      rowImgOverflowIsOn: z.boolean(),
      rowMargin: z.number(),
      rowImgBorderRadiusTopLeft: z.union([z.number(), z.string()]).optional(),
      rowImgBorderRadiusTopRight: z.union([z.number(), z.string()]).optional(),
      rowImgBorderRadiusBottomRight: z
        .union([z.number(), z.string()])
        .optional(),
      rowImgBorderRadiusBottomLeft: z
        .union([z.number(), z.string()])
        .optional(),
      rowImgBorderRadiusIsPixels: z.boolean().optional(),
      rowGradientIsOn: z.boolean().optional(),
      rowGradient: z.string().optional(),
      backgroundImage: z.string().optional(),
      backgroundColor: z.string().optional(),
      rowDropShadowIsOn: z.boolean().optional(),
      rowDropShadowH: z.union([z.number(), z.string()]).optional(),
      rowDropShadowV: z.union([z.number(), z.string()]).optional(),
      rowDropShadowBlur: z.union([z.number(), z.string()]).optional(),
      rowDropShadowColor: z.string().optional(),
    }),
  ),
);

const BarStylesSchema = z.toZod<BarStyles>()(
  z.object({
    barTextFont: z.string(),
    barTextSize: SizeSchema.optional(),
    barTextColor: ColorValueSchema.optional(),
    barTextMargin: SizeSchema.optional(),
    barTextPadding: SizeSchema.optional(),
    barBackgroundColor: ColorValueSchema.optional(),
    barMargin: SizeSchema.optional(),
    barPadding: SizeSchema.optional(),
    barPointPos: ColorValueSchema.optional(),
    barPointNeg: ColorValueSchema.optional(),
  }),
);

const ProjectStylesSchema = z.toZod<ProjectStyles>()(
  z.intersection(
    z.intersection(RowStylesSchema, BarStylesSchema),
    z.object({
      backgroundColor: z.string(),
      backPackWidth: z.union([z.number(), z.string()]).optional(),
    }),
  ),
);

// --- Recursive / Complex Objects ---

// ConditionTerm is recursive (`requireds` holds nested terms), so the `requireds`
// field is declared through a getter that references this schema.
//
// The `_ArbReqId` part of the type (`{ [K in `reqId${number}`]: string }`) is
// matched by intersecting the fixed shape with a record keyed on the
// `reqId${number}` template literal: MeanDelay condition objects carry an
// arbitrary number of `reqId1`, `reqId2`, ... string keys alongside the fixed
// fields. `z.infer` of this intersection is `{ ...fixed } & Record<`reqId${number}`, string>`,
// which is structurally identical to `ConditionTerm` (unlike `.catchall(z.string())`,
// whose inferred `[k: string]: string` index signature only satisfies `z.toZod`
// at the direct call site, not when the schema is nested in `z.array(...)`).
// At runtime the object half strips unrelated extra keys while the record half
// validates every `reqIdN` value as a string.
const ConditionTermSchema = z.toZod<ConditionTerm>()(
  z.intersection(
    z.object({
      id: z.string(),
      reqId: z.string(),
      reqPoints: z.number().optional(),
      operator: z.number().optional(),
      orRequired: z.array(z.object({ req: z.string() })),
      required: z.boolean(),
      showRequired: z.boolean(),
      type: z.enum(['id', 'or', 'points', 'pointCompare']),
      get requireds(): z.ZodType<ConditionTerm[]> {
        return z.array(ConditionTermSchema);
      },
      beforeText: z.string(),
      afterText: z.string(),
    }),
    z.record(z.templateLiteral(['reqId', z.number()]), z.string()),
  ),
);

const HasRequirementsSchema = z.toZod<HasRequirements>()(
  z.object({
    requireds: z.array(ConditionTermSchema),
  }),
);

const HasImageSchema = z.toZod<HasImage>()(
  z.object({
    image: z.string(),
    imageIsUrl: z.boolean(),
    imageLink: z.string(),
    imageSourceTooltip: z.string().optional(),
  }),
);

const ScoreSchema = z.toZod<Score>()(
  z.object({
    ...HasRequirementsSchema.shape,
    id: z.string(),
    value: z.string(),
    beforeText: z.string(),
    afterText: z.string(),
  }),
);

const ObjAddonSchema = z.toZod<ObjAddon>()(
  z.object({
    ...HasRequirementsSchema.shape,
    ...HasImageSchema.shape,
    id: z.string().optional(),
    title: z.string(),
    text: z.string(),
  }),
);

const ProjectObjSchema = z.toZod<ProjectObj>()(
  z.object({
    ...HasRequirementsSchema.shape,
    ...HasImageSchema.shape,
    id: z.string(),
    title: z.string(),
    text: z.string(),
    objectWidth: z.string().optional(),
    scores: z.array(ScoreSchema),
    addons: z.array(ObjAddonSchema),
    activateOtherChoice: z.boolean(),
    activateThisChoice: z.string(),
    deactivateOtherChoice: z.boolean(),
    deactivateThisChoice: z.string(),
    cleanACtivatedOnSelect: z.boolean(),
    groups: z.array(z.object({ id: z.string() })),
    multiplyPointtypeIsOn: z.boolean(),
    multiplyPointtypeIsId: z.boolean(),
    pointTypeToMultiply: z.string(),
    multiplyWithThis: z.union([z.number(), z.string()]),
    dividePointtypeIsOn: z.boolean(),
    pointTypeToDivide: z.string(),
    divideWithThis: z.union([z.number(), z.string()]),
    isSelectableMultiple: z.boolean(),
    isNotSelectable: z.boolean(),
    isButtonObject: z.boolean().optional(),
    isVisible: z.boolean(),
    isImageUpload: z.boolean(),
    numMultipleTimesMinus: z.union([z.number(), z.string()]),
    numMultipleTimesPluss: z.union([z.number(), z.string()]),
    multipleUseVariable: z.number(),
    isMultipleUseVariable: z.boolean().optional(),
    multipleScoreId: z.string(),
    addToAllowChoice: z.boolean(),
    numbAddToAllowChoice: z.number(),
    idOfAllowChoice: z.string(),
    isPrivateStyling: z.boolean(),
    styling: z.union([ObjStylesSchema, z.null()]),
    template: z.union([z.string(), z.number()]),
    textfieldIsOn: z.boolean().optional(),
    idOfTheTextfieldWord: z.string().optional(),
    wordChangeSelect: z.string().optional(),
    wordChangeDeselect: z.string().optional(),
    randomWeight: z.union([z.number(), z.string()]).optional(),
  }),
);

const ProjectRowSchema = z.toZod<ProjectRow>()(
  z.object({
    ...HasRequirementsSchema.shape,
    ...HasImageSchema.shape,
    id: z.string(),
    title: z.string(),
    titleText: z.string().optional(),
    objectWidth: z.string(),
    rowJustify: z.string().optional(),
    template: z.union([z.string(), z.number()]).optional(),
    width: z.boolean().optional(),
    textIsRemoved: z.boolean().optional(),
    choicesShareTemplate: z.boolean().optional(),
    deselectChoices: z.boolean().optional(),
    resultGroupId: z.string(),
    allowedChoices: z.number(),
    isInfoRow: z.boolean(),
    isButtonRow: z.boolean(),
    isResultRow: z.boolean(),
    resultShowRowTitle: z.boolean().optional(),
    buttonText: z.string().optional(),
    buttonId: z.string().optional(),
    buttonType: z.boolean().optional(),
    buttonTypeRadio: z.string().optional(),
    buttonRandom: z.boolean().optional(),
    buttonRandomNumber: z.union([z.number(), z.string()]).optional(),
    isWeightedRandom: z.boolean().optional(),
    onlyUnselectedChoices: z.boolean().optional(),
    onlyIfNoChoices: z.boolean().optional(),
    btnPointAddon: z.boolean().optional(),
    pointTypeRandom: z.string().optional(),
    randomMin: z.union([z.number(), z.string()]).optional(),
    randomMax: z.union([z.number(), z.string()]).optional(),
    objects: z.array(ProjectObjSchema),
    isPrivateStyling: z.boolean(),
    styling: RowStylesSchema.optional(),
  }),
);

// --- Project ---

export const V1ProjectSchema = z.toZod<Project>()(
  z.object({
    $projectId: z.string().optional(),
    backpack: z.array(ProjectRowSchema),
    groups: z.array(RowGroupSchema),
    pointTypes: z.array(PointTypeSchema),
    rows: z.array(ProjectRowSchema),
    styling: ProjectStylesSchema,
    variables: z.array(VariableSchema).optional(),
    words: z
      .array(z.object({ id: z.string(), replaceText: z.string() }))
      .optional(),
  }),
);
