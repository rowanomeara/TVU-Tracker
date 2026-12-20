/**
 * Hands a generated file to the user. Touch devices get the share sheet when it
 * can carry files (the reliable path inside an installed iOS PWA); everything
 * else gets a normal download.
 */
export async function saveFile(filename: string, contents: string, mime: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([contents], { type: mime });
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  if (coarse && typeof File === 'function' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    try {
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // any other failure: fall back to a plain download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
