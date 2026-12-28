import { describe, expect, it } from 'vitest';

import type { ProjectFile } from '~/lib/types/v1';
import {
  projectDownloadName,
  serializeProject,
} from '~/lib/viewer/projectDownload';

const file = (fileName: string, projectName = '') =>
  ({
    fileName,
    projectName,
    data: { rows: [{ id: 'r', title: projectName }] },
  }) as unknown as ProjectFile;

describe('project download', () => {
  it('keeps the name of the loaded file', () => {
    expect(projectDownloadName(file('My CYOA.json'))).toBe('My CYOA.json');
    expect(projectDownloadName(file('https://x/y/story.json?v=2'))).toBe(
      'story.json',
    );
  });

  it('names a plain project.json after the project', () => {
    const remote = file('https://x/y/project.json', '<b>Magic/School</b>');
    expect(projectDownloadName(remote)).toBe('MagicSchool.json');
  });

  it('does not use a made-up local id as a name', () => {
    const id = 'local-1b4e28ba-2fa1-11d2-883f-0016d3cca427';
    const stored = file(`file://${id}.json`, 'My Story');
    expect(projectDownloadName(stored)).toBe('My Story.json');
  });

  it('falls back to project.json', () => {
    expect(projectDownloadName(file('', ''))).toBe('project.json');
  });

  it('writes the whole project', () => {
    const loaded = file('a.json', 'A');
    expect(JSON.parse(serializeProject(loaded))).toEqual(loaded.data);
  });
});
