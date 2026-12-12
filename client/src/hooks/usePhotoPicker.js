import { useEffect, useState } from 'react';
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '../constants/options';
import compressImage from '../utils/compressImage';

// Holds a picked photo and a preview URL. Big camera photos are shrunk in
// the browser, then type and size are checked (the server checks again).
export default function usePhotoPicker() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url); // free the memory when the photo changes
  }, [file]);

  async function pick(event) {
    const original = event.target.files?.[0];
    event.target.value = ''; // lets the same file be picked again after "Retake"
    if (!original) return;
    if (!original.type.startsWith('image/')) {
      setError('Photo must be a JPG, PNG or WebP image');
      return;
    }
    // Shrink big camera photos first; HEIC and other types become JPEG here when the browser can read them.
    const chosen = await compressImage(original);
    if (!PHOTO_TYPES.includes(chosen.type)) {
      setError('Photo must be a JPG, PNG or WebP image');
      return;
    }
    if (chosen.size > MAX_PHOTO_BYTES) {
      setError('Photo must be 2 MB or smaller');
      return;
    }
    setError('');
    setFile(chosen);
  }

  function clear() {
    setFile(null);
    setPreview(null);
    setError('');
  }

  return { file, preview, error, pick, clear };
}
