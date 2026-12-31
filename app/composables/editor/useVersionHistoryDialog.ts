import VersionHistoryDialog from '~/components/editor/library/VersionHistoryDialog.vue';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

export function useVersionHistoryDialog() {
  const dialog = useDialog();

  function openHistory(project: EditorProject) {
    dialog.open(VersionHistoryDialog, {
      data: { project },
      props: {
        modal: true,
        header: `Version history: ${project.name}`,
        style: { width: '80vw', height: '80vh' },
        breakpoints: { '768px': '95vw' },
      },
    });
  }

  return { openHistory };
}
