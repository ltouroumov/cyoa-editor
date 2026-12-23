import { describe, expect, it } from 'vitest';

import { resolveRowDeselectIds } from './rowDeselect';

import type {
  ConditionTerm,
  ProjectObj,
  ProjectRow,
} from '~/composables/project/types/v1';

const term = (over: Partial<ConditionTerm>): ConditionTerm =>
  ({
    id: 't',
    reqId: '',
    reqId1: '',
    reqId2: '',
    reqId3: '',
    orRequired: [],
    required: true,
    showRequired: false,
    type: 'id',
    requireds: [],
    beforeText: '',
    afterText: '',
    ...over,
  }) as ConditionTerm;

const obj = (id: string): ProjectObj => ({ id }) as ProjectObj;

const row = (
  id: string,
  objects: ProjectObj[],
  over: Partial<ProjectRow> = {},
): ProjectRow => ({ id, requireds: [], objects, ...over }) as ProjectRow;

const gated = (id: string, objects: ProjectObj[]): ProjectRow =>
  row(id, objects, {
    deselectChoices: true,
    requireds: [term({ type: 'id', required: true, reqId: 'gate' })],
  });

describe('resolveRowDeselectIds', () => {
  it("drops a row's selected choices once its own requireds fail", () => {
    const r = gated('r1', [obj('a'), obj('b')]);
    expect(resolveRowDeselectIds([r], ['a', 'b'], {})).toEqual(['a', 'b']);
  });

  it('keeps choices selected while the row requireds still hold', () => {
    const r = gated('r1', [obj('a'), obj('b')]);
    expect(resolveRowDeselectIds([r], ['a', 'b', 'gate'], {})).toEqual([]);
  });

  it('does not prune a row without deselectChoices set, even if ineligible', () => {
    const r = row('r1', [obj('a'), obj('b')], {
      requireds: [term({ type: 'id', required: true, reqId: 'gate' })],
    });
    expect(resolveRowDeselectIds([r], ['a', 'b'], {})).toEqual([]);
  });

  it('only returns ids that are actually selected', () => {
    const r = gated('r1', [obj('a'), obj('b')]);
    expect(resolveRowDeselectIds([r], ['a'], {})).toEqual(['a']);
  });

  it('composes across a fixed-point loop for the transitive case', () => {
    // Row r1 (deselectChoices) is gated on 'gate'; choice 'b1' elsewhere
    // requires 'a1' (r1's own choice). Dropping 'gate' should, over
    // successive passes (mirroring clearIncompatibleChoices's loop), drop
    // both 'a1' (r1's own prune) and then 'b1' (an ordinary object-requireds
    // prune, exercised separately in conditions.test.ts / project.ts).
    const r1 = gated('r1', [obj('a1')]);
    let sel = ['a1', 'b1'];

    const dropped1 = resolveRowDeselectIds([r1], sel, {});
    expect(dropped1).toEqual(['a1']);
    sel = sel.filter((id) => !dropped1.includes(id));

    // 'a1' is gone; a second pass over the (now stable) row set finds
    // nothing further to drop from r1 itself — any knock-on effect on 'b1'
    // is the object-requireds prune's job, not this function's.
    expect(resolveRowDeselectIds([r1], sel, {})).toEqual([]);
  });
});
