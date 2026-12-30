import { describe, expect, it, vi } from 'vitest';

import { createPendingEdits } from '~/lib/editor/pendingEdits';

describe('pending edits', () => {
  it('flushes what is registered, and not what was removed', () => {
    const edits = createPendingEdits();
    const kept = vi.fn();
    const removed = vi.fn();
    edits.add(kept);
    edits.add(removed)();
    edits.flush();
    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });
});
