// Minimal logger that redacts anything that looks like a secret.
const SECRET_PATTERNS = [/gsk_[A-Za-z0-9]+/g, /Bearer\s+[A-Za-z0-9._-]+/g, /mongodb(\+srv)?:\/\/[^\s]+/g];

function safeStringify(o) {
  try { return JSON.stringify(o); } catch { return String(o); }
}
function redact(arg) {
  const s = arg instanceof Error ? arg.stack || arg.message : typeof arg === 'string' ? arg : safeStringify(arg);
  return SECRET_PATTERNS.reduce((acc, re) => acc.replace(re, '[redacted]'), s);
}
const silent = () => process.env.NODE_ENV === 'test';
const ts = () => new Date().toISOString();
module.exports = {
  info: (...a) => !silent() && console.log(ts(), 'INFO ', ...a.map(redact)),
  warn: (...a) => !silent() && console.warn(ts(), 'WARN ', ...a.map(redact)),
  error: (...a) => !silent() && console.error(ts(), 'ERROR', ...a.map(redact)),
};
