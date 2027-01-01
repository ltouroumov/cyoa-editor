import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { pendingEdits } from '~/composables/editor/draft/useDraft';
import { useProjectSearch } from '~/composables/editor/useProjectSearch';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { DefaultProject } from '~/lib/editor/defaults';

beforeAll(() => {
  for (const name of [
    'ref',
    'shallowRef',
    'computed',
    'watch',
    'toRaw',
    'onScopeDispose',
  ] as const) {
    vi.stubGlobal(name, vue[name]);
  }
});

const { nextTick, ref, effectScope } = vue;

function fakeWorker() {
  const listeners: Record<string, (event: any) => void> = {};
  const worker = {
    sent: [] as any[],
    terminated: false,
    // A real worker refuses what cannot be cloned.
    postMessage: (message: unknown) => {
      worker.sent.push(structuredClone(message));
    },
    terminate: () => {
      worker.terminated = true;
    },
    addEventListener: (type: string, listener: (event: any) => void) => {
      listeners[type] = listener;
    },
    reply: (data: unknown) => listeners.message!({ data }),
    of: (type: string) => worker.sent.filter((m) => m.type === type),
  };
  return worker;
}

let scope: vue.EffectScope;
let workers: ReturnType<typeof fakeWorker>[];

beforeEach(() => {
  setActivePinia(createPinia());
  scope = effectScope();
  workers = [];
});
afterEach(() => scope.stop());

function setup() {
  const store = useProjectStore();
  store.importData(structuredClone(DefaultProject));
  const open = ref(false);
  const query = ref('');
  const search = scope.run(() =>
    useProjectSearch(open, query, () => {
      workers.push(fakeWorker());
      return workers.at(-1) as any;
    }),
  )!;
  const set = async (isOpen: boolean, text = query.value) => {
    open.value = isOpen;
    query.value = text;
    await nextTick();
    await nextTick();
  };
  return { store, search, set };
}

const found = { names: [], nameCount: 0, text: [], textCount: 0 };

it('does nothing until opened', async () => {
  const { set } = setup();
  await set(false, 'sword');
  expect(workers).toHaveLength(0);
});

it('loads once and reuses it', async () => {
  const { store, set } = setup();
  await set(true);
  await set(false);
  await set(true);
  expect(workers[0]!.of('load')).toHaveLength(1);

  await set(false);
  store.markDirty();
  await set(true);
  expect(workers[0]!.of('load')).toHaveLength(2);
});

it('finds an edit that a form still holds', async () => {
  const { store, set } = setup();
  const remove = pendingEdits.add(() => {
    store.objects.set('@default', {
      ...store.getObject('@default')!,
      name: 'Zebra',
    });
    store.markDirty();
  });

  await set(true);
  remove();

  const load = workers[0]!.of('load').at(-1);
  expect(load.entries.map((e: any) => e.label)).toContain('Zebra');
});

it('refreshes when the project is replaced while open', async () => {
  const { store, search, set } = setup();
  await set(true, 'a');
  const worker = workers[0]!;
  worker.reply({
    type: 'results',
    requestId: worker.of('search').at(-1).requestId,
    results: found,
  });
  expect(search.results.value).toEqual(found);

  store.importData(structuredClone(DefaultProject));
  await nextTick();

  expect(worker.of('load')).toHaveLength(2);
  expect(worker.of('search')).toHaveLength(2);
  expect(search.results.value).toBeNull();
});

it('ignores a reply to an older query', async () => {
  const { search, set } = setup();
  await set(true, 'a');
  await set(true, 'ab');
  const worker = workers[0]!;
  const [first, second] = worker.of('search');

  worker.reply({
    type: 'results',
    requestId: first.requestId,
    results: found,
  });
  expect(search.results.value).toBeNull();
  worker.reply({
    type: 'results',
    requestId: second.requestId,
    results: found,
  });
  expect(search.results.value).toEqual(found);
});

it('reports preparing until ready', async () => {
  const { search, set } = setup();
  await set(true);
  expect(search.preparing.value).toBe(true);
  workers[0]!.reply({
    type: 'ready',
    loadId: workers[0]!.of('load')[0].loadId,
  });
  expect(search.preparing.value).toBe(false);
});

it('shows a failure and recovers on reopen', async () => {
  const { search, set } = setup();
  await set(true, 'a');
  workers[0]!.reply({ type: 'error', message: 'boom' });

  expect(search.error.value).toBe(
    'Search failed. Close and reopen to try again.',
  );
  expect(workers[0]!.terminated).toBe(true);
  await set(true, 'ab');
  expect(workers).toHaveLength(1);

  await set(false);
  await set(true);
  expect(search.error.value).toBeNull();
  expect(workers[1]!.of('load')).toHaveLength(1);
});

it('terminates the worker with its scope', async () => {
  const { set } = setup();
  await set(true);
  scope.stop();
  expect(workers[0]!.terminated).toBe(true);
});
