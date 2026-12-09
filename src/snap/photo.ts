import type { SnapConfig } from '../config/snap';

/**
 * Redraws the photo on a canvas and encodes a fresh JPEG: only pixels survive, so EXIF
 * (the place, the time, the phone) is gone before the photo is kept or sent. Turned
 * upright first, since the orientation lived in that EXIF too.
 */
export async function preparePhoto(
  file: Blob,
  cfg: Pick<SnapConfig, 'maxPhotoSide' | 'jpegQuality'>,
): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, cfg.maxPhotoSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The photo could not be encoded'));
      },
      'image/jpeg',
      cfg.jpegQuality,
    );
  });
}
