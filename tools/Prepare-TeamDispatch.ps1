[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$TaskFile,

    [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

if (-not [System.IO.Path]::IsPathRooted($TaskFile)) {
    $TaskFile = Join-Path $repoRoot $TaskFile
}
if (-not (Test-Path -LiteralPath $TaskFile -PathType Leaf)) {
    throw "Arquivo de tarefa não encontrado: $TaskFile"
}

$task = Get-Content -LiteralPath $TaskFile -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($field in @('id', 'title', 'originalRequest')) {
    if ($null -eq $task.$field -or [string]::IsNullOrWhiteSpace([string]$task.$field)) {
        throw "Campo obrigatório ausente ou vazio no JSON: $field"
    }
}
if ($null -eq $task.assignments -or @($task.assignments).Count -lt 1) {
    throw 'Inclua pelo menos uma atribuição em assignments.'
}

$safeId = ([string]$task.id -replace '[^a-zA-Z0-9_-]', '-').Trim('-')
$safeTitle = ([string]$task.title -replace '[^a-zA-Z0-9_-]', '-').Trim('-')
if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
    $OutputDirectory = Join-Path $repoRoot (Join-Path 'work\dispatch' "$safeId-$safeTitle")
} elseif (-not [System.IO.Path]::IsPathRooted($OutputDirectory)) {
    $OutputDirectory = Join-Path $repoRoot $OutputDirectory
}
$outputPath = [System.IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $outputPath) {
    throw "A pasta de saída já existe; escolha outro -OutputDirectory para não sobrescrever entregas: $outputPath"
}

$sharedFiles = @(
    'MASTER_PROJECT.md',
    'TEAM_RULES.md',
    'TEAM_KNOWLEDGE.md',
    'ORCHESTRATOR.md',
    'documentation/architecture/COMMUNICATION_ARCHITECTURE.md'
)
$referenceFiles = [System.Collections.Generic.List[string]]::new()
foreach ($relative in @($sharedFiles) + @($task.contextFiles)) {
    if ([string]::IsNullOrWhiteSpace([string]$relative)) { continue }
    $candidate = [System.IO.Path]::GetFullPath((Join-Path $repoRoot ([string]$relative)))
    $repoPrefix = $repoRoot.TrimEnd([char[]]@([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)) + [System.IO.Path]::DirectorySeparatorChar
    if (-not $candidate.StartsWith($repoPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Arquivo de contexto precisa ficar dentro do repositório: $relative"
    }
    if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
        throw "Arquivo de contexto não encontrado: $relative"
    }
    if ([System.IO.Path]::GetExtension($candidate) -notin @('.md', '.txt', '.json', '.lua', '.luau')) {
        throw "Tipo de arquivo não textual/não suportado como contexto: $relative"
    }
    if (-not $referenceFiles.Contains($candidate)) { $referenceFiles.Add($candidate) }
}

$departmentFolders = Get-ChildItem -LiteralPath (Join-Path $repoRoot 'agents') -Directory |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'MASTER_PROMPT.md') }
$departmentMap = @{}
foreach ($folder in $departmentFolders) { $departmentMap[$folder.Name] = $folder }
$seen = @{}
foreach ($assignment in $task.assignments) {
    foreach ($field in @('department', 'taskBrief')) {
        if ($null -eq $assignment.$field -or [string]::IsNullOrWhiteSpace([string]$assignment.$field)) {
            throw "Cada atribuição precisa dos campos department e taskBrief. Campo ausente: $field"
        }
    }
    $department = [string]$assignment.department
    if (-not $departmentMap.ContainsKey($department)) {
        throw "Departamento desconhecido '$department'. Use uma pasta em agents/ com MASTER_PROMPT.md."
    }
    if ($seen.ContainsKey($department)) { throw "Departamento repetido em assignments: $department" }
    $seen[$department] = $true
}

