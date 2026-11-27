import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEnv, getRuntimeConfig } from "../src/env.js";

test("loadEnv reads values without overwriting existing environment variables", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pbstudio-env-"));
  const file = path.join(dir, ".env");
  const previous = process.env.PBSTUDIO_TEST_VALUE;
  process.env.PBSTUDIO_TEST_VALUE = "existing";
  fs.writeFileSync(file, "PBSTUDIO_TEST_VALUE=from-file\nPBSTUDIO_SECOND='quoted value'\n", "utf8");
  try {
    loadEnv(file);
    assert.equal(process.env.PBSTUDIO_TEST_VALUE, "existing");
    assert.equal(process.env.PBSTUDIO_SECOND, "quoted value");
  } finally {
    if (previous === undefined) delete process.env.PBSTUDIO_TEST_VALUE;
    else process.env.PBSTUDIO_TEST_VALUE = previous;
    delete process.env.PBSTUDIO_SECOND;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("getRuntimeConfig applies conservative defaults and validates temperature", () => {
  const keys = ["AI_BASE_URL","AI_API_KEY","AI_MODEL","AI_MAX_CONCURRENCY","AI_REQUESTS_PER_MINUTE","AI_MAX_RETRIES","AI_MAX_OUTPUT_TOKENS","AI_TEMPERATURE","GITHUB_REPOSITORY","GITHUB_TOKEN"];
  const old = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    const config = getRuntimeConfig();
    assert.equal(config.maxConcurrency, 2);
    assert.equal(config.requestsPerMinute, 15);
    assert.equal(config.maxRetries, 2);
    assert.equal(config.baseUrl, "https://openrouter.ai/api/v1");
    process.env.AI_TEMPERATURE = "3";
    assert.throws(() => getRuntimeConfig(), /AI_TEMPERATURE/);
  } finally {
    for (const key of keys) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
  }
});
