export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 25 * 1024 * 1024;

export function validateFile(file) {
  if (!file) return 'No file was selected.';
  if (file.size === 0) return 'This file is empty. Choose a different file.';
  const isPdf = file.type === 'application/pdf';
  const isImg = ['image/jpeg', 'image/png'].includes(file.type);
  if (!isPdf && !isImg) return 'This file type is not supported. Choose a JPG, JPEG, PNG or PDF file.';
  const max = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > max) {
    return `This file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${max / 1048576} MB.`;
  }
  return null;
}

// Downscale to keep the request small, then return base64 (no data: prefix).
export async function prepareForAI(blob, maxSide = 1600) {
  let bmp;
  try { bmp = await createImageBitmap(blob); }
  catch { throw new Error('This image could not be read. It may be corrupted.'); }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const jpeg = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
  if (!jpeg) throw new Error('Could not prepare the image for analysis.');
  const data = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(new Error('Could not read the image.'));
    r.readAsDataURL(jpeg);
  });
  return { data, mimeType: 'image/jpeg' };
}
