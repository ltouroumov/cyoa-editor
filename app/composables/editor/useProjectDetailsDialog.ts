import ProjectDetailsDialog from '~/components/editor/library/ProjectDetailsDialog.vue';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

export function useProjectDetailsDialog() {
  const dialog = useDialog();

  function openDetails(project: EditorProject) {
    dialog.open(ProjectDetailsDialog, {
      data: { project },
      props: {
        modal: true,
        header: 'Project details',
        style: { width: '40rem' },
        breakpoints: { '768px': '95vw' },
      },
    });
  }

  return { openDetails };
}
