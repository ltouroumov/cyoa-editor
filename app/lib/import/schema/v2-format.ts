import { z } from 'zod';

import type { NavigationEntry, Project } from '~/lib/types/v2';
import { EntityType } from '~/lib/types/v2/base';
import type { CompareOp, ConditionTerm } from '~/lib/types/v2/condition';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';
import {
  ConditionMode,
  ConditionType,
} from '~/lib/types/v2/objects/components/condition';
import { ScoreType } from '~/lib/types/v2/score';
import { type AnyStyle, StyleTarget, StyleType } from '~/lib/types/v2/styles';

export const V2SchemaId = 'https://cyoa.ltouroumov.ch/.schema/v2.json';

/** What a V2 file carries besides the project itself. */
export const V2FileSchema = z.object({
  $schema: z.literal(V2SchemaId),
  $project: z.object({
    name: z.string(),
    author: z.string().optional(),
    version: z.string().optional(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    id: z.uuid().optional(),
    revision: z.number().int().positive().optional(),
    savedAt: z.iso.datetime().optional(),
  }),
});

// --- Conditions and switches ---

const ValueRefSchema = z.union([
  z.number(),
  z.object({ score: z.string() }),
  z.object({ count: z.string() }),
]);
const CompareOpSchema = z.enum([
  '>',
  '>=',
  '==',
  '!=',
  '<=',
  '<',
] satisfies CompareOp[]);

const compareShape = {
  compare: z.tuple([ValueRefSchema, CompareOpSchema, ValueRefSchema]),
};

const ConditionTermSchema: z.ZodType<ConditionTerm> = z.lazy(() =>
  z.union([
    z.object({ allOf: z.array(ConditionTermSchema) }),
    z.object({ anyOf: z.array(ConditionTermSchema) }),
    z.object({ always: z.literal(true) }),
    z.object({ isSelected: z.string() }),
    z.object({ isNotSelected: z.string() }),
    z.object(compareShape),
    z.object({ isSet: z.string() }),
    z.object({ not: ConditionTermSchema }),
    z.object({
      if: ConditionTermSchema,
      then: ConditionTermSchema,
      else: ConditionTermSchema.optional(),
    }),
  ]),
);

// The switch form comes first: a plain object value would swallow it.
const switchOf = <T extends z.ZodType>(value: T) =>
  z.union([
    z.object({
      default: value,
      cases: z.array(
        z.object({ id: z.string(), when: ConditionTermSchema, value }),
      ),
    }),
    value,
  ]);

// --- Navigation ---

const NavigationEntrySchema: z.ZodType<NavigationEntry> = z.lazy(() =>
  z.object({
    id: z.string(),
    label: z.string().optional(),
    page: z.string().optional(),
    children: z.array(NavigationEntrySchema).optional(),
  }),
);

// --- Scores ---

const ScoreLineSchema = z.object({
  scoreId: z.string(),
  type: z.enum(ScoreType),
  value: z.number(),
  beforeText: z.string().optional(),
  afterText: z.string().optional(),
});

const ObjectScoreSchema = z.object({
  id: z.string(),
  line: switchOf(ScoreLineSchema.nullable()),
  hidden: z.boolean().optional(),
});

const ProjectScoreSchema = z.object({
  id: z.string(),
  title: z.string(),
  unit: z.string(),
  beforeText: z.string().optional(),
  defaultValue: switchOf(z.number()),
  minValue: z.number().optional(),
  sign: z.enum(['natural', 'inverted']).optional(),
  styles: z.array(z.string()).optional(),
  icon: z
    .object({
      imageId: z.string(),
      width: z.string().optional(),
      height: z.string().optional(),
      placement: z.enum(['start', 'end', 'beforeValue', 'afterValue']),
    })
    .optional(),
  activeWhen: ConditionTermSchema.optional(),
});

// --- Components ---

const component = <T extends ComponentType, S extends z.ZodRawShape>(
  type: T,
  shape: S,
) => z.object({ type: z.literal(type), ...shape });

const RequirementSchema = z.object({
  id: z.string(),
  type: z.enum(ConditionType),
  mode: z.enum(ConditionMode),
  terms: z.array(
    z.union([
      z.object({ isSelected: z.string() }),
      z.object({ isSet: z.string() }),
      z.object(compareShape),
    ]),
  ),
  activeWhen: ConditionTermSchema.optional(),
  hidden: z.boolean().optional(),
  beforeText: z.string().optional(),
  afterText: z.string().optional(),
  termText: z.string().optional(),
});

const stringList = z.array(z.string());

const ComponentMapSchema = z
  .object({
    [ComponentType.Scores]: component(ComponentType.Scores, {
      scores: z.array(ObjectScoreSchema),
    }),
    [ComponentType.Visibility]: component(ComponentType.Visibility, {
      condition: ConditionTermSchema,
    }),
    [ComponentType.Requirements]: component(ComponentType.Requirements, {
      requirements: z.array(RequirementSchema),
      mode: z.enum(ConditionMode),
    }),
    [ComponentType.MultiSelect]: component(ComponentType.MultiSelect, {
      minAmount: z.number().optional(),
      maxAmount: z.number().optional(),
      counterScoreId: z.string().optional(),
    }),
    [ComponentType.DisplayOnly]: component(ComponentType.DisplayOnly, {}),
    [ComponentType.ImageUpload]: component(ComponentType.ImageUpload, {}),
    [ComponentType.DrawWeight]: component(ComponentType.DrawWeight, {
      weight: z.number(),
    }),
    [ComponentType.Groups]: component(ComponentType.Groups, {
      groupIds: stringList,
    }),
    [ComponentType.Grants]: component(ComponentType.Grants, {
      targets: stringList,
    }),
    [ComponentType.Granted]: component(ComponentType.Granted, {
      when: ConditionTermSchema,
    }),
    [ComponentType.Excludes]: component(ComponentType.Excludes, {
      targets: stringList,
    }),
    [ComponentType.AdjustLimit]: component(ComponentType.AdjustLimit, {
      limits: z.array(z.object({ rowId: z.string(), add: z.number() })),
    }),
    [ComponentType.MultiplyScore]: component(ComponentType.MultiplyScore, {
      factors: z.array(
        z.object({
          scoreId: z.string(),
          op: z.enum(['multiply', 'divide']),
          by: z.union([z.number(), z.object({ score: z.string() })]),
        }),
      ),
    }),
    [ComponentType.BackpackView]: component(ComponentType.BackpackView, {
      groupIds: stringList.optional(),
      ungrouped: z.boolean().optional(),
      showRowTitles: z.boolean().optional(),
      showScores: z.boolean().optional(),
      hideWhenEmpty: z.boolean().optional(),
    }),
    [ComponentType.Draw]: component(ComponentType.Draw, {
      count: z.number(),
      weighted: z.boolean().optional(),
      rows: stringList.optional(),
    }),
    [ComponentType.RollScore]: component(ComponentType.RollScore, {
      scoreId: z.string(),
      min: z.number(),
      max: z.number(),
    }),
    [ComponentType.Toggle]: component(ComponentType.Toggle, {
      variableId: z.string(),
    }),
    [ComponentType.Reset]: component(ComponentType.Reset, {}),
    [ComponentType.SelectionMode]: component(ComponentType.SelectionMode, {
      mode: z.enum(['auto', 'manual']),
    }),
  })
  .partial();

// --- Objects ---

const HeaderSchema = z.object({
  // The editor creates headers before they have a title.
  title: z.string().default(''),
  layout: z.enum(['top', 'left', 'right', 'bottom']).optional(),
  image: z.string().optional(),
  text: z.string().optional(),
});
const RowHeaderSchema = HeaderSchema.extend({
  isExtended: z.boolean().optional(),
});

const objectShape = {
  id: z.string(),
  name: z.string(),
  styles: stringList.optional(),
};

const withComponents = <T extends ObjectType>(type: T) =>
  z.object({
    ...objectShape,
    type: z.literal(type),
    header: HeaderSchema,
    components: ComponentMapSchema,
  });

const ObjectSchema = z.discriminatedUnion('type', [
  z.object({
    ...objectShape,
    type: z.literal(ObjectType.page),
    pageType: z.enum(['main', 'special', 'backpack']),
    requirements: z.object({
      display: ConditionTermSchema.optional(),
      choices: ConditionTermSchema.optional(),
    }),
  }),
  z.object({
    ...objectShape,
    type: z.literal(ObjectType.row),
    header: RowHeaderSchema.optional(),
    layout: z.object({
      itemAlign: z.enum([
        'left',
        'center',
        'right',
        'space-around',
        'space-between',
      ]),
      itemWidth: z.number(),
      uniformItems: z.boolean().optional(),
      hideItemText: z.boolean().optional(),
    }),
    requirements: z.object({
      display: ConditionTermSchema.optional(),
      choices: ConditionTermSchema.optional(),
      allowedChoices: switchOf(z.union([z.boolean(), z.number()])).optional(),
    }),
    components: ComponentMapSchema,
  }),
  withComponents(ObjectType.choice),
  withComponents(ObjectType.addon),
  withComponents(ObjectType.button),
]);

// --- Styles, media, clipboard ---

// The settings of each rule are read defensively, so only its identity is
// checked here.
const StyleIdentitySchema = z.looseObject({
  id: z.string(),
  type: z.enum(StyleType),
  target: z.enum(StyleTarget),
  name: z.string().optional(),
  comment: z.string().optional(),
});
const StyleSchema = z.custom<AnyStyle>(
  (value) => StyleIdentitySchema.safeParse(value).success,
);

const ImageSchema = z.object({
  id: z.string(),
  isRemote: z.boolean(),
  data: z.string(),
  metadata: z.object({
    title: z.string().optional(),
    author: z.string().optional(),
    source: z.string().optional(),
  }),
});

const ClipboardItemSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(EntityType.Object),
    id: z.string(),
    data: ObjectSchema,
    from: z.string().optional(),
  }),
  z.object({
    type: z.literal(EntityType.Score),
    id: z.string(),
    data: ProjectScoreSchema,
  }),
  z.object({
    type: z.literal(EntityType.Image),
    id: z.string(),
    data: ImageSchema,
  }),
  z.object({
    type: z.literal(EntityType.Style),
    id: z.string(),
    data: StyleSchema,
  }),
]);

