import { describe, expect, it } from 'vitest';

import {
  resolveObjectTemplate,
  resolveObjectWidth,
  rowItemAlign,
  rowJustifyClass,
} from './rowLayout';

import type { ProjectObj, ProjectRow } from '~/composables/project/types/v1';

const row = (over: Partial<ProjectRow>): ProjectRow =>
  ({ objectWidth: 'col-md-4', ...over }) as ProjectRow;

const obj = (over: Partial<ProjectObj>): ProjectObj =>
  ({ ...over }) as ProjectObj;

describe('rowJustifyClass', () => {
  it.each([
    ['start', 'justify-start'],
    ['center', 'justify-center'],
    ['end', 'justify-end'],
    ['space-around', 'justify-around'],
    ['space-between', 'justify-between'],
    [undefined, 'justify-start'],
  ])('maps %s to %s', (value, expected) => {
    expect(rowJustifyClass(value)).toBe(expected);
  });
});

describe('rowItemAlign', () => {
  it.each([
    ['start', 'left'],
    ['center', 'center'],
    ['end', 'right'],
    ['space-between', 'left'],
    [undefined, 'left'],
  ])('maps %s to %s', (value, expected) => {
    expect(rowItemAlign(value)).toBe(expected);
  });
});

describe('choicesShareTemplate', () => {
  const shared = row({ choicesShareTemplate: true });

  it('forces the image-top template', () => {
    expect(resolveObjectTemplate(shared)).toBe('1');
  });

  it('leaves the choice template alone when not shared', () => {
    expect(resolveObjectTemplate(row({}))).toBeUndefined();
  });

  it('uses the row width over the choice width', () => {
    expect(resolveObjectWidth(obj({ objectWidth: 'col-12' }), shared)).toBe(
      'col-md-4',
    );
  });

  it('lets a choice width override the row width when not shared', () => {
    expect(resolveObjectWidth(obj({ objectWidth: 'col-12' }), row({}))).toBe(
      'col-12',
    );
  });

  it('falls back to the row width when the choice has none', () => {
    expect(resolveObjectWidth(obj({ objectWidth: '' }), row({}))).toBe(
      'col-md-4',
    );
  });
});
