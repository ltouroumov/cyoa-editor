import { concat } from 'ramda';

import type { LibraryData } from '~/lib/types/viewer/library';

type Fetch = <T>(url: string) => Promise<T>;

/** Reads the configured project list and any remote lists it names. */
export async function fetchLibrary(
  baseURL: string,
  fetch: Fetch,
): Promise<LibraryData> {
  // Fetch the local project list
  const library = await fetch<LibraryData>(
    `${baseURL}config/viewer/projects.json`,
  );

  // Fetch the remote project list
  if (library.remote) {
    const remote = await fetch<LibraryData>(library.remote);
    library.items = concat(library.items, remote.items);
  }

  // Fetch the remote project lists
  for (const remoteUrl of library.remotes || []) {
    const remote = await fetch<LibraryData>(remoteUrl);
    library.items = concat(library.items, remote.items);
  }

  return library;
}
