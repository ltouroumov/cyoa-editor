/** What the IDs written in a V1 condition mean in the converted project. */
export interface V1Refs {
  /** Unknown IDs come back unchanged. */
  choice(id: string): string;
  /** `undefined` when there is no such point type. */
  score(id: string): string | undefined;
  /** `undefined` when the ID does not name a variable. */
  variable(id: string): string | undefined;
}

export const rawRefs: V1Refs = {
  choice: (id) => id,
  score: (id) => id,
  variable: () => undefined,
};
