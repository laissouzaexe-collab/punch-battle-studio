# Fluxo gratuito de coordenação e distribuição

## O que esta automatização faz

- Usa GitHub Issues como registro comum de pedidos e entregas.
- Usa formulários de Issue para padronizar pedido do diretor e relatório do especialista.
- Gera localmente pacotes Markdown com o prompt mestre correto, tarefa, critérios e cópias dos documentos compartilhados.
- Deixa a pessoa copiar o pacote para uma conversa gratuita Claude da conta correspondente e trazer a resposta de volta à Issue.

## O que continua manual

As contas gratuitas Claude não são conectadas umas às outras por este fluxo. O Orquestrador e a pessoa diretora criam/revisam as subtarefas, colam cada pacote na conversa especializada e copiam as entregas de volta ao GitHub. Nenhum token/API key Claude, API paga, Actions, webhook ou login Claude é usado pelo script. Conectores podem variar por conta; o fluxo não depende deles.

Conversas gratuitas não têm o mesmo conjunto de instruções e base de conhecimento persistentes do Claude Projects. Mantenha uma conversa por departamento quando possível e use sempre os pacotes gerados para atualizar o contexto. Se começar conversa nova, gere/copiar o pacote de novo.

## Passo a passo

### 1. Registrar o pedido no GitHub

Abra o repositório e escolha **Issues → New issue → Solicitação do diretor**. Preencha o pedido original e critérios. A Issue é a referência de estado. Depois que o Orquestrador definir as tarefas menores, abra também uma Issue de entrega/atribuição por departamento ou use a Issue principal e subtarefas relacionadas. Os formulários ficam disponíveis depois que os arquivos forem integrados à branch padrão.

### 2. Preparar o JSON de despacho

No PowerShell, a partir da pasta do repositório:

```powershell
Copy-Item .\tasks\dispatch\TASK_TEMPLATE.json .\tasks\dispatch\abismo.json
notepad .\tasks\dispatch\abismo.json
```

Preencha `id`, `title`, `githubIssue`, `originalRequest`, `constraints`, `acceptanceCriteria` e `assignments`. Em cada atribuição, `department` deve ser exatamente o nome da pasta sob `agents/`. `taskBrief` descreve o trabalho específico e `dependsOn` registra dependências. Em `contextFiles`, liste caminhos relativos a arquivos de texto do repositório, se necessários.

### 3. Gerar os pacotes locais

```powershell
.\tools\Prepare-TeamDispatch.ps1 -TaskFile .\tasks\dispatch\abismo.json
```

Os pacotes ficam sob `work/dispatch/` (pasta ignorada pelo Git para evitar commits acidentais de cópias de contexto). O script não sobrescreve uma pasta existente; se a tarefa já foi gerada, escolha `-OutputDirectory .\work\dispatch\abismo-revisao2`.

### 4. Encaminhar manualmente

1. Cole `00-ORQUESTRADOR.md` na conversa gratuita do Orquestrador.
2. Revise o plano proposto e confirme os departamentos, dependências e critérios. O script não aprova decisões de produto.
3. Cole cada arquivo numerado na conversa da conta/departamento indicada.
4. Depois de revisar cada resposta, publique-a na Issue GitHub relacionada com o formulário **Entrega de especialista**. Inclua evidências reais e pendências.
5. Engenharia trabalha em branch/PR quando há implementação. QA testa a revisão identificável. O Orquestrador consolida e apresenta ao diretor.

### 5. Atualizar memória compartilhada

Após decisão do diretor, o Orquestrador registra as decisões duradouras em `TEAM_KNOWLEDGE.md` ou documentação apropriada e atualiza/fecha Issues. As cópias dos documentos dentro de um pacote representam o estado no instante em que o script foi executado; gere de novo se a documentação mudar.

## Limites e segurança

- O script só lê arquivos de texto dentro do repositório e cria arquivos novos no diretório de saída; não apaga nem altera arquivos-fonte.
- Revise os pacotes antes de colar em Claude, principalmente se adicionar contexto confidencial. Não inclua tokens, senhas ou dados de login nos arquivos.
- Não cole código ou dados privados sem verificar as regras de compartilhamento apropriadas.
- Não marque trabalho como distribuído até que a pessoa tenha colado o pacote na conversa correta. Não marque concluído sem evidência.
- O gerador não cria Issues automaticamente nem transmite conteúdo para GitHub/Claude. Isso evita depender de permissões, credenciais e APIs; o usuário publica as Issues e encaminha os pacotes.

## Alternativa: executar departamentos automaticamente por API

A primeira versão do runtime híbrido está em `runtime/`. Ela permite enviar uma tarefa JSON aos departamentos configurados por meio de uma API compatível com OpenAI, executar mais de um departamento ao mesmo tempo e salvar as entregas em `work/runs/`. Consulte `runtime/README.md`.

Esse caminho usa uma chave de API do provedor escolhido e não conecta as 11 contas pessoais do Claude. Para publicar resultados numa Issue, a opção `--publish` precisa ser informada explicitamente e requer um token GitHub com permissão mínima. Comece com poucos departamentos para controlar limites e revisar qualidade.

## Referências de uso

GitHub Issue Forms são definidos por arquivos YAML em `.github/ISSUE_TEMPLATE/` e transformam respostas dos campos em corpo de Issue. Consulte a documentação oficial antes de alterar o formato: https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms
