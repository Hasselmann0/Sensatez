# FEAT-001 — Análise de Ambiente com IA em Lotes (Map-Reduce Assíncrono + Resiliência Anti-503)

## 1. Resumo da Mudança & Análise de Impacto

### Objetivo
Evoluir o Assistente de IA do módulo de vistorias (`Sensatez.Api` + `sensatez-vistoria-ui`) para:
1. **Analisar todas as fotos do ambiente** (ex.: 21 fotos em produção) em **lotes sequenciais de 6 fotos** (teto configurável de **30 fotos / 5 lotes**), usando arquitetura **Map-Reduce 100% server-side** via **Job Assíncrono em memória com TTL + Polling (`202 Accepted`)**.
2. **Eliminar quedas por HTTP `503` da API Gemini** adicionando **retry com backoff exponencial + jitter**, **fallback automático de modelo**, **log sanitizado do erro do Google** e mapeamento HTTP `503` sem o título confuso *"Regra de negócio violada"*.
3. **Exibir progresso real por lote/fotos no PWA**, resistente a oscilação de 4G ou bloqueio de tela em campo.

### O que Muda vs. O que Permanece Intacto
- **Muda:**
  - `GeminiOptions` e `appsettings.json` ganham configuração de lotes (`BatchSize`, `MaxTotalPhotosPerAnalysis`), cadeia de fallback (`FallbackModels`), retentativas (`MaxTransientRetries`) e TTL/concorrência de jobs.
  - `GeminiInspectionAiService` ganha camada resiliente anti-503 e motor Map-Reduce (lotes de 6 fotos + consolidação final somente texto quando houver 2+ lotes).
  - Novo fluxo assíncrono em memória (`POST .../analyze-ai/jobs` → `202 Accepted` + `GET .../analyze-ai/jobs/{jobId}`), processado por `BackgroundService` (`Channel<T>` bounded).
  - `RoomEditorComponent` e `InspectionStore` no PWA consomem o job com polling resiliente e exibem o **Card de Progresso Integrado (Proposta A)**.
- **Permanece Intacto (Zero Regressão):**
  - **Zero migration no Turso** (estado do job fica em memória com TTL de 15 min e limite de capacidade).
  - Contrato final `AiRoomAnalysisResponse` continua retrocompatível (novos campos de telemetria são opcionais/aditivos).
  - Revisão humana obrigatória no PWA (`applyAiAnalysis` apenas preenche o rascunho local; nada é persistido no banco antes de *"Salvar Ambiente"* / confirmação das legendas).
  - Endpoint síncrono existente `POST /api/inspections/{id}/rooms/{roomId}/analyze-ai` permanece funcional.
  - Upload de fotos no Cloudflare R2, compressão no navegador e gerador de PDF permanecem intactos.

### Decisão Visual Aprovada
- **Proposta A — Card de Progresso Integrado (Compacto)** aprovada pelo usuário no comparativo interativo Antes vs. Depois (`ai-batch-progress-comparison.html`, criado como alternativa imediata após o MCP do Paper.design atingir o limite semanal gratuito).
- Tokens obrigatórios de `sensatez-vistoria-ui/src/styles/_tokens.scss`: `--dark-bg` (`#0d0d10`), `--dark-card` (`#151519`), `--dark-border` (`#262630`), `--dark-text` (`#f4f4f5`), `--dark-muted` (`#a1a1aa`), `--brand-gold` (`#d4a872`), `--brand-gold-dark` (`#b8864b`), `--status-bom` (`#10b981`).

---

## 2. Tabela Resumo das Tasks

| Status | ID | Título | Tier / Effort | Escopo |
| :---: | :---: | :--- | :---: | :---: |
| [x] | `TASK-01` | Exceção 503, opções de lote/resiliência e DTOs de Job IA | `flash` | Back |
| [x] | `TASK-02` | Resiliência anti-503 no `GeminiInspectionAiService` (Retry + Fallback + Log) | `critico` | Back |
| [x] | `TASK-03` | Motor Map-Reduce em lotes (6 em 6, até 30 fotos) no `GeminiInspectionAiService` | `critico` | Back |
| [x] | `TASK-04` | Store de Jobs em memória com TTL, Worker (`BackgroundService`) e Endpoints | `critico` | Back |
| [x] | `TASK-05` | Contratos, Polling resiliente e `SKIP_ERROR_TOAST` no PWA Angular | `flash` | Front |
| [x] | `TASK-06` | UI da Proposta A (Card de Progresso Integrado) no `RoomEditorComponent` + Docs | `flash` | Front / Docs |
| [x] | `TASK-SEC` | Auditoria de Segurança Pré-Push (`agent_security`) | `critico` | Sec |

