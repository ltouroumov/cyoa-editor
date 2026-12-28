/** The fixture project plus choices that count in a point type. */
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

const obj = (id: string, extra: object = {}) =>
  ({
    id,
    title: id.toUpperCase(),
    requireds: [],
    scores: [],
    addons: [],
    groups: [],
    ...extra,
  }) as unknown as ProjectObj;

const counter = (id: string, extra: object = {}) =>
  obj(id, {
    isSelectableMultiple: true,
    multipleScoreId: 'c',
    numMultipleTimesMinus: '0',
    numMultipleTimesPluss: '3',
    scores: [{ id: 'p', value: '1', requireds: [] }],
    ...extra,
  });

export const makeCounterProject = ({ start = 0, min = '0' } = {}) => {
  const project = makeProject();
  project.data.pointTypes.push({
    id: 'c',
    startingSum: start,
    activatedId: '',
  } as (typeof project.data.pointTypes)[number]);
  project.data.rows.push({
    id: 'counters',
    title: 'Counters',
    requireds: [],
    resultGroupId: '',
    allowedChoices: 0,
    objects: [
      counter('x', { numMultipleTimesMinus: min }),
      counter('y'),
      counter('own', { isMultipleUseVariable: true }),
      counter('lost', { multipleScoreId: 'nope' }),
      // Names the currency it is paid in, as choices left in this mode do
      counter('paid', {
        multipleScoreId: 'p',
        scores: [{ id: 'p', value: '5', requireds: [] }],
      }),
      obj('need', {
        requireds: [
          {
            type: 'points',
            required: true,
            reqId: 'c',
            reqPoints: 2,
            operator: 2,
            requireds: [],
          },
        ],
      }),
    ],
  } as unknown as ProjectRow);
  return project;
};
