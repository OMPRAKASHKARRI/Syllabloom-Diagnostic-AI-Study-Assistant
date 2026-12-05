const path = require('path');
const AppError = require('../../utils/AppError');
const { cleanText } = require('../../utils/text');

// Import the library file directly: pdf-parse's index.js runs a debug routine when required outside CJS entrypoints.
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

/** Validates the real file content (not just the client-supplied MIME type / extension). */
function detectType(buffer, filename) {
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

async function extractPdf(buffer) {
  const pages = [];
  let data;
  try {
    data = await pdfParse(buffer, {
      pagerender: async (pageData) => {
        const tc = await pageData.getTextContent({ normalizeWhitespace: true });
        let lastY;
        let text = '';
        for (const item of tc.items) {
          const y = item.transform[5];
          text += lastY === undefined || lastY === y ? item.str : `\n${item.str}`;
          lastY = y;
        }
        pages.push(text);
        return text;
      },
    });
  } catch (e) {
    throw new AppError(422, `Could not read this PDF (it may be corrupted or password-protected): ${e.message}`);
  }
  return { pages: pages.map(cleanText), pageCount: data.numpages };
}

/** Returns { text, pages: string[], pageCount|undefined } with cleaned text. Throws AppError(422) if nothing is extractable. */
async function extractText(buffer, filename) {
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

module.exports = { extractText, detectType };
