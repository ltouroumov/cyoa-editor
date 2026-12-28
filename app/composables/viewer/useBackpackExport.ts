import { useBackpack } from '~/composables/viewer/useBackpack';
import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import { downloadBlob } from '~/lib/shared/download';
import {
  type ExportTextOptions,
  formatExportCode,
  formatExportMarkdown,
  formatExportText,
  formatLegacyExportCode,
} from '~/lib/viewer/export';
import { requirementName } from '~/lib/viewer/requirementNames';
import { stripHtml } from '~/lib/viewer/text';
import { expandObject, expandPackRows } from '~/lib/viewer/words';

type ExportCodeOptions = {
  legacy?: boolean;
};

export function useBackpackExport() {
  const { packRows } = useBackpack();
  const store = useViewerProjectStore();
  const { selected, buildNotes, project } = useViewerProjectRefs();
  const { points } = usePoints();
  const { expand } = useWords();

  // Text and Markdown carry what the player reads: phrases, without markup.
  const plain = (text: string) => stripHtml(expand.value(text));
  const plainPackRows = () => expandPackRows(packRows.value, plain);
  const plainObject = (id: string) => {
    const obj = store.getObject(id);
    return obj && expandObject(obj, plain);
  };

  const createExportText = (options: ExportTextOptions) =>
    formatExportText(
      { packRows: plainPackRows(), buildNotes: buildNotes.value },
      options,
    );

  const createExportCode = (options: ExportCodeOptions) =>
    options.legacy
      ? formatLegacyExportCode(selected.value, store.getObject, store.variables)
      : formatExportCode(selected.value, buildNotes.value, store.buttons);

  const downloadMarkdown = () => {
    const content = formatExportMarkdown({
      projectName: project.value ? plain(project.value.projectName) : undefined,
      pointTypes: store.pointTypes,
      selected: selected.value,
      points: points.value,
      packRows: plainPackRows(),
      buildNotes: buildNotes.value,
      getObject: plainObject,
      getPointType: store.getPointType,
      variables: store.variables,
      nameOf: (id) => {
        const name = requirementName(
          id,
          plainObject,
          store.projectRows,
          store.knownVariables,
        );
        return name === null ? null : plain(name);
      },
    });
    downloadBlob(
      new Blob([content], { type: 'text/markdown' }),
      `build-${new Date().toLocaleDateString()}.md`,
    );
  };

  return { createExportText, createExportCode, downloadMarkdown };
}
