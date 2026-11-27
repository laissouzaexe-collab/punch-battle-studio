export async function publishIssueComment({ repository, token, issueUrl, title, department, result }) {
  if (!repository || !token) throw new Error("Para publicar, configure GITHUB_REPOSITORY e GITHUB_TOKEN.");
  const url = new URL(issueUrl);
  if (url.hostname !== "github.com") throw new Error("A URL da Issue precisa pertencer a github.com.");
  const match = url.pathname.match(/^\/([^/]+\/[^/]+)\/issues\/(\d+)\/?$/);
  if (!match || match[1].toLowerCase() !== repository.toLowerCase()) {
    throw new Error("A URL da Issue não corresponde a GITHUB_REPOSITORY.");
  }
  const issueNumber = Number(match[2]);
  const body = [
    `## Entrega automática — ${department}`,
    "",
    `**Tarefa:** ${title}`,
    "",
    "> Resultado gerado por um modelo de IA. Revise antes de aceitar ou integrar.",
    "",
    result
  ].join("\n");
  const response = await fetch(`https://api.github.com/repos/${repository}/issues/${issueNumber}/comments`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ body })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}: ${payload.message || response.statusText}`);
  return payload.html_url;
}
