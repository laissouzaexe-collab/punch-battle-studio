# Punch Battle Studio

Central de desenvolvimento multiagente do Punch Battle.

## Fluxo gratuito Claude + GitHub

Veja [`documentation/FREE_TEAM_WORKFLOW.md`](documentation/FREE_TEAM_WORKFLOW.md) para registrar pedidos e gerar pacotes de contexto por departamento. A distribuição para as conversas Claude gratuitas ainda é manual.

O gerador PowerShell está em [`tools/Prepare-TeamDispatch.ps1`](tools/Prepare-TeamDispatch.ps1). Modelo de tarefa: [`tasks/dispatch/TASK_TEMPLATE.json`](tasks/dispatch/TASK_TEMPLATE.json).

## Runtime híbrido

A primeira versão do executor multiagente local está em [`runtime/README.md`](runtime/README.md). Ela usa APIs compatíveis com OpenAI, mantém as contas Claude pessoais fora da automação e salva entregas para revisão humana.
