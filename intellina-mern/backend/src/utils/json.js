/** Strips code fences and extracts the first balanced JSON object/array from LLM output. */
function extractJSON(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty response');
  const s = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(s); } catch { /* fall through to scanning */ }
  const open = s.search(/[{[]/);
  if (open === -1) throw new Error('No JSON found in response');
  const opener = s[open];
  const closer = opener === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === opener) depth++;
    else if (c === closer && --depth === 0) return JSON.parse(s.slice(open, i + 1));
  }
  throw new Error('Unterminated or malformed JSON (response may have been truncated)');
}
module.exports = { extractJSON };