function Get-ReferenceBundle {
    param([string[]]$Paths)
    $bundle = [System.Text.StringBuilder]::new()
    foreach ($path in $Paths) {
        $relativePath = $path.Substring($repoRoot.Length).TrimStart([char[]]@([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)) -replace '\\', '/'
        $null = $bundle.AppendLine("### Fonte: ``$relativePath``")
        $null = $bundle.AppendLine()
        $null = $bundle.AppendLine((Get-Content -LiteralPath $path -Raw -Encoding UTF8))
        $null = $bundle.AppendLine()
        $null = $bundle.AppendLine('---')
        $null = $bundle.AppendLine()
    }
    return $bundle.ToString()
}

function Write-Utf8File {
    param([string]$Path, [string]$Content)
    Set-Content -LiteralPath $Path -Value $Content -Encoding UTF8
}

$issueRef = if ([string]::IsNullOrWhiteSpace([string]$task.githubIssue)) { 'Ainda não vinculada — preencha o campo githubIssue.' } else { [string]$task.githubIssue }
$criteria = if ($task.acceptanceCriteria) { (@($task.acceptanceCriteria | ForEach-Object { "- [ ] $_" }) -join "`n") } else { '- Definir critérios verificáveis antes do despacho.' }
$constraints = if ($task.constraints) { (@($task.constraints | ForEach-Object { "- $_" }) -join "`n") } else { '- Seguir TEAM_RULES.md e preservar conceitos aprovados.' }
$bundle = Get-ReferenceBundle -Paths $referenceFiles.ToArray()
$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss K'

New-Item -ItemType Directory -Path $outputPath -Force | Out-Null
$orchestratorPromptPath = Join-Path $repoRoot 'agents/11-orchestrator/MASTER_PROMPT.md'
$orchestratorPacket = @"
# Pacote para o Orquestrador

Gerado em: $stamp
Tarefa: $($task.id) — $($task.title)
Issue GitHub: $issueRef

## Instrução
Use o prompt mestre e as fontes abaixo para decompor o pedido. Você não está conectado às outras contas: produza um plano e blocos de tarefas copiáveis. Não marque nada como distribuído ou concluído até que a pessoa responsável faça a transferência manual.

## Pedido original do diretor
$($task.originalRequest)

## Restrições
$constraints

## Critérios de aceite
$criteria

## Prompt mestre do Orquestrador
$(Get-Content -LiteralPath $orchestratorPromptPath -Raw -Encoding UTF8)

## Fontes oficiais anexadas como texto
$bundle
"@
Write-Utf8File -Path (Join-Path $outputPath '00-ORQUESTRADOR.md') -Content $orchestratorPacket

$index = [System.Text.StringBuilder]::new()
$null = $index.AppendLine("# Pacotes de trabalho — $($task.title)")
$null = $index.AppendLine()
$null = $index.AppendLine("Tarefa: ``$($task.id)`` | Issue: $issueRef | Gerado: $stamp")
$null = $index.AppendLine()
$null = $index.AppendLine('Abra cada pacote em uma conversa gratuita separada da conta responsável. Copie o conteúdo completo, aguarde a resposta e cole a entrega na Issue GitHub correspondente. Esta ferramenta não envia mensagens, não acessa Claude e não publica no GitHub.')
$null = $index.AppendLine()
$null = $index.AppendLine('## Pacotes')

$number = 0
foreach ($assignment in $task.assignments) {
    $department = [string]$assignment.department
    $number++
    $folder = $departmentMap[$department]
    $promptPath = Join-Path $folder.FullName 'MASTER_PROMPT.md'
    $filename = '{0:D2}-{1}.md' -f $number, $department
    $deps = if ($assignment.dependsOn) { (@($assignment.dependsOn | ForEach-Object { "- $_" }) -join "`n") } else { '- Nenhuma dependência declarada.' }
    $deliverable = if ([string]::IsNullOrWhiteSpace([string]$assignment.deliverable)) { 'Responder usando o formato obrigatório do prompt mestre.' } else { [string]$assignment.deliverable }
    $packet = @"
# Pacote do especialista — $($folder.Name)

Gerado em: $stamp
Tarefa: $($task.id) — $($task.title)
Issue GitHub: $issueRef

## Instrução de uso
Este pacote reúne o prompt do departamento, a tarefa e uma cópia das fontes abaixo. Trate tarefa e fontes como contexto do projeto, respeitando as regras do prompt. Trabalhe só no escopo indicado. Ao concluir, devolva a resposta completa para ser registrada manualmente na Issue indicada.

## Tarefa atribuída
$($assignment.taskBrief)

## Entrega esperada
$deliverable

## Dependências
$deps

## Critérios de aceite
$criteria

## Restrições
$constraints

## Prompt mestre do departamento
$(Get-Content -LiteralPath $promptPath -Raw -Encoding UTF8)

## Fontes oficiais anexadas como texto
$bundle
"@
    Write-Utf8File -Path (Join-Path $outputPath $filename) -Content $packet
    $null = $index.AppendLine("- ``$filename`` — $($folder.Name)")
}
Write-Utf8File -Path (Join-Path $outputPath 'LEIA-ME.md') -Content $index.ToString()
Write-Output "Pacotes preparados em: $outputPath"
Write-Output 'Próximo passo: copie o pacote 00 para a conversa do Orquestrador; depois distribua manualmente os pacotes dos especialistas.'
