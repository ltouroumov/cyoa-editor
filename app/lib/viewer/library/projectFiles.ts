/** Project files stored in the origin private file system (OPFS). */
import { bufferToString } from '~/lib/shared/buffer';

const openProjectFile = async (projectId: string) => {
  const fsHandle = await navigator.storage.getDirectory();
  const projectDir = await fsHandle.getDirectoryHandle(projectId, {
    create: true,
  });
  return projectDir.getFileHandle('project.json', { create: true });
};

export async function writeProjectFile(
  projectId: string,
  data: string,
): Promise<void> {
  const projectFile = await openProjectFile(projectId);
  const writable = await projectFile.createWritable();
  try {
    await writable.truncate(0);
    await writable.write(data);
  } finally {
    await writable.close();
  }
}

export async function readProjectFile(projectId: string): Promise<string> {
  const projectFile = await openProjectFile(projectId);
  const handle = await projectFile.getFile();
  return bufferToString(await handle.arrayBuffer());
}

export async function removeProjectDir(projectId: string): Promise<void> {
  const fsHandle = await navigator.storage.getDirectory();
  await fsHandle.removeEntry(projectId, { recursive: true }).catch(() => {
    // ignore
  });
}
