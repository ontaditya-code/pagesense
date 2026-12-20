import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function loadPdf(file) {
  try {
    return await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch {
    throw new Error('This PDF could not be opened. It may be damaged or password protected.');
  }
}

// Only the selected page is rendered; the full PDF never leaves the browser.
export async function renderPage(pdf, pageNumber, scale = 2) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not render this PDF page.'))), 'image/png'));
}
