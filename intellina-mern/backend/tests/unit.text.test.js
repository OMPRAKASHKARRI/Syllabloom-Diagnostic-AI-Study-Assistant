const { chunkText, cleanText, splitForLLM } = require('../src/utils/text');
const { extractJSON } = require('../src/utils/json');
const { chunkPages } = require('../src/services/rag/chunking');

describe('cleanText', () => {
  it('normalises whitespace, NULs and hyphenation', () => {
    expect(cleanText('Hello\u0000   world\r\n\r\n\r\n\r\nnext-\nline')).toBe('Hello world\n\nnextline');
  });
});

describe('chunkText', () => {
  const text = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} talks about topic ${i % 5}.`).join(' ');
  it('respects size and overlap and covers the whole text', () => {
    const chunks = chunkText(text, { size: 200, overlap: 40 });
    expect(chunks.length).toBeGreaterThan(5);
    chunks.forEach((c) => expect(c.text.length).toBeLessThanOrEqual(200));
    expect(chunks[0].start).toBe(0);
    expect(chunks[chunks.length - 1].end).toBe(text.length);
    for (let i = 1; i < chunks.length; i++) {
      expect(chunks[i].start).toBeLessThan(chunks[i - 1].end); // overlap
      expect(chunks[i].start).toBeGreaterThan(chunks[i - 1].start); // progress
    }
  });
  it('rejects overlap >= size', () => {
    expect(() => chunkText('abc', { size: 10, overlap: 10 })).toThrow();
  });
  it('returns a single chunk for short text and none for empty text', () => {
    expect(chunkText('short', { size: 100, overlap: 10 })).toHaveLength(1);
    expect(chunkText('', { size: 100, overlap: 10 })).toHaveLength(0);
  });
});

describe('chunkPages', () => {
  it('assigns the page where each chunk starts', () => {
    const pages = ['A'.repeat(250) + '.', 'B'.repeat(250) + '.'];
    const chunks = chunkPages(pages, { size: 200, overlap: 20 });
    expect(chunks[0].page).toBe(1);
    expect(chunks[chunks.length - 1].page).toBe(2);
  });
});

describe('splitForLLM', () => {
  it('splits on paragraph boundaries within the limit', () => {
    const t = Array.from({ length: 10 }, (_, i) => `Para ${i} ${'x'.repeat(100)}`).join('\n\n');
    const parts = splitForLLM(t, 300);
    expect(parts.length).toBeGreaterThan(2);
    parts.forEach((p) => expect(p.length).toBeLessThanOrEqual(300));
  });
});

describe('extractJSON', () => {
  it('parses fenced JSON', () => expect(extractJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 }));
  it('extracts JSON surrounded by prose, including braces inside strings', () => {
    expect(extractJSON('Sure! {"a":"x}y","b":[1,2]} hope that helps')).toEqual({ a: 'x}y', b: [1, 2] });
  });
  it('throws on truncated JSON', () => expect(() => extractJSON('{"a":[1,2')).toThrow());
  it('throws on empty input', () => expect(() => extractJSON('  ')).toThrow());
});
