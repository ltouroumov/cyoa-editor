import { describe, expect, it } from 'vitest';

import {
  COMPONENT_CATALOG,
  addableComponents,
  attachComponent,
  detachComponent,
} from '~/lib/editor/components';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  type ComponentMap,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';

describe('addableComponents', () => {
  it('offers what fits the type', () => {
    expect(addableComponents(ObjectType.addon, {})).toEqual([
      'price',
      'requirements',
      'visibility',
    ]);
    expect(addableComponents(ObjectType.row, {})).toEqual([
      'groups',
      'backpack-view',
    ]);
    expect(addableComponents(ObjectType.page, {})).toEqual([]);
    expect(addableComponents(ObjectType.choice, {})).toHaveLength(13);
  });

  it('leaves out what is attached', () => {
    const components: ComponentMap = {};
    attachComponent(components, ComponentType.Groups);

    expect(addableComponents(ObjectType.row, components)).toEqual([
      'backpack-view',
    ]);
  });

  it('offers no second button action', () => {
    const components: ComponentMap = {};
    attachComponent(components, ComponentType.Reset);

    expect(addableComponents(ObjectType.button, components)).toEqual([
      'requirements',
      'visibility',
    ]);
  });
});

describe('COMPONENT_CATALOG', () => {
  it('builds each component with its own type and a fresh value', () => {
    for (const type of Object.values(ComponentType)) {
      const { create } = COMPONENT_CATALOG[type];
      expect(create().type).toBe(type);
      expect(create()).not.toBe(create());
    }
  });
});

describe('attaching and detaching', () => {
  it('keeps an attached component, and removes it', () => {
    const components: ComponentMap = {
      'draw-weight': { type: ComponentType.DrawWeight, weight: 5 },
    };
    attachComponent(components, ComponentType.DrawWeight);
    expect(components['draw-weight']?.weight).toBe(5);

    detachComponent(components, ComponentType.DrawWeight);
    expect(components).toEqual({});
  });

  it('does not remove a fixed component', () => {
    const components: ComponentMap = {
      'selection-mode': { type: ComponentType.SelectionMode, mode: 'manual' },
    };
    detachComponent(components, ComponentType.SelectionMode);

    expect(components['selection-mode']?.mode).toBe('manual');
  });
});