// --- Project ---

const dictionary = <T extends z.ZodType>(value: T) =>
  z.record(z.string(), value);

const named = z.object({ id: z.string(), name: z.string() });

const ProjectSchema = z.object({
  formatVersion: z.literal(2),
  content: z.object({
    objects: dictionary(ObjectSchema),
    children: dictionary(
      z.array(
        z.object({
          id: z.string(),
          layout: z.object({ width: z.number().optional() }).optional(),
        }),
      ),
    ),
    scores: dictionary(ProjectScoreSchema),
    groups: dictionary(named),
    variables: dictionary(named.extend({ default: z.boolean() })),
    words: dictionary(named.extend({ value: switchOf(z.string()) })),
  }),
  config: z.object({
    pages: z.object({
      start: z.string(),
      navigation: z.array(NavigationEntrySchema),
    }),
    backpack: z.object({
      tabs: z.array(
        z.object({ page: z.string(), label: z.string().optional() }),
      ),
      width: z.number().optional(),
    }),
  }),
  styles: z.object({
    rules: dictionary(StyleSchema),
    defaults: z.partialRecord(z.enum(StyleTarget), z.string()),
  }),
  media: z.object({ images: dictionary(ImageSchema) }),
  clipboard: z.array(ClipboardItemSchema),
});

// `z.toZod` cannot compare the nested switches, so the schema is checked
// against the type by requiring both ways of assignment, with every optional
// field made required: a field missing on either side breaks one of them.
type Complete<T> = T extends object ? { [K in keyof T]-?: Complete<T[K]> } : T;
type Matches<A, B> = [Complete<A>] extends [Complete<B>]
  ? [Complete<B>] extends [Complete<A>]
    ? true
    : false
  : false;
const schemaMatchesType: Matches<
  Project,
  z.output<typeof ProjectSchema>
> = true;

// Checked for validity only: callers keep their own data, so that nothing the
// schema does not know about is stripped.
export const V2ProjectSchema: z.ZodType<Project> = schemaMatchesType
  ? (ProjectSchema as z.ZodType<Project>)
  : z.never();