---

## 3. Lista de Tasks em Zero-Break Order

### [x] TASK-01: Exceção 503, opções de lote/resiliência e DTOs de Job IA

- ⚡ **Tier / Effort Sugerido:** `flash` — criação direta de exceção, propriedades de opções, DTOs e interface sem lógica concorrente complexa.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Hoje qualquer falha do Google Gemini lança `BusinessRuleException`, fazendo o middleware devolver `409 Conflict` com título *"Regra de negócio violada"*. Nesta task preparamos a base limpa (exceção `503`, novas configurações em `GeminiOptions` e contratos de Job/Progresso) sem alterar ainda o comportamento em execução, garantindo compilação limpa a cada passo.
- 📍 **Arquivos a criar/editar:**
  - Criar: `src/Sensatez.Application/Exceptions/ExternalServiceUnavailableException.cs`
  - Editar: `src/Sensatez.Api/Middlewares/ExceptionHandlingMiddleware.cs`
  - Editar: `src/Sensatez.Infra/AI/GeminiOptions.cs`
  - Editar: `src/Sensatez.Api/appsettings.json`
  - Editar: `src/Sensatez.Application/DTOs/Responses/InspectionResponses.cs`
  - Criar: `src/Sensatez.Application/AI/IInspectionAiJobService.cs`
  - Editar: `src/Sensatez.Application/AI/IInspectionAiService.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Criar `ExternalServiceUnavailableException(string message, Exception? innerException = null) : Exception(message, innerException)` no namespace `Sensatez.Application.Exceptions`.
  2. Em `ExceptionHandlingMiddleware.cs`, mapear `ExternalServiceUnavailableException => (StatusCodes.Status503ServiceUnavailable, "Serviço temporariamente indisponível")` preservando `ex.Message` no `detail`.
  3. Em `GeminiOptions.cs` e `appsettings.json` (seção `"Ai"`), manter os campos atuais e adicionar:
     ```csharp
     public int BatchSize { get; set; } = 6; // fallback para MaxPhotosPerRequest se BatchSize <= 0
     public int MaxTotalPhotosPerAnalysis { get; set; } = 30;
     public int MaxTransientRetries { get; set; } = 2;
     public int JobTtlMinutes { get; set; } = 15;
     public int MaxConcurrentJobs { get; set; } = 2;
     public string[] FallbackModels { get; set; } = ["gemini-2.5-flash-lite"];
     ```
  4. Em `InspectionResponses.cs`:
     - Estender `AiRoomAnalysisResponse` com parâmetros opcionais ao final (retrocompatíveis):
       ```csharp
       public record AiRoomAnalysisResponse(
           Guid RoomId,
           string ModelUsed,
           IReadOnlyList<AiChecklistSuggestionResponse> ChecklistSuggestions,
           IReadOnlyList<AiPhotoCaptionSuggestionResponse> PhotoCaptionSuggestions,
           int AnalyzedPhotosCount = 0,
           int TotalPhotosInRoom = 0,
           int BatchesProcessed = 1);
       ```
     - Adicionar DTOs do Job:
       ```csharp
       public record AiRoomAnalysisJobResponse(
           Guid JobId,
           Guid InspectionId,
           Guid RoomId,
           string Status, // "Queued" | "ProcessingBatches" | "Consolidating" | "Completed" | "Failed"
           int TotalPhotos,
           int ProcessedPhotos,
           int CurrentBatch,
           int TotalBatches,
           string? StageMessage,
           string? ErrorMessage,
           AiRoomAnalysisResponse? Result,
           DateTime CreatedAtUtc,
           DateTime UpdatedAtUtc);
       ```
  5. Em `IInspectionAiService.cs`, adicionar `AiBatchProgressUpdate` record e método:
     ```csharp
     public record AiBatchProgressUpdate(
         string Status,
         int CurrentBatch,
         int TotalBatches,
         int ProcessedPhotos,
         int TotalPhotos,
         string StageMessage);

     Task<AiRoomAnalysisResponse> AnalyzeRoomAsync(
         Guid inspectionId,
         Guid roomId,
         IProgress<AiBatchProgressUpdate>? progress,
         CancellationToken ct = default);
     ```
     (Mantendo a assinatura anterior `AnalyzeRoomAsync(Guid inspectionId, Guid roomId, CancellationToken ct = default)` ou usando parâmetro opcional `IProgress<AiBatchProgressUpdate>? progress = null` — preferir sobrecarga/opcional sem quebrar quem já chama).
  6. Criar `IInspectionAiJobService`:
     ```csharp
     public interface IInspectionAiJobService
     {
         Task<AiRoomAnalysisJobResponse> EnqueueRoomAnalysisAsync(
             Guid inspectionId,
             Guid roomId,
             Guid requestedByUserId,
             CancellationToken ct = default);

         AiRoomAnalysisJobResponse GetJobStatus(
             Guid inspectionId,
             Guid roomId,
             Guid jobId,
             Guid requestedByUserId);
     }
     ```
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Deve compilar com `0 Error(s)`.
- 💾 **Git Commit:**
  `feat(ai): add 503 exception, batch resilience options and async AI job contracts`

---

### [x] TASK-02: Resiliência anti-503 no `GeminiInspectionAiService` (Retry + Backoff + Fallback + Log)

- ⚡ **Tier / Effort Sugerido:** `critico` — envolve timeouts por tentativa, cancelamento cooperativo, política de backoff com jitter, fallback de modelo e sanitização de logs externos.
- 🎯 **Por quê (Didático — Nível Júnior):**
  A causa imediata do erro em produção foi o Gemini retornar HTTP `503` sem nenhuma retentativa nem plano B. Além disso, se deixarmos o `HttpClient.Timeout` fixo em 45s para toda a chamada com retries, um backoff pode estourar o timeout global do `HttpClient`. Precisamos de timeout **por tentativa** via `CancellationTokenSource.CreateLinkedTokenSource`, retry exponencial com jitter e fallback para o próximo modelo configurado, logando o motivo sanitizado do Google.
- 📍 **Arquivos a criar/editar:**
  - Editar: `src/Sensatez.Infra/AI/GeminiInspectionAiService.cs`
  - Editar: `src/Sensatez.Api/Program.cs` (configurar `HttpClient.Timeout = Timeout.InfiniteTimeSpan` e deixar o timeout por tentativa controlado pelo serviço via `GeminiOptions.TimeoutSeconds`, evitando cancelamento prematuro entre lotes/retries)
- 💻 **Especificação Técnica & Código Base:**
  1. Montar helper `ResolveModelChain(GeminiOptions opts)`:
     - Começa com `opts.Model` (ou `DefaultModel` se vazio), seguido por `opts.FallbackModels` (trim, ignora vazios, deduplica case-insensitive).
  2. Criar método `SendGenerateContentWithResilienceAsync(IReadOnlyList<string> modelChain, string apiKey, object payload, int perAttemptTimeoutSeconds, int maxRetries, CancellationToken ct)` retornando `(string ResponseJson, string ModelUsed)`:
     - Para cada `model` em `modelChain`:
       - Loop `attempt = 0 .. maxRetries`:
         - Recriar `HttpRequestMessage` e `JsonContent` a cada tentativa (um `HttpRequestMessage` não pode ser reenviado no .NET).
         - Usar `using var attemptCts = CancellationTokenSource.CreateLinkedTokenSource(ct); attemptCts.CancelAfter(TimeSpan.FromSeconds(perAttemptTimeoutSeconds));`
         - Status transitórios elegíveis a retry: `503 ServiceUnavailable`, `502 BadGateway`, `504 GatewayTimeout`, `500 InternalServerError` e `HttpRequestException` / timeout de tentativa (quando `!ct.IsCancellationRequested`).
         - **Não** fazer retry em `400`, `401`, `403`, `404` (exceto tentar próximo modelo da cadeia caso `404` por modelo depreciado!).
         - Em `429 TooManyRequests`: respeitar `Retry-After` se ≤ 5s para 1 retry curto ou tentar próximo modelo de fallback antes de falhar.
         - Delay exponencial com jitter: `TimeSpan.FromMilliseconds(1500 * Math.Pow(2, attempt) + Random.Shared.Next(150, 550))`.
         - Ao receber status de erro, ler no máximo `2048` bytes do corpo e extrair apenas `error.status` e `error.message` (truncado em 240 chars e sanitizado contra quebra de linha/log forging) para registrar no `ILogger`:
           `API Gemini retornou HTTP {StatusCode} ({GeminiStatus}: {GeminiMessage}) para o modelo {Model} (tentativa {Attempt}/{TotalAttempts}).`
     - Se todos os modelos/tentativas falharem por indisponibilidade/timeout/comunicação, lançar `ExternalServiceUnavailableException` (HTTP `503`) com mensagem amigável em PT-BR (em vez de `BusinessRuleException`).
  3. Atualizar `Program.cs` no `AddHttpClient<IInspectionAiService, GeminiInspectionAiService>`:
     - Manter `BaseAddress = new Uri("https://generativelanguage.googleapis.com/")`.
     - Definir `client.Timeout = Timeout.InfiniteTimeSpan;` (pois cada tentativa já aplica `TimeoutSeconds` via `CancellationTokenSource`).
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Conferir que `AnalyzeRoomAsync` continua compilando, devolve `ModelUsed` real (incluindo se usou fallback) e mapeia erros transitórios para `ExternalServiceUnavailableException`.
- 💾 **Git Commit:**
  `fix(ai): add exponential backoff retry, model fallback and sanitized error logging for Gemini 503`

---

### [x] TASK-03: Motor Map-Reduce em lotes (6 em 6, até 30 fotos) no `GeminiInspectionAiService`

- ⚡ **Tier / Effort Sugerido:** `critico` — núcleo da arquitetura Map-Reduce (gestão de memória no Render 512 MB, chunking, prompts seguros anti-prompt-injection e consolidação por severidade).
- 🎯 **Por quê (Didático — Nível Júnior):**
  Se baixarmos todas as 21–30 fotos de uma vez para Base64, o processo no Render (512 MB RAM) pode dar Out-of-Memory e o payload excede o limite de 6 MB. Processando **1 lote de 6 fotos por vez** e descartando os bytes antes do próximo lote, mantemos o pico de memória idêntico ao de 6 fotos e ainda geramos legendas para todas as 21–30 fotos + um checklist único e coerente via fase Reduce.
- 📍 **Arquivos a criar/editar:**
  - Editar: `src/Sensatez.Infra/AI/GeminiInspectionAiService.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Determinar limites a partir de `GeminiOptions`:
     - `batchSize = Math.Clamp(geminiOptions.BatchSize > 0 ? geminiOptions.BatchSize : geminiOptions.MaxPhotosPerRequest, 1, 6)`
     - `maxTotalPhotos = Math.Clamp(geminiOptions.MaxTotalPhotosPerAnalysis > 0 ? geminiOptions.MaxTotalPhotosPerAnalysis : 30, batchSize, 48)`
     - Selecionar fotos ordenadas por `(SortOrder, TakenAt, Id)` com `.Take(maxTotalPhotos).ToList()`.
     - Dividir em `batches = selectedPhotos.Chunk(batchSize).ToList()`.
  2. **Fase MAP (loop por lote `batchIndex = 0 .. batches.Count - 1`):**
     - Reportar progresso antes de cada lote:
       `progress?.Report(new AiBatchProgressUpdate("ProcessingBatches", batchIndex + 1, batches.Count, processedPhotos, selectedPhotos.Count, $"Analisando lote {batchIndex + 1} de {batches.Count}..."))`
     - Baixar **somente** as fotos do lote atual (`DownloadPhotosSequentiallyAsync` com o teto de 6 MB **por lote**).
     - Chamar `BuildRequestPayload` + `SendGenerateContentWithResilienceAsync` + `ParseGeminiResponse`.
     - Mapear imediatamente as `photoCaptionSuggestions` deste lote (vinculando `PhotoId` correto das fotos do lote) e guardar os achados de checklist do lote (`BatchChecklistSummary(batchNumber, suggestions)`).
     - Atualizar `processedPhotos += batch.Length` e reportar progresso atualizado.
     - Ao sair do escopo da iteração, liberar referências de `encodedPhotos` e `requestPayload` para coleta de lixo antes do próximo lote.
  3. **Fase REDUCE (Consolidação):**
     - Se `batches.Count == 1`: pular Reduce e retornar o `AiRoomAnalysisResponse` direto com `(AnalyzedPhotosCount: selectedPhotos.Count, TotalPhotosInRoom: room.Photos.Count, BatchesProcessed: 1)`.
     - Se `batches.Count > 1`:
       - Reportar progresso: `progress?.Report(new AiBatchProgressUpdate("Consolidating", batches.Count, batches.Count, selectedPhotos.Count, selectedPhotos.Count, "Consolidando checklist de todos os lotes..."))`.
       - Montar `BuildConsolidationPayload(room, categories, batchSummaries)` (**somente texto, sem imagens**), instruindo o modelo com o mesmo `responseSchema` (apenas `checklistSuggestions`) e regras oficiais:
         - Dados de entrada isolados em `<achados_por_lote_somente_dados>` (anti-prompt-injection).
         - **Regra de severidade:** se uma categoria apresentou `Poor` em qualquer lote e `Good` em outro, prevalece `Poor` (unificando os detalhes relevantes); `Regular` prevalece sobre `Good`; `NotTested` permanece se não houver teste explícito nas notas rápidas.
         - `maxOutputTokens = 2048`, `temperature = 0.15`.
       - Chamar `SendGenerateContentWithResilienceAsync` para consolidar.
       - **Fallback defensivo:** caso a chamada Reduce falhe mesmo após retries, aplicar um merge determinístico local (`MergeBatchSuggestionsDeterministically` usando ranking de severidade `Poor > Regular > Good > NotTested > NotApplicable` e concatenando observações distintas) para **nunca jogar fora** o trabalho já concluído nos N lotes!
  4. **Concorrência:** remover o `GlobalAiConcurrencyGate` bloqueante de espera `0` quando chamado pelo Worker (ou torná-lo compatível com `MaxConcurrentJobs = 2` com espera curta controlada), evitando falsos erros de concorrência quando dois vistoriadores analisam ao mesmo tempo.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Validar revisão de lógica: 1 lote → 1 chamada Gemini; 21 fotos → 4 lotes de (6+6+6+3) + 1 chamada texto de consolidação; memória liberada a cada lote.
