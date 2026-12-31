import 'fake-indexeddb/auto';

import { createPinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { useDraft } from '~/composables/editor/draft/useDraft';
import { useSaveDraft } from '~/composables/editor/draft/useSaveDraft';
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectSession } from '~/composables/editor/useProjectSession';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { DexieProvider } from '~/composables/shared/useDexie';
import * as library from '~/lib/editor/library';
import { AppDb } from '~/lib/shared/db';

let db: AppDb;
let editor: ReturnType<typeof start>;
type Notice = { severity: string; summary: string; life?: number };
const toasts: Notice[] = [];

// Nothing is drawn: the forms only need to be mounted and unmounted.
const { createApp } = vue.createRenderer<object, object>({
  patchProp() {},
  insert() {},
  remove() {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
});

/** The editor's stores, with a form on the first page while `showForm`. */
function start() {
  const showForm = vue.ref(false);
  let draft!: vue.Ref<{ name: string }>;
  let picked!: vue.Ref<{ name: string }>;
  const Form = vue.defineComponent(() => {
    const $project = useProjectStore();
    draft = useDraft<any>(
      () => $project.objects.get('@default'),
      (value) => $project.objects.set('@default', value),
    );
    // Like a picked image: it counts only once committed.
    picked = useSaveDraft<{ name: string }>(
      () => ({ name: ($project.objects.get('@default') as any).name }),
      () => {},
    ).draft;
    return () => null;
  });
  let stores!: {
    editor: ReturnType<typeof useEditorStore>;
    session: ReturnType<typeof useProjectSession>;
    project: ReturnType<typeof useProjectStore>;
    library: ReturnType<typeof useEditorLibrary>;
    autoSave: ReturnType<typeof useEditorAutoSave>;
  };
  const app = createApp({
    setup() {
      stores = {
        editor: useEditorStore(),
        session: useProjectSession(),
        project: useProjectStore(),
        library: useEditorLibrary(),
        autoSave: useEditorAutoSave(),
      };
      return () => (showForm.value ? vue.h(Form) : null);
    },
  });
  app.use(createPinia());
  app.provide(DexieProvider, db);
  app.mount({});
  return {
    ...stores,
    showForm,
    pick: (name: string) => {
      picked.value.name = name;
    },
    picked: () => picked.value.name,
    type: (name: string) => {
      draft.value.name = name;
    },
    stop() {
      stores.session.close();
      app.unmount();
    },
  };
}

// Not undone: the stores have timers that outlive a test.
beforeAll(() => {
  for (const name of [
    'computed',
    'inject',
    'nextTick',
    'onUnmounted',
    'ref',
    'watch',
  ] as const) {
    vi.stubGlobal(name, vue[name]);
  }
  vi.stubGlobal('window', {
    setTimeout,
    clearTimeout,
    location: { hash: '' },
  });
  vi.stubGlobal('useToast', () => ({
    add: (notice: Notice) => toasts.push(notice),
    remove() {},
  }));
  vi.stubGlobal('useConfirm', () => ({ close() {} }));
});
beforeEach(() => {
  toasts.length = 0;
  db = new AppDb();
  editor = start();
});
afterEach(async () => {
  editor.stop();
  vi.restoreAllMocks();
  // The next project gets the same id, so its lock has to be free.
  await vi.waitFor(async () =>
    expect((await navigator.locks.query()).held).toEqual([]),
  );
  await db.delete();
});

const pageName = () => editor.project.objects.get('@default')!.name;

/** Asks for the role as another tab does; gives the answers. */
function askAsOtherTab(projectId: number) {
  const channel = new BroadcastChannel(`cyoa-editor:project:${projectId}`);
  const answers: string[] = [];
  channel.onmessage = ({ data }: MessageEvent<{ type: string }>) => {
    answers.push(data.type);
  };
  channel.postMessage({
    type: 'request',
    id: 'other',
    expires: Date.now() + 5000,
  });
  return { answers, close: () => channel.close() };
}

/** Holds the project's lock as another tab does; gives its release. */
function holdAsOtherTab(projectId: number, options: LockOptions = {}) {
  return new Promise<() => void>((held) => {
    navigator.locks
      .request(
        `cyoa-editor:project:${projectId}`,
        options,
        () => new Promise<void>((release) => held(release)),
      )
      .catch(() => {});
  });
}

it('keeps an edit whose form closes during a handover that fails', async () => {
  const id = await library.createProject(db, 'A');
  await editor.session.open(id);
  editor.showForm.value = true;
  await vue.nextTick();
  editor.project.markDirty();

  vi.spyOn(console, 'error').mockImplementation(() => {});
  let fail!: () => void;
  vi.spyOn(library, 'saveVersion').mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        fail = () => reject(new Error('full'));
      }),
  );
  const other = askAsOtherTab(id);
  await vi.waitFor(() => expect(library.saveVersion).toHaveBeenCalled());
  expect(editor.editor.readOnly).toBe(true);
  editor.type('typed late');
  await vue.nextTick();
  editor.showForm.value = false;
  await vue.nextTick();
  fail();
  await vi.waitFor(() => expect(other.answers).toContain('refused'));
  other.close();

  expect(editor.editor.readOnly).toBe(false);
  expect(pageName()).toBe('typed late');
});

