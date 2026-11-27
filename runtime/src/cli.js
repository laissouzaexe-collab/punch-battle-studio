import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv, getRuntimeConfig } from "./env.js";
import { dispatchTask } from "./orchestrator.js";

const runtimeDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(runtimeDir, "../..");

async function main() {
  loadEnv(path.join(repoRoot, "runtime/.env"));
  const [, , command, taskFile, ...flags] = process.argv;
  if (command !== "dispatch" || !taskFile || taskFile.startsWith("--")) {
    console.log("Uso: npm run dispatch -- ../tasks/dispatch/arquivo.json [--publish]");
    process.exitCode = 2;
    return;
  }
  const config = getRuntimeConfig();
  if (!config.apiKey) throw new Error("AI_API_KEY não configurada. Crie runtime/.env a partir de runtime/.env.example.");
  if (!config.model) throw new Error("AI_MODEL não configurado.");
  const publish = flags.includes("--publish");
  if (publish && (!config.githubRepository || !config.githubToken)) {
    throw new Error("--publish exige GITHUB_REPOSITORY e GITHUB_TOKEN em runtime/.env.");
  }
  await dispatchTask({ taskFile, repoRoot, config, publish });
}

main().catch(error => {
  console.error(`ERRO: ${error.message}`);
  process.exitCode = 1;
});
