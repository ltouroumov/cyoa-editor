import {
  ACCEPTED_TYPES,
  encodePicture,
  shrinkPlan,
} from '~/lib/viewer/pictures/shrink';

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** The player's file as a data URL, shrunk when it is large. Browser only. */
export async function readPictureFile(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error(`Unsupported picture type: ${file.type}`);
  }

  // Also proves that the file decodes. Phone photos carry their rotation.
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    const size = shrinkPlan(bitmap.width, bitmap.height, file.size);
    if (!size) return await readAsDataUrl(file);

    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, size.width, size.height);
    return encodePicture(
      (type, quality) => canvas.toDataURL(type, quality),
      file.type,
    );
  } finally {
    bitmap.close();
  }
}