- 💾 **Git Commit:**
  `feat(ai): implement map-reduce batch photo analysis up to 30 photos per room`

---

### [x] TASK-04: Store de Jobs em memória com TTL, Worker (`BackgroundService`) e Endpoints

- ⚡ **Tier / Effort Sugerido:** `critico` — envolve concorrência (`ConcurrentDictionary`, `Channel<T>`), ciclo de vida de `IServiceScopeFactory`, prevenção de IDOR, idempotência por ambiente e limite de memória no Render.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Em vistorias com 21 fotos, a análise leva ~20–45 segundos. Manter um HTTP `POST` aberto por tanto tempo arrisca timeout de proxy no Render e quebra se o celular do vistoriador bloquear a tela ou perder 4G por 5 segundos. Com um `BackgroundService` + `Channel<T>` e polling `GET`, o `POST` responde em milissegundos (`202 Accepted`) e o processamento termina no servidor com segurança.
- 📍 **Arquivos a criar/editar:**
  - Criar: `src/Sensatez.Infra/AI/InMemoryInspectionAiJobService.cs`
  - Criar: `src/Sensatez.Infra/AI/InspectionAiJobWorker.cs`
  - Editar: `src/Sensatez.Api/Controllers/InspectionsController.cs`
  - Editar: `src/Sensatez.Api/Program.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. **`InMemoryInspectionAiJobService`** (registrado como `Singleton`, implementando `IInspectionAiJobService`):
     - Estrutura interna `AiJobRecord` (com `JobId`, `InspectionId`, `RoomId`, `RequestedByUserId`, `Status`, contadores, `StageMessage`, `ErrorMessage`, `Result`, `CreatedAtUtc`, `UpdatedAtUtc`, `ExpiresAtUtc`).
     - `ConcurrentDictionary<Guid, AiJobRecord>` com limpeza oportunista de itens expirados (`JobTtlMinutes = 15`) e teto rígido `MaxStoredJobs = 200` (removendo concluídos mais antigos se atingir o teto).
     - `Channel<Guid>` bounded (`Capacity = 50`, `FullMode = BoundedChannelFullMode.DropWrite`) — se a fila estiver cheia, lançar `ExternalServiceUnavailableException` (`503`).
     - **Validação síncrona no `EnqueueRoomAnalysisAsync`:** antes de enfileirar, validar configuração da IA/R2, existência e status da vistoria/ambiente e que `room.Photos.Count > 0` (para erros óbvios voltarem imediatamente no `POST`).
     - **Idempotência:** se já existir um job ativo (`Queued` / `ProcessingBatches` / `Consolidating`) para o mesmo `(InspectionId, RoomId, RequestedByUserId)`, retornar esse mesmo job em vez de duplicar chamadas caras ao Gemini.
     - **Segurança (Anti-IDOR) no `GetJobStatus`:** verificar `job.InspectionId == inspectionId && job.RoomId == roomId && job.RequestedByUserId == requestedByUserId`; caso contrário lançar `NotFoundException`.
  2. **`InspectionAiJobWorker : BackgroundService`:**
     - Executa até `MaxConcurrentJobs` (padrão `2`) consumidores paralelos lendo do `Channel<Guid>`.
     - Para cada `jobId`: cria `using var scope = serviceScopeFactory.CreateScope()`, resolve `IInspectionAiService`, chama `AnalyzeRoomAsync(job.InspectionId, job.RoomId, progress, stoppingToken)` atualizando o `AiJobRecord` a cada callback de progresso.
     - Ao concluir: grava `Status = "Completed"`, `Result = analysis`, `StageMessage = "Análise concluída."`.
     - Em `BusinessRuleException` / `ExternalServiceUnavailableException` / `NotFoundException`: grava `Status = "Failed"`, `ErrorMessage = ex.Message`.
     - Em exceção inesperada: loga `LogError` com stacktrace no servidor e grava `Status = "Failed"`, `ErrorMessage = "Ocorreu um erro interno ao concluir a análise por IA. Tente novamente."` (nunca vaza detalhes internos).
  3. **Endpoints em `InspectionsController.cs`:**
     - `POST /api/inspections/{id:guid}/rooms/{roomId:guid}/analyze-ai/jobs` (`[EnableRateLimiting("ai-vision")]`) → retorna `StatusCode(StatusCodes.Status202Accepted, job)`.
     - `GET /api/inspections/{id:guid}/rooms/{roomId:guid}/analyze-ai/jobs/{jobId:guid}` (sem o rate limit apertado de `ai-vision`, pois é polling leve a cada 2s; adicionar policy dedicada `"ai-job-poll"` com ex. `60 req/min` por usuário em `Program.cs`).
     - Manter o endpoint antigo `POST /api/inspections/{id:guid}/rooms/{roomId:guid}/analyze-ai` intacto.
  4. **DI em `Program.cs`:**
     - Registrar `InMemoryInspectionAiJobService` como singleton (`AddSingleton<InMemoryInspectionAiJobService>()` + `AddSingleton<IInspectionAiJobService>(sp => sp.GetRequiredService<InMemoryInspectionAiJobService>())`).
     - Registrar `builder.Services.AddHostedService<InspectionAiJobWorker>();`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Testar via Swagger/HTTP local (se disponível) ou revisar fluxo completo `POST .../analyze-ai/jobs` (202) → `GET .../analyze-ai/jobs/{jobId}` (200) + tentativa de acesso com outro usuário/roomId (404).
- 💾 **Git Commit:**
  `feat(api): add async in-memory AI analysis job queue, worker and polling endpoints`

---

### [x] TASK-05: Contratos, Polling resiliente e `SKIP_ERROR_TOAST` no PWA Angular

- ⚡ **Tier / Effort Sugerido:** `flash` — extensão padronizada de interfaces TS, adapter HTTP, interceptor token e lógica de polling na `InspectionStore`.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Se o celular perder 4G por 4 segundos durante uma vistoria, o `problemDetailsInterceptor` hoje dispara um toast vermelho de *"Sem conexão"* para cada tentativa do polling. Usando um `HttpContextToken` (`SKIP_ERROR_TOAST`) nas chamadas de polling e tolerando até 4 falhas transitórias consecutivas na `InspectionStore`, o app recupera a análise silenciosamente assim que o sinal voltar.
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-vistoria-ui/src/app/domain/models/inspection.model.ts`
  - Editar: `sensatez-vistoria-ui/src/app/domain/ports/inspection.port.ts`
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/http/problem-details.interceptor.ts`
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/adapters/http-inspection.adapter.ts`
  - Editar: `sensatez-vistoria-ui/src/app/application/stores/inspection.store.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `inspection.model.ts`:
     - Adicionar campos opcionais em `AiRoomAnalysisResponse`: `analyzedPhotosCount?: number; totalPhotosInRoom?: number; batchesProcessed?: number;`.
     - Criar tipo `AiRoomAnalysisJobStatus = 'Queued' | 'ProcessingBatches' | 'Consolidating' | 'Completed' | 'Failed'` e interface `AiRoomAnalysisJobResponse`.
  2. Em `problem-details.interceptor.ts`:
     - Exportar `export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);`.
     - Quando `req.context.get(SKIP_ERROR_TOAST)` for `true` e `err.status !== 401`, não disparar `notification.error`/`warning` (apenas propagar o erro para o chamador decidir).
  3. Em `InspectionPort` e `HttpInspectionAdapter`:
     - `startRoomAiAnalysisJob(inspectionId: string, roomId: string): Observable<AiRoomAnalysisJobResponse>` (`POST .../analyze-ai/jobs`, `{}`).
     - `getRoomAiAnalysisJob(inspectionId: string, roomId: string, jobId: string): Observable<AiRoomAnalysisJobResponse>` (`GET .../analyze-ai/jobs/{jobId}` com `context: new HttpContext().set(SKIP_ERROR_TOAST, true)`).
  4. Em `InspectionStore`:
     - Adicionar signal `readonly activeAiJob = this._activeAiJob.asReadonly();` (`AiRoomAnalysisJobResponse | null`).
     - Atualizar `analyzeRoomWithAiAsync(inspectionId, roomId)`:
       - Dispara `startRoomAiAnalysisJob`.
       - Atualiza `_activeAiJob` e faz loop de polling a cada `2000ms` (limite total defensivo de `180s`).
       - Tolera até `4` erros transitórios consecutivos (`status === 0 || status >= 500`) no `GET` antes de abortar com toast amigável.
       - Se `job.status === 'Completed' && job.result`: grava `_lastAiAnalysis`, limpa `_activeAiJob` e retorna `job.result`.
       - Se `job.status === 'Failed'`: exibe `this.notification.error(job.errorMessage || '...', 'Serviço de IA indisponível')`, limpa `_activeAiJob` e retorna `null`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  npm --prefix sensatez-vistoria-ui run build
  ```
  Deve compilar sem erros de TypeScript ou bundle.
