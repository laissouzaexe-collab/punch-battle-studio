# Runtime híbrido — Punch Battle Studio

Este é o primeiro executor local do estúdio. Ele lê uma tarefa JSON, carrega os prompts dos departamentos e o contexto oficial, chama um endpoint de chat compatível com OpenAI e salva cada entrega separadamente. Usa apenas APIs oficiais configuradas pelo usuário; não automatiza logins nem sessões pessoais do Claude.

## Requisitos

- Node.js 20 ou superior.
- Uma chave de API de um provedor compatível.
- Conexão com a internet durante a execução.

## Configuração

Na pasta raiz do repositório:

```powershell
Copy-Item .\runtime\.env.example .\runtime\.env
notepad .\runtime\.env
```

Preencha `AI_API_KEY` e confirme o modelo em `AI_MODEL`.

### Opção A — OpenRouter

- Base URL: `https://openrouter.ai/api/v1`
- Modelo: `openrouter/free` ou um ID de modelo gratuito terminado em `:free`.
- O plano gratuito tem limites de requisição e disponibilidade sujeitos a alteração. A página de limites atual indica até 20 requisições/minuto e 50/dia para variantes gratuitas, antes de eventual aumento por compra de créditos. O runtime aplica um limite local conservador, mas não consegue garantir cota do provedor.

### Opção B — Gemini API

- Base URL: `https://generativelanguage.googleapis.com/v1beta/openai`
- Modelo: escolha um modelo que esteja marcado como Free no painel/documentação atual da Gemini API.
- Atenção: no nível gratuito, a Google informa que o conteúdo enviado pode ser usado para melhorar os produtos. Não envie segredos, credenciais ou conteúdo que você não queira compartilhar com o provedor.

Não configure cartão, faturamento ou upgrade para testar. Confira sempre se o modelo escolhido está no nível gratuito antes de executar.

## Executar

O exemplo atual distribui a tarefa de teste pelos departamentos definidos em `tasks/dispatch/abismo.json`:

```powershell
cd .\runtime
npm run dispatch -- ..\tasks\dispatch\abismo.json
```

Os resultados ficam em `work/runs/<id>-<data>/`, fora do Git. Cada departamento recebe seu próprio prompt mestre, documentos compartilhados e briefing. A concorrência e o ritmo das chamadas são limitados pelas variáveis do `.env`.

Para publicar as entregas como comentários na Issue indicada no JSON, use explicitamente `--publish` e configure um token GitHub com permissão mínima de Issues: write:

```powershell
npm run dispatch -- ..\tasks\dispatch\abismo.json --publish
```

Sem `--publish`, nenhuma escrita é feita no GitHub. A execução não cria branches, não faz commits, não abre PRs e não altera arquivos do jogo.

## Limites atuais

- Esta versão executa os departamentos em paralelo, mas não implementa ainda dependências em múltiplas etapas; `dependsOn` é incluído como contexto para o especialista.
- Não há ferramenta automática para executar o Roblox Studio nem testar o jogo. Engenharia deve inspecionar o projeto real antes de propor alterações técnicas; QA não deve alegar testes que não executou.
- Os 11 projetos/contas pessoais gratuitos do Claude não são chamados por este runtime. Eles podem continuar como revisores ou especialistas manuais, sem automação de navegador, cookies ou senhas.
- Um único provedor pode limitar a quantidade de chamadas. Comece com uma tarefa pequena e 1–2 departamentos antes de escalar.
- As respostas geradas por IA são propostas até serem revisadas pelo diretor.

## Testes

```powershell
npm test
```
