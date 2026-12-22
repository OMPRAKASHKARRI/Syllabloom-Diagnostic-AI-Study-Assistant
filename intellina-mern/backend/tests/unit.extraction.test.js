const fs = require('fs');
const path = require('path');
const { extractText, detectType, pdfReadError } = require('../src/services/document/extractor');
const { chunkPages } = require('../src/services/rag/chunking');

// Builds a minimal but valid multi-page PDF (Helvetica text) with correct xref offsets.
function buildPdf(pageTexts) {
  const objs = [];
  const n = pageTexts.length;
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${pageTexts.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`);
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // obj 3
  pageTexts.forEach((t, i) => {
    const stream = `BT /F1 12 Tf 50 700 Td (${t.replace(/[()\\]/g, '\\$&')}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

describe('document extraction', () => {
  it('extracts text and page count from a real PDF', async () => {
    const pdf = buildPdf(['Encapsulation hides internal state of an object.', 'Inheritance allows reuse of base class behaviour.']);
    const r = await extractText(pdf, 'notes.pdf');
    expect(r.pageCount).toBe(2);
    expect(r.pages[0]).toContain('Encapsulation hides internal state');
    expect(r.pages[1]).toContain('Inheritance allows reuse');
    expect(r.text).toContain('Inheritance');
    const chunks = chunkPages(r.pages, { size: 50, overlap: 0 });
    expect(chunks.some((chunk) => chunk.page === 1)).toBe(true);
    expect(chunks.some((chunk) => chunk.page === 2 && chunk.text.includes('Inheritance'))).toBe(true);
  });
  it('extracts and cleans TXT', async () => {
    const r = await extractText(Buffer.from('Hello   world\r\n\r\n\r\n\r\nSecond paragraph that is long enough.'), 'a.txt');
    expect(r.text).toBe('Hello world\n\nSecond paragraph that is long enough.');
    expect(r.pageCount).toBeUndefined();
  });
  it('rejects fake PDFs, binary TXT and files without readable text', async () => {
    expect(() => detectType(Buffer.from('hello'), 'x.pdf')).toThrow(/not a valid PDF/);
    expect(() => detectType(Buffer.from([1, 0, 2]), 'x.txt')).toThrow(/binary/);
    await expect(extractText(Buffer.alloc(0), 'empty.pdf')).rejects.toMatchObject({ status: 422, message: 'The uploaded file is empty' });
    await expect(extractText(Buffer.from('   '), 'empty.txt')).rejects.toMatchObject({ status: 422 });
    await expect(extractText(Buffer.from('%PDF-1.4 garbage that is not a pdf'), 'bad.pdf')).rejects.toMatchObject({ status: 422 });
    expect(pdfReadError({ name: 'PasswordException' })).toMatchObject({ status: 422, message: expect.stringMatching(/password-protected/i) });
  });
});

const pdfRegressionSamples = [
  'DBMS_Syllabus.pdf',
  'DBMS_Syllabus_Fixed.pdf',
  'DBMS_Study_Material.pdf',
];
for (const filename of pdfRegressionSamples) {
  const fixture = process.env.PDF_REGRESSION_FIXTURE_DIR
    ? path.join(process.env.PDF_REGRESSION_FIXTURE_DIR, filename)
    : null;
  const regressionTest = fixture && fs.existsSync(fixture) ? it : it.skip;
  regressionTest(`extracts supplied PDF regression sample ${filename}`, async () => {
    const buffer = fs.readFileSync(fixture);
    const result = await extractText(buffer, filename);
    expect(result.pageCount).toBeGreaterThan(0);
    expect(result.text.length).toBeGreaterThan(30);
  });
}
