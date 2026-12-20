import { createWorker } from 'tesseract.js';

// Tesseract language codes. 'hin+eng' reads Hindi (Devanagari) and English together.
// Language data is downloaded by Tesseract.js the first time a language is used,
// so Hindi OCR needs an internet connection on first use.
export const OCR_LANGS = {
  eng: 'English',
  'hin+eng': 'Hindi and English',
};

export async function runOCR(blob, langCode, onProgress) {
  if (!Object.hasOwn(OCR_LANGS, langCode)) throw new Error('Unsupported OCR language.');
  let worker;
  try {
    worker = await createWorker(langCode, 1, {
      logger: (m) => {
        if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100));
      },
    });
    const { data } = await worker.recognize(blob);
    return data.text.trim();
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}
