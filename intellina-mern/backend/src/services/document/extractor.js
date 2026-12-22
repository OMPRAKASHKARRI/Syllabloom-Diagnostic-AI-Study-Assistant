const path = require('path');
const AppError = require('../../utils/AppError');
const { cleanText } = require('../../utils/text');

const pdfjsPromise = import('pdfjs-dist/legacy/build/pdf.mjs');

/** Validates the real file content (not just the client-supplied MIME type / extension). */
function detectType(buffer, filename) {
  if (!Buffer.isBuffer(buffer)) throw new AppError(400, 'The uploaded file data is invalid');
  const ext = path.extname(filename || '').toLowerCase();
  const isPdf = buffer.slice(0, 5).toString('latin1') === '%PDF-';
  if (ext === '.pdf') {
    if (!isPdf) throw new AppError(400, 'This file has a .pdf extension but is not a valid PDF');
    return 'pdf';
  }
  if (ext === '.txt') {
    if (buffer.includes(0)) throw new AppError(400, 'This file is binary, not plain text');
    return 'txt';
  }
  throw new AppError(400, 'Only PDF and TXT files are supported');
}

function pdfReadError(error) {
  if (error?.name === 'PasswordException') {
    return new AppError(422, 'This PDF is password-protected. Remove the password before uploading it.');
  }
  return new AppError(422, 'Could not read this PDF. It may be corrupted or use unsupported PDF features.');
}

async function extractPdf(buffer) {
  let loadingTask;
  let document;
  const pages = [];
  try {
    const pdfjs = await pdfjsPromise;
    loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer), verbosity: 0 });
    document = await loadingTask.promise;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent({ disableNormalization: false });
      let lastY;
      let text = '';
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        const y = item.transform?.[5];
        text += lastY === undefined || y === undefined || lastY === y ? item.str : `\n${item.str}`;
        if (y !== undefined) lastY = y;
      }
      pages.push(text);
      page.cleanup();
    }
  } catch (error) {
    throw pdfReadError(error);
  } finally {
    // PDF.js 6 exposes teardown on the loading task, including for successful reads.
    if (loadingTask) await loadingTask.destroy();
  }
  return { pages: pages.map(cleanText), pageCount: pages.length };
}

/** Returns { text, pages: string[], pageCount|undefined } with cleaned text. Throws AppError(422) if nothing is extractable. */
async function extractText(buffer, filename) {
  if (Buffer.isBuffer(buffer) && buffer.length === 0) throw new AppError(422, 'The uploaded file is empty');
  const type = detectType(buffer, filename);
  let pages;
  let pageCount;
  if (type === 'pdf') ({ pages, pageCount } = await extractPdf(buffer));
  else pages = [cleanText(buffer.toString('utf8'))];

  const text = pages.filter(Boolean).join('\n\n');
  if (text.length < 30) {
    throw new AppError(422, 'No readable text found. Scanned/image-only PDFs are not supported (no OCR). Upload a text-based PDF or a TXT file.');
  }
  return { text, pages, pageCount };
}

module.exports = { extractText, detectType, pdfReadError };
