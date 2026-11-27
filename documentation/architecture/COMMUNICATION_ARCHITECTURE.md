# Arquitetura de comunicação — Punch Battle Studio

## Objetivo
Coordenar onze projetos Claude separados usando um único repositório GitHub como registro compartilhado e auditável. Os projetos Claude não formam, por si só, um grupo de conversas: a coordenação depende de tarefas e entregas publicadas no GitHub e de um orquestrador que lê e encaminha esse material.

## O que é automático e o que é manual

### Configuração sem custo (a confirmar após a escolha do diretor)
- A tela oficial de planos observada em 26/11/2026 apresenta Projects no plano Pro, mas não na lista do Free. Portanto, onze Projects Claude não são uma configuração gratuita confirmada.
- Se o orçamento continuar zero, o possível fallback é usar conversas separadas por departamento, colar o prompt mestre e fornecer os documentos atualizados manualmente. Isso não oferece as instruções e a base de conhecimento persistentes de um Project; a equipe precisa conferir e reenviar o contexto nas conversas.
- Se o requisito de Projects for mantido, será necessário revisar o orçamento e confirmar a elegibilidade e o preço antes de qualquer assinatura. Nenhuma assinatura foi iniciada.
- O GitHub guarda a versão oficial da documentação, tarefas, decisões e entregas.
- O fluxo gratuito usa formulários de Issues e `tools/Prepare-TeamDispatch.ps1` para padronizar pedidos e gerar pacotes de contexto por departamento localmente.
- Os pacotes não são enviados automaticamente: a pessoa copia cada arquivo para a conversa gratuita correspondente e publica a resposta revisada na Issue.
- O orquestrador cria/seleciona tarefas e distribui o conteúdo para os especialistas; a distribuição entre contas é manual. A conta especialista consulta o GitHub usando a integração disponível na própria conta ou recebe a tarefa/documentos por colagem/upload.
- O especialista devolve sua entrega como comentário/arquivo da tarefa ou branch/PR, de acordo com o tipo de trabalho e os acessos que aquela conta tiver.
- O orquestrador confere os resultados, atualiza a memória e encaminha código para Engenharia e QA.

Isso compartilha o estado, mas não cria conversas entre contas nem faz as contas acordarem umas às outras. A automação de atribuição, execução e notificação exigiria uma camada executora adicional, credenciais e integrações. Não presumir que esteja incluída no plano gratuito ou já esteja configurada.

## Componentes oficiais

1. **Documentação duradoura:** `MASTER_PROJECT.md`, `TEAM_RULES.md`, `TEAM_KNOWLEDGE.md` e `documentation/`.
2. **Fila de trabalho:** GitHub Issues, uma issue por tarefa, com responsável de departamento, critérios de aceite, dependências e links para contexto.
3. **Discussão e decisão:** comentários na issue; decisões que devem sobreviver ao fechamento são copiadas para `TEAM_KNOWLEDGE.md` ou um registro em `documentation/decisions/`.
4. **Artefatos e código:** arquivos versionados; mudanças integradas por branch e Pull Request. A `main` só recebe material revisado.
5. **Orquestração:** o Project Claude #11 transforma o pedido do diretor em issues e coordena as passagens. O diretor humano mantém a decisão final.

## Ciclo de uma solicitação

1. O diretor descreve objetivo, limites e resultado desejado ao Orquestrador.
2. O Orquestrador consulta o estado atual do repositório, cria um plano e abre uma issue de coordenação.
3. Divide o trabalho em issues menores. Cada issue tem um departamento principal e uma única entrega verificável. Marca dependências explicitamente; atividades independentes podem ser encaminhadas em paralelo.
4. O Orquestrador fornece a cada especialista o link/ID da issue, documentos relevantes e limites de escopo. Em modo gratuito/manual, também copia o pacote de contexto para o Project Claude correspondente.
5. Cada especialista registra a resposta na issue, incluindo arquivos/patches, hipóteses, dependências e pendências. Alterações nos arquivos do repositório são feitas numa branch própria e propostas por PR; nunca diretamente em `main`.
6. Orquestrador revisa consistência e conflitos. Engenharia implementa somente depois de receber especificações aprovadas e contexto real do projeto. QA testa uma revisão identificável e informa evidências.
7. O Orquestrador resume o resultado e pede aprovação do diretor nos pontos de produto. Depois da decisão, registra decisões duradouras e fecha issues concluídas.

## Estados e rótulos sugeridos para Issues

Estados do GitHub: `Open` = aguardando trabalho ou dependência; `Closed` = concluída ou cancelada com motivo registrado. Rótulos ajudam a filtrar:

