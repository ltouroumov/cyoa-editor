/** Edits that forms hold back for a moment before they reach the project. */
export function createPendingEdits() {
  const flushes = new Set<() => void>();

  return {
    /** Returns a function that removes the entry. */
    add(flush: () => void): () => void {
      flushes.add(flush);
      return () => {
        flushes.delete(flush);
      };
    },
    flush() {
      for (const flush of flushes) flush();
    },
  };
}
