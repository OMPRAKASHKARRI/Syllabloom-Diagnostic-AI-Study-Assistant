const { z } = require('zod');
const env = require('../../config/env');
const AppError = require('../../utils/AppError');
const { extractJSON } = require('../../utils/json');
const llm = require('./llm');

const JSON_RULES =
  '\n\nOUTPUT RULES: Respond with a single valid JSON object and nothing else – no markdown, no code fences, no commentary. ' +
  'Use double quotes, no trailing commas, escape newlines inside strings.';

const summarize = (e) =>
  e instanceof z.ZodError ? e.issues.slice(0, 5).map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; ') : e.message;

/**
 * Calls the LLM and returns schema-validated JSON.
 * Strategy: JSON mode for all but the last attempt; the last attempt uses plain mode (avoids Groq's
 * json_validate_failed) and relies on tolerant extraction. A rejected response is fed back to the model.
 * Never fabricates a fallback: after `retries` it throws.
 */
async function generateJSON({ system, user, schema, label, maxTokens = 4096, temperature = 0.1, retries = env.AI_MAX_RETRIES }) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const userContent = lastError
      ? `${user}\n\nYour previous reply was rejected (${lastError.message}). Reply again with corrected, complete JSON only.`
      : user;
    let content;
    try {
      content = await llm.chatCompletion({
        messages: [{ role: 'system', content: system + JSON_RULES }, { role: 'user', content: userContent }],
        json: attempt < retries || retries === 0,
        temperature: attempt === 0 ? temperature : Math.min(temperature + 0.1, 0.4),
        maxTokens,
      });
    } catch (e) {
      if (e.failedGeneration) content = e.failedGeneration; // try to repair what the model produced
      else if (e.retryable) { lastError = e; continue; }
      else throw e; // auth/model errors, or transient errors llm.js already retried
    }
    try {
      return schema.parse(extractJSON(content));
    } catch (e) {
      lastError = new Error(summarize(e));
    }
  }
  throw new AppError(502, `The AI returned an invalid ${label} response after ${retries + 1} attempts (${lastError.message}). Please try again.`);
}

module.exports = { generateJSON };
