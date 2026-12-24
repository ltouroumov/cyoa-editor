import { useBackpack } from '~/composables/viewer/useBackpack';
import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { downloadBlob } from '~/lib/shared/download';
import {
  type ExportTextOptions,
  formatExportCode,
  formatExportMarkdown,
  formatExportText,
  formatLegacyExportCode,
} from '~/lib/viewer/export';

type ExportCodeOptions = {
  legacy?: boolean;
};

export function useBackpackExport() {
  const { packRows } = useBackpack();
  const store = useViewerProjectStore();
  const { selected, buildNotes, project } = useViewerProjectRefs();
  const { points } = usePoints();

  const createExportText = (options: ExportTextOptions) =>
    formatExportText(
      { packRows: packRows.value, buildNotes: buildNotes.value },
      options,
    );

  const createExportCode = (options: ExportCodeOptions) =>
    options.legacy
      ? formatLegacyExportCode(selected.value, store.getObject)
      : formatExportCode(selected.value, buildNotes.value);

  const downloadMarkdown = () => {
    const content = formatExportMarkdown({
      projectName: project.value?.projectName,
      pointTypes: store.pointTypes,
      selected: selected.value,
      points: points.value,
      packRows: packRows.value,
      buildNotes: buildNotes.value,
      getObject: store.getObject,
      getPointType: store.getPointType,
    });
    downloadBlob(
      new Blob([content], { type: 'text/markdown' }),
      `build-${new Date().toLocaleDateString()}.md`,
    );
  };

  return { createExportText, createExportCode, downloadMarkdown };
}
