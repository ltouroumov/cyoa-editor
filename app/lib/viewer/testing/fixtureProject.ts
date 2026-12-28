/** A small V1 project for tests, covering the choice functions. */
import type { ProjectFile, ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { ProjectLookup } from '~/lib/types/viewer/selection';
import {
  indexObjects,
  indexPointTypes,
  indexRows,
  mapObjectRows,
} from '~/lib/viewer/projectIndex';

const obj = (id: string, extra: object = {}) =>
  ({
    id,
    title: id.toUpperCase(),
    text: '',
    requireds: [],
    scores: [],
    addons: [],
    groups: [],
    ...extra,
  }) as unknown as ProjectObj;

const row = (id: string, objects: ProjectObj[], extra: object = {}) =>
  ({
    id,
    title: id,
    requireds: [],
    resultGroupId: '',
    allowedChoices: 0,
    objects,
    ...extra,
  }) as unknown as ProjectRow;

const score = (id: string, value: string) => ({ id, value, requireds: [] });

export const makeProject = (): ProjectFile =>
  ({
    projectName: 'Fixture',
    projectHash: 'hash',
    projectId: 'fixture',
    data: {
      pointTypes: [
        { id: 'p', startingSum: 10, activatedId: '' },
        {
          id: 'q',
          startingSum: 5,
          activatedId: '',
          belowZeroNotAllowed: true,
        },
      ],
      groups: [],
      backpack: [row('bp', [], { title: 'Result', resultGroupId: 'g' })],
      rows: [
        row(
          'r1',
          [
            obj('a'),
            obj('b'),
            obj('e', {
              requireds: [
                { type: 'id', required: true, reqId: 'a', requireds: [] },
              ],
            }),
            obj('f', {
              activateOtherChoice: true,
              activateThisChoice: 'b',
            }),
            obj('g', {
              deactivateOtherChoice: true,
              deactivateThisChoice: 'a',
            }),
            obj('h', { scores: [score('q', '20')] }),
            obj('k', { cleanACtivatedOnSelect: true }),
            obj('m', {
              isSelectableMultiple: true,
              numMultipleTimesPluss: '3',
              numMultipleTimesMinus: '0',
              scores: [score('p', '1')],
            }),
          ],
          { resultGroupId: 'g' },
        ),
        row('r2', [obj('c'), obj('d')], { allowedChoices: 1 }),
      ],
    },
  }) as unknown as ProjectFile;

export const makeLookup = ({ data }: ProjectFile): ProjectLookup => ({
  rows: data.rows,
  groups: data.groups,
  pointTypes: data.pointTypes,
  getObject: (id) => indexObjects(data.rows)[id],
  getRow: (id) => indexRows(data.rows)[id],
  getObjectRow: (id) => mapObjectRows(data.rows)[id],
  getPointType: (id) => indexPointTypes(data.pointTypes)[id],
});
