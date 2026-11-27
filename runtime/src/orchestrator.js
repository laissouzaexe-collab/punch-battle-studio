import fs from "node:fs";
import path from "node:path";
import { OpenAICompatibleProvider } from "./provider.js";
import { publishIssueComment } from "./github.js";

const SHARED_FILES = [
  "MASTER_PROJECT.md",
  "TEAM_RULES.md",
  "TEAM_KNOWLEDGE.md",
  "ORCHESTRATOR.md",
  "documentation/architecture/COMMUNICATION_ARCHITECTURE.md"
];
const ALLOWED_EXTENSIONS = new Set([".md", ".txt", ".json", ".lua", ".luau"]);

export async function dispatchTask({ taskFile, repoRoot, config, publish = false }) {
  const taskPath = path.resolve(repoRoot, taskFile);
  assertInside(repoRoot, taskPath);
  const task = JSON.parse(fs.readFileSync(taskPath, "utf8").replace(/^\uFEFF/, ""));
  validateTask(task);
  const agentsPath = path.join(repoRoot, "runtime/config/agents.json");
  const agentConfig = JSON.parse(fs.readFileSync(agentsPath, "utf8"));
  for (const item of task.assignments) {
    if (!Object.hasOwn(agentConfig.departments, item.department)) {
      throw new Error(`Departamento não configurado/permitido: ${item.department}`);
    }
  }
  const assignments = task.assignments.filter(item => agentConfig.departments[item.department].enabled !== false);
  if (assignments.length === 0) throw new Error("Nenhum departamento habilitado para esta tarefa.");
  const sharedContext = readContext(repoRoot, [...SHARED_FILES, ...(task.contextFiles || [])]);
  const outputDir = path.join(repoRoot, "work/runs", `${safeName(task.id)}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  fs.mkdirSync(outputDir, { recursive: true });
  const provider = new OpenAICompatibleProvider(config);
  const state = {
    taskId: task.id,
    title: task.title,
    startedAt: new Date().toISOString(),
    status: "running",
    assignments: assignments.map(item => ({ department: item.department, status: "queued" }))
  };
  writeJson(path.join(outputDir, "run.json"), state);
  console.log(`Tarefa ${task.id}: ${assignments.length} departamento(s), concorrência ${config.maxConcurrency}.`);

  let cursor = 0;
  const workers = Array.from({ length: Math.min(config.maxConcurrency, assignments.length) }, async () => {
    while (cursor < assignments.length) {
      const index = cursor++;
      const assignment = assignments[index];
      const department = assignment.department;
      const settings = { ...(agentConfig.defaults || {}), ...agentConfig.departments[department] };
      const promptPath = path.join(repoRoot, "agents", department, "MASTER_PROMPT.md");
      if (!fs.existsSync(promptPath)) {
        state.assignments[index] = { department, status: "failed", error: "MASTER_PROMPT.md não encontrado." };
        writeJson(path.join(outputDir, "run.json"), state);
        continue;
      }
      const system = [
        fs.readFileSync(promptPath, "utf8"),
        "\n\n## Contexto compartilhado do projeto\n",
        sharedContext
      ].join("");
      const user = [
        `# Tarefa: ${task.id} — ${task.title}`,
        `\n## Pedido original do diretor\n${task.originalRequest}`,
        `\n## Atribuição do departamento\n${assignment.taskBrief}`,
        `\n## Entrega esperada\n${assignment.deliverable || "Siga o formato obrigatório do prompt mestre."}`,
        `\n## Critérios de aceite\n${(task.acceptanceCriteria || []).map(x => `- ${x}`).join("\n") || "- Não especificados; declare lacunas."}`,
        `\n## Restrições\n${(task.constraints || []).map(x => `- ${x}`).join("\n") || "- Seguir TEAM_RULES.md."}`,
        `\n## Dependências declaradas\n${(assignment.dependsOn || []).join(", ") || "Nenhuma"}`,
        "\n\nProduza uma entrega completa. Diferencie fatos, hipóteses e propostas. Não alegue ter acessado Roblox Studio, testado código ou alterado arquivos se isso não ocorreu."
      ].join("\n");
      state.assignments[index] = { department, status: "running", startedAt: new Date().toISOString() };
      writeJson(path.join(outputDir, "run.json"), state);
      console.log(`[INÍCIO] ${department}`);
      try {
        const response = await provider.complete({ model: settings.model || config.model, system, user });
        const departmentDir = path.join(outputDir, department);
        fs.mkdirSync(departmentDir, { recursive: true });
        fs.writeFileSync(path.join(departmentDir, "result.md"), response.content, "utf8");
        writeJson(path.join(departmentDir, "metadata.json"), {
          department, model: response.model, usage: response.usage,
          providerRequestId: response.providerRequestId,
          completedAt: new Date().toISOString()
        });
        let issueCommentUrl = null;
        if (publish && task.githubIssue) {
          issueCommentUrl = await publishIssueComment({
            repository: config.githubRepository,
            token: config.githubToken,
            issueUrl: task.githubIssue,
            title: task.title,
            department,
            result: response.content
          });
        }
        state.assignments[index] = {
          department, status: "completed",
          resultFile: path.relative(repoRoot, path.join(departmentDir, "result.md")).replace(/\\/g, "/"),
          model: response.model, usage: response.usage,
          issueCommentUrl, completedAt: new Date().toISOString()
        };
        console.log(`[OK] ${department}`);
      } catch (error) {
        state.assignments[index] = { department, status: "failed", error: error.message, failedAt: new Date().toISOString() };
        console.error(`[FALHA] ${department}: ${error.message}`);
      }
      writeJson(path.join(outputDir, "run.json"), state);
    }
  });
  await Promise.all(workers);
  state.finishedAt = new Date().toISOString();
  state.status = state.assignments.every(x => x.status === "completed") ? "completed"
    : state.assignments.some(x => x.status === "completed") ? "partial" : "failed";
  writeJson(path.join(outputDir, "run.json"), state);
  console.log(`\nExecução ${state.status}. Relatório: ${path.relative(repoRoot, path.join(outputDir, "run.json"))}`);
  return state;
}