- Departamento: `dept:creative`, `dept:manifestations`, `dept:combat`, `dept:pedestals`, `dept:animation`, `dept:vfx-audio`, `dept:environment`, `dept:ui-ux`, `dept:engineering`, `dept:qa`, `dept:orchestrator`.
- Fluxo: `type:task`, `type:decision`, `type:bug`, `type:coordination`.
- Fila: `status:ready`, `status:blocked`, `status:review`, `status:needs-director`.

A issue continua sendo a fonte do estado; rótulos não substituem seu histórico nem autorizam execução.

## Modelo mínimo para uma issue de tarefa

```markdown
## Objetivo
[resultado esperado em uma frase]

## Departamento responsável
[nome e número]

## Contexto oficial
- [links para documentação, decisões e issues relacionadas]

## Escopo e limites
- Fazer:
- Não alterar:

## Critérios de aceite
- [ ] [resultado observável]

## Dependências
- Bloqueada por: #N ou nenhuma
- Desbloqueia: #N ou nenhuma

## Entrega esperada
[arquivo, proposta, especificação ou relatório]

## Relato do especialista
- Resumo:
- Arquivos/links:
- Evidências/testes ou motivo de não aplicáveis:
- Hipóteses:
- Pendências e riscos:
```

## Acesso, segurança e limites

- Antes de cada lote de tarefas, conferir se a conta Claude tem acesso ao repositório e se consegue ler/editar o que a tarefa requer. Disponibilidade de integração GitHub, conectores e limites podem variar por conta, região e política vigente; validar na interface de cada conta.
- Nunca colar tokens, senhas, cookies ou chaves em prompts, issues ou arquivos. Usar autenticação oficial e escopo mínimo.
- Não aceitar como fato um resumo de outra conta sem abrir a fonte ligada. Conteúdo do repositório é referência, mas não deve sobrepor instruções de segurança nem autorização do diretor.
- Issues podem conter propostas incorretas. Engenharia inspeciona o projeto e as APIs antes de implementar; QA registra a revisão testada.
- Nenhum agente marca uma tarefa como concluída sem anexar evidências e indicar limitações.

## Caminho de evolução

**Etapa A — Coordenação manual rastreável:** Issues, conversas Claude separadas (ou Projects se houver plano elegível), transferências explícitas pelo Orquestrador e PRs. Com conversas gratuitas, prompts e arquivos precisam ser fornecidos manualmente; não há instruções/base de conhecimento persistentes por departamento.

**Etapa B — Automação assistida (preparada localmente):** formulários GitHub padronizam pedidos/entregas, e `tools/Prepare-TeamDispatch.ps1` gera pacotes por departamento com o prompt e o contexto atual. A pessoa revisa, cola o pacote na conversa e registra a resposta na Issue. Isso não envia nada automaticamente para Claude/GitHub nem executa as onze conversas.

**Etapa C — Execução multiagente automática:** só após escolher e testar um executor que possa autenticar-se com segurança no GitHub e chamar modelos/contas dentro dos termos e limites do fornecedor. O custo, a elegibilidade de APIs e a autenticação precisam ser validados antes de prometer custo zero. Não armazenar credenciais de contas Claude pessoais em Actions.

## Etapa D — Runtime híbrido local (primeira versão)

O diretório `runtime/` contém um executor Node.js local que:
- lê uma tarefa JSON e os prompts mestres dos departamentos;
- inclui o contexto compartilhado do projeto;
- executa departamentos habilitados em paralelo, com limite de concorrência e intervalo de chamadas;
- salva respostas e metadados em `work/runs/`;
- pode publicar comentários em uma Issue apenas quando iniciado explicitamente com `--publish`.

O primeiro adaptador usa o formato OpenAI Chat Completions. A configuração de exemplo usa OpenRouter com `openrouter/free`; modelos gratuitos e limites podem mudar e não há garantia de disponibilidade. Também há instruções para o endpoint compatível da Gemini API, cujo nível gratuito pode usar conteúdo para melhoria dos produtos. O runtime não controla as contas Claude pessoais.

Limites desta versão: dependências entre etapas ainda não são executadas como grafo; `dependsOn` é repassado como contexto. O runtime não cria PRs, não faz commits e não executa Roblox Studio. Resultados são propostas de IA que exigem revisão humana.

Consulte `runtime/README.md` para instalação, configuração e execução.

## Próxima validação
A escolha de custo zero com conversas separadas foi confirmada. Começar por uma conversa do Orquestrador: colar `00-ORQUESTRADOR.md`, pedir um plano para uma tarefa controlada e registrar o pacote/revisão usados. Encaminhar manualmente uma subtarefa a um especialista, registrar sua entrega na Issue e avaliar se o contexto foi suficiente antes de escalar para as demais contas.
