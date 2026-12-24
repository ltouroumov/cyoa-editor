export const readFileContents = (
  file: Blob,
  onProgress?: (loaded: number, total: number) => void,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Reader result is not a string'));
      } else {
        resolve(reader.result);
      }
    });
    reader.addEventListener('error', (event) => {
      event.preventDefault();
      reject(new Error('Reader Failed'));
    });
    if (onProgress) {
      reader.addEventListener('progress', (event) => {
        onProgress(event.loaded, event.total);
      });
    }

    try {
      reader.readAsText(file);
    } catch (e: unknown) {
      reject(e);
    }
  });
};