function readContext(repoRoot, files) {
  const unique = [...new Set(files)];
  return unique.map(relative => {
    const fullPath = path.resolve(repoRoot, relative);
    assertInside(repoRoot, fullPath);
    if (!ALLOWED_EXTENSIONS.has(path.extname(fullPath).toLowerCase())) {
      throw new Error(`Tipo de arquivo não permitido no contexto: ${relative}`);
    }
    if (!fs.existsSync(fullPath)) throw new Error(`Arquivo de contexto não encontrado: ${relative}`);
    return `\n### Fonte: ${relative}\n\n${fs.readFileSync(fullPath, "utf8")}\n\n---\n`;
  }).join("\n");
}

function validateTask(task) {
  for (const field of ["id", "title", "originalRequest"]) {
    if (typeof task[field] !== "string" || !task[field].trim()) throw new Error(`Campo obrigatório ausente: ${field}`);
  }
  if (!Array.isArray(task.assignments) || task.assignments.length === 0) throw new Error("A tarefa precisa ter assignments.");
  const seen = new Set();
  for (const assignment of task.assignments) {
    if (typeof assignment.department !== "string" || typeof assignment.taskBrief !== "string" || !assignment.department.trim() || !assignment.taskBrief.trim()) {
      throw new Error("Cada assignment precisa de department e taskBrief.");
    }
    if (seen.has(assignment.department)) throw new Error(`Departamento duplicado: ${assignment.department}`);
    seen.add(assignment.department);
  }
  if (task.contextFiles !== undefined && !Array.isArray(task.contextFiles)) throw new Error("contextFiles precisa ser uma lista de caminhos.");
}

function assertInside(root, target) {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Caminho fora da pasta do repositório não é permitido.");
}
function safeName(value) { return String(value).replace(/[^a-zA-Z0-9_-]/g, "-").replace(/^-+|-+$/g, "") || "task"; }
function writeJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8"); }