it('does not let an opening that was left replace the next one', async () => {
  const first = await library.createProject(db, 'first');
  const second = await library.createProject(db, 'second');
  const open = library.openProject;
  const slow: PromiseWithResolvers<void> = Promise.withResolvers();
  vi.spyOn(library, 'openProject').mockImplementation(async (...args) => {
    if (args[1] === first) await slow.promise;
    return open(...args);
  });

  const opening = editor.session.open(first);
  await vi.waitFor(() => expect(library.openProject).toHaveBeenCalled());
  editor.session.close();
  await editor.session.open(second);
  expect(editor.editor.project?.name).toBe('second');
  slow.resolve();
  await opening;
  expect(editor.editor.project?.name).toBe('second');
});

it('does not let a reader write the project details', async () => {
  const id = await library.createProject(db, 'A');
  let release!: () => void;
  await new Promise<void>((held) => {
    void navigator.locks.request(`cyoa-editor:project:${id}`, () => {
      held();
      return new Promise<void>((resolve) => (release = resolve));
    });
  });
  await editor.session.open(id);
  expect(editor.editor.role).toBe('reader');
  await expect(
    editor.library.saveDetails(id, { name: 'B', tags: [] }),
  ).rejects.toThrow(library.LibraryError);
  expect((await db.editor_projects.get(id))!.name).toBe('A');

  // Another project is not concerned.
  const other = await library.createProject(db, 'C');
  await editor.library.saveDetails(other, { name: 'D', tags: [] });
  expect((await db.editor_projects.get(other))!.name).toBe('D');
  editor.session.close();
  release();
});

it('does not save when the role is lost just before', async () => {
  await editor.session.open(await library.createProject(db, 'A'));
  const save = vi.spyOn(library, 'saveVersion');
  const saving = editor.library.saveProject({ manual: true });
  editor.editor.role = 'reader';
  await saving;
  expect(save).not.toHaveBeenCalled();
});

it('refuses the save of a tab that lost its role without noticing', async () => {
  const id = await library.createProject(db, 'A');
  await editor.session.open(id);
  const stale = await library.openProject(db, id);
  // Promoted: this tab loads the project again and claims it.
  const other = askAsOtherTab(id);
  await vi.waitFor(() => expect(other.answers).toContain('saved'));
  let release!: () => void;
  await new Promise<void>((held) => {
    void navigator.locks.request(
      `cyoa-editor:project:${id}`,
      { steal: true },
      () => {
        held();
        return new Promise<void>((resolve) => (release = resolve));
      },
    );
  });
  release();
  other.close();
  await vi.waitFor(() => expect(editor.editor.role).toBe('writer'));
  expect(toasts.map(({ summary }) => summary)).toContain(
    'The other tab stopped editing. You are now editing.',
  );
  await expect(
    library.saveVersion(db, stale.version, stale.data),
  ).rejects.toThrow(library.StaleSaveError);
});

it('does not claim the project once it was forced out while loading', async () => {
  const id = await library.createProject(db, 'A');
  const closeWriter = await holdAsOtherTab(id);
  await editor.session.open(id);
  expect(editor.editor.role).toBe('reader');

  const open = library.openProject;
  const hang: PromiseWithResolvers<void> = Promise.withResolvers();
  const claims: Promise<unknown>[] = [];
  const spy = vi.spyOn(library, 'openProject').mockImplementation((...args) => {
    if (!args[2]?.claim) return open(...args);
    const claiming = hang.promise.then(() => open(...args));
    claims.push(claiming);
    return claiming;
  });
  closeWriter();
  await vi.waitFor(() => expect(claims).toHaveLength(1));

  const closeOther = await holdAsOtherTab(id, { steal: true });
  const other = await open(db, id, { write: true, claim: () => true });
  hang.resolve();
  await Promise.allSettled(claims);
  await expect(
    library.saveVersion(db, other.version, other.data),
  ).resolves.toBeDefined();
  expect(editor.editor.role).toBe('reader');

  spy.mockRestore();
  editor.session.close();
  closeOther();
});

it('keeps the notices about lost work until they are dismissed', async () => {
  const id = await library.createProject(db, 'A');
  await editor.session.open(id);
  const warnings = () => toasts.filter(({ severity }) => severity === 'warn');

  // Another tab changed the project, so the save is refused.
  await library.openProject(db, id, { write: true, claim: () => true });
  editor.project.markDirty();
  await editor.autoSave.flush();
  expect(warnings()).toHaveLength(1);
  await vi.waitFor(() => expect(editor.editor.role).toBe('writer'));

  const closeOther = await holdAsOtherTab(id, { steal: true });
  await vi.waitFor(() => expect(warnings()).toHaveLength(2));

  await db.editor_projects.update(id, { deleted: true });
  await vi.waitFor(() => expect(warnings()).toHaveLength(3));
  closeOther();

  expect(warnings().map(({ summary }) => summary)).toEqual([
    'This project changed somewhere else. Unsaved changes here were discarded.',
    'Another tab took over editing. Unsaved changes here were lost.',
    'This project was deleted.',
  ]);
  for (const warning of warnings()) expect(warning.life).toBeUndefined();
});

it('keeps an uncommitted pick in a reader until the stored value changes', async () => {
  await editor.session.open(await library.createProject(db, 'A'));
  editor.showForm.value = true;
  await vue.nextTick();
  editor.editor.role = 'reader';
  editor.pick('picked');
  const reload = async (name?: string) => {
    const page = editor.project.objects.get('@default') as any;
    editor.project.objects.set('@default', {
      ...page,
      name: name ?? page.name,
    });
    await vue.nextTick();
  };

  await reload();
  expect(editor.picked()).toBe('picked');
  await reload('from the writer');
  expect(editor.picked()).toBe('from the writer');
});