- 💾 **Git Commit:**
  `feat(vistoria-ui): add async AI job polling with transient network resilience`

---

### [x] TASK-06: UI da Proposta A (Card de Progresso Integrado) no `RoomEditorComponent` + Docs

- ⚡ **Tier / Effort Sugerido:** `flash` — sincronização única do design aprovado (**Proposta A**) para o template Tailwind/Angular com os tokens de `_tokens.scss` e atualização da documentação de deploy.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Com o polling já alimentando `inspectionStore.activeAiJob()`, basta conectar o template do `RoomEditorComponent` ao layout da **Proposta A** aprovada, dando feedback claro de lote/fotos/consolidação sem quebrar a revisão humana antes de salvar o ambiente.
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-vistoria-ui/src/app/presentation/components/room-editor/room-editor.component.ts`
  - Editar: `docs/tecnica/PLANO_DEPLOY_PRODUCAO.md`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `room-editor.component.ts`, criar computeds:
     - `currentRoomAiJob`: retorna `inspectionStore.activeAiJob()` quando `roomId === this.room().id`.
     - `aiProgressPercent`: calcula `%` suave (`Queued` → `8%`, `ProcessingBatches` → proporcional `10%..85%` conforme `processedPhotos / totalPhotos`, `Consolidating` → `92%`).
     - `plannedAiPhotosCount`: `Math.min(this.room().photos.length, 30)`.
  2. Substituir o bloco do botão IA (linhas ~395–430) implementando fielmente a **Proposta A** com tokens de `_tokens.scss`:
     - **Quando ocioso (`!isAnalyzingThisRoom()`):** botão `min-h-[48px] flex items-center justify-between px-3.5 rounded-[12px] border border-[var(--brand-gold)] bg-[var(--brand-gold)]/10 text-[var(--brand-gold)]` com ícone + `"Analisar Ambiente com IA"` à esquerda e pill `{{ room().photos.length }} {{ room().photos.length === 1 ? 'foto' : 'fotos' }}` à direita (e aviso discreto abaixo apenas se `room().photos.length > 30`: *"Serão analisadas as 30 primeiras fotos em 5 lotes."*).
     - **Quando `isAnalyzingThisRoom()`:** card compacto `rounded-[12px] p-3.5 bg-[var(--dark-card)] border border-[var(--brand-gold)]/55 flex flex-col gap-2.5`:
       - Cabeçalho: spinner dourado + título dinâmico (`Consolidando checklist...` na fase `Consolidating`, ou `Analisando fotos com IA` nas demais) + pill à direita (`Lote X/Y` em dourado ou `N/N fotos` em `var(--status-bom)` na consolidação).
       - Barra de progresso linear `h-1.5 rounded-full bg-[var(--dark-border)]` com preenchimento `bg-gradient-to-r from-[var(--brand-gold-dark)] to-[var(--brand-gold)]` na largura `[style.width.%]="aiProgressPercent()"`.
       - Rodapé: `{{ processedPhotos }} de {{ totalPhotos }} fotos analisadas` à esquerda + `{{ aiProgressPercent() }}%` à direita, e linha auxiliar (`Próxima etapa: consolidação do checklist` quando `totalBatches > 1` e ainda em lotes, ou `Unificando achados dos Y lotes` na consolidação).
     - **Em `applyAiAnalysis(analysis)`:** enriquecer `aiReviewNotice` com cobertura real quando `analysis.analyzedPhotosCount` estiver presente (ex.: `"Todas as 21 fotos (4 lotes) foram analisadas e consolidadas..."`).
  3. Em `docs/tecnica/PLANO_DEPLOY_PRODUCAO.md`, documentar as novas variáveis opcionais do Render:
     - `Ai__FallbackModels__0` (ex.: `gemini-2.5-flash-lite`)
     - `Ai__BatchSize` (padrão `6`)
     - `Ai__MaxTotalPhotosPerAnalysis` (padrão `30`)
     - `Ai__MaxTransientRetries` (padrão `2`)
- ✅ **Checkpoint de Validação:**
  ```powershell
  npm --prefix sensatez-vistoria-ui run build
  dotnet build Sensatez.slnx
  ```
- 💾 **Git Commit:**
  `feat(vistoria-ui): implement integrated AI batch progress card (Proposal A) and update deploy docs`

---

### [x] TASK-SEC: Auditoria de Segurança Pré-Push (`agent_security`)

- ⚡ **Tier / Effort Sugerido:** `critico` — auditoria obrigatória em subagente isolado no melhor modelo (`inherit`) antes de qualquer `git push`.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Jobs assíncronos, filas em memória e prompts consolidados introduzem vetores clássicos (IDOR no polling de `jobId`, DoS de RAM/custo no Render, prompt injection atravessando da fase Map para a fase Reduce e vazamento de detalhes internos de erro). O gate `agent_security` garante 0 vulnerabilidades Críticas e Altas antes de publicar em produção.
- 📍 **Arquivos a auditar:**
  - `git diff` completo da feature (`src/Sensatez.Api/**`, `src/Sensatez.Application/**`, `src/Sensatez.Infra/**`, `sensatez-vistoria-ui/**`).
- 💻 **Especificação Técnica & Código Base:**
  1. Acionar a skill `agent_security` em subagente isolado (`Model: "inherit"`) revisando:
     - Controle de acesso e anti-IDOR no `GET .../analyze-ai/jobs/{jobId}` (`InspectionId`, `RoomId`, `RequestedByUserId`).
     - Limites de memória/RAM (`MaxStoredJobs`, `Channel` bounded, liberação de bytes entre lotes, TTL).
     - Sanitização de logs de erro da API Gemini (sem logar `x-goog-api-key` ou dados pessoais).
     - Isolamento contra Prompt Injection nos achados passados à fase Reduce.
     - Rate limiting adequado no `POST .../jobs` e `GET .../jobs/{jobId}`.
  2. Corrigir todas as vulnerabilidades **CRÍTICAS** e **ALTAS** encontradas.
  3. Após commits finais e 0 Críticas / 0 Altas, gravar `.git/vibe-security-approved.json` com o hash exato de `git rev-parse HEAD` antes do `git push`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  npm --prefix sensatez-vistoria-ui run build
  git rev-parse HEAD
  ```
- 💾 **Git Commit:**
  `chore(security): apply pre-push security audit fixes for async AI batch analysis`
