// Thin Groq client (OpenAI-compatible chat completions). All Groq traffic goes through here.
const env = require('../../config/env');
const AppError = require('../../utils/AppError');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Returns the assistant message content (string).
 * - Retries transient failures (429 / 5xx / network) with backoff.
 * - On Groq's `json_validate_failed` (400) attaches `failedGeneration` to the error so callers can try to repair it.
 * - Never includes the API key in thrown messages.
 */
async function chatCompletion({ messages, json = false, temperature = 0.2, maxTokens = 4096, timeoutMs = 60000 }) {
  const body = { model: env.GROQ_MODEL, messages, temperature, max_tokens: maxTokens };
  if (json) body.response_format = { type: 'json_object' };

  const MAX_TRANSIENT_RETRIES = 2;
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(`${env.GROQ_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      if (attempt < MAX_TRANSIENT_RETRIES) { await sleep(800 * 2 ** attempt); continue; }
      throw new AppError(502, e.name === 'AbortError' ? 'The AI service timed out. Please try again.' : 'Could not reach the AI service. Please try again.');
    }
    clearTimeout(timer);

    if (res.status === 429 || res.status >= 500) {
      if (attempt < MAX_TRANSIENT_RETRIES) {
        const retryAfter = Number(res.headers.get('retry-after'));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 10) * 1000 : 1000 * 2 ** attempt);
        continue;
      }
      throw new AppError(res.status === 429 ? 429 : 502, res.status === 429 ? 'The AI service is rate-limited right now. Please retry in a minute.' : 'The AI service is temporarily unavailable.');
    }
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const info = payload.error || {};
      const err = new AppError(502, res.status === 401 || res.status === 403 ? 'AI service authentication failed. Check GROQ_API_KEY.' : `AI request was rejected: ${String(info.message || res.status).slice(0, 200)}`);
      err.code = info.code;
      err.failedGeneration = info.failed_generation;
      // 400 json_validate_failed is recoverable by retrying; everything else (bad key, bad model) is not.
      err.retryable = res.status === 400 && info.code === 'json_validate_failed';
      throw err;
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? '';
  }
}

module.exports = { chatCompletion };
