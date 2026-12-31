import ImportIntoDialog from '~/components/editor/library/ImportIntoDialog.vue';
import type { ImportResult } from '~/lib/import/project';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

export function useImportDialog() {
  const dialog = useDialog();

  /** Without `file`, the dialog asks for one. */
  function openImport(project: EditorProject, file?: ImportResult) {
    dialog.open(ImportIntoDialog, {
      data: { project, file },
      props: {
        modal: true,
        header: `Import into: ${project.name}`,
        style: { width: '36rem' },
        breakpoints: { '768px': '95vw' },
      },
    });
  }

  return { openImport };
}
