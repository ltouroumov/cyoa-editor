import { useEditorStore } from '~/composables/editor/useEditorStore';
import { runUnlessHeld } from '~/lib/editor/projectRole';

export const HELD_TEXT = 'Being edited in another tab';

/** Changes a stored project from the library or one of its dialogs. */
export function useLibraryChange() {
  const editorStore = useEditorStore();
  const $toast = useToast();

  /** `false`: refused because another tab holds the project, and said so. */
  async function changeProject(
    projectId: number,
    work: () => Promise<unknown>,
  ): Promise<boolean> {
    // The writer holds the lock already.
    if (
      editorStore.project?.id === projectId &&
      editorStore.role === 'writer'
    ) {
      await work();
      return true;
    }
    const result = await runUnlessHeld(projectId, work);
    if (result === 'held') {
      $toast.add({ severity: 'error', summary: HELD_TEXT, life: 10000 });
    } else if (result === 'interrupted') {
      $toast.add({
        severity: 'warn',
        summary:
          'Another tab took over this project during your change. The change was still made.',
        life: 10000,
      });
    }
    return result !== 'held';
  }

  return { changeProject };
}
