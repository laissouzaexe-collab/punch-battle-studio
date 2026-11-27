import fs from "node:fs";
import path from "node:path";

export function loadEnv(envPath = path.resolve(process.cwd(), ".env")) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index < 1) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function getRuntimeConfig() {
  const baseUrl = (process.env.AI_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/+$/, "");
  const apiKey = process.env.AI_API_KEY || "";
  const model = process.env.AI_MODEL || "";
  const maxConcurrency = positiveInt(process.env.AI_MAX_CONCURRENCY, 2, 8);
  const requestsPerMinute = positiveInt(process.env.AI_REQUESTS_PER_MINUTE, 15, 60);
  const maxRetries = positiveInt(process.env.AI_MAX_RETRIES, 2, 5);
  const maxOutputTokens = positiveInt(process.env.AI_MAX_OUTPUT_TOKENS, 2500, 12000);
  const temperature = Number(process.env.AI_TEMPERATURE ?? 0.3);
  if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
    throw new Error("AI_TEMPERATURE precisa estar entre 0 e 2.");
  }
  return {
    baseUrl, apiKey, model, maxConcurrency, requestsPerMinute,
    maxRetries, maxOutputTokens, temperature,
    githubRepository: process.env.GITHUB_REPOSITORY || "",
    githubToken: process.env.GITHUB_TOKEN || ""
  };
}

function positiveInt(value, fallback, max) {
  const number = Number.parseInt(value ?? "", 10);
  if (!Number.isInteger(number) || number < 1) return fallback;
  return Math.min(number, max);
}
