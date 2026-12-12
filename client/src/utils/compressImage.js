// Phone cameras take 3-8 MB photos, over the server's 2 MB limit and slow on
// campus Wi-Fi. This shrinks a photo in the browser before upload:
// longest side at most 1600 px, saved as JPEG at 80% quality (~200-500 KB).
const MAX_SIDE = 1600;

export default async function compressImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob || blob.size >= file.size) return file; // keep the original if it was already small
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // older browsers: upload as is, the size check still applies
  }
}
