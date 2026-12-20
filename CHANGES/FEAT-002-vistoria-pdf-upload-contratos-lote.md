# FEAT-002 — Ajustes de Vistoria (PDF Arial 11, Fotos 0–100%, Locatário na Edição) e Contratos/Boletos (12 Parcelas Pós-Pagas + Lote na Inadimplência)

## 1. Resumo da Mudança & Análise de Impacto

### Objetivo
Entregar 6 melhorias estruturais e correções nos módulos de **Vistoria** (`sensatez-vistoria-ui` + `Sensatez.Api`) e **Gestão Financeira / Contratos** (`sensatez-ui` + `Sensatez.Api`):
1. **PDF da Vistoria — Tradução do Tipo de Imóvel:** mapear todos os valores de `PropertyType` para PT-BR (`Apartment` → `Apartamento`, `House` → `Casa`, `CommercialRoom` → `Sala Comercial`, `Warehouse` → `Galpão / Barracão`, `Land` → `Terreno`, `Other` → `Outro`).
2. **PDF da Vistoria — Tipografia Arial 11pt:** embutir fonte livre metricamente idêntica à Arial (**Arimo** / **Liberation Sans** Regular, Bold, Italic, BoldItalic) no `pdfmake`, elevando o corpo padrão de `9pt` para **`11pt`** com hierarquia proporcional.
3. **Captura de Fotos no Celular sem Travamento (0–100% na Miniatura):** transformar o upload em fila persistente assíncrona em segundo plano, mantendo os botões **Tirar Foto** e **Galeria** sempre livres e exibindo a barra de progresso real **0% → 100%** dentro da própria miniatura na grade até concluir.
4. **Edição da Capa da Vistoria com Locatário Cadastrado:** adicionar `TenantId` (nullable) na entidade `Inspection` (migration SQLite/Turso retrocompatível) e liberar na edição (e criação) da capa a seleção/troca/remoção de **Contrato do imóvel** e/ou **Locatário já cadastrado no sistema** (sem digitação manual de nome/CPF).
5. **Geração de 12 Parcelas Pós-Pagas (Fev → Jan) + Checkbox "Em Dia" na Criação:** corrigir o motor de contratos para desconsiderar o mês de início e gerar exatamente **12 parcelas** para contratos de 12 meses (ex.: início `15/01/2026`, término `14/01/2027` → `Fev/2026` a `Jan/2027`), somado à opção *"Parcelas anteriores já estão em dia (gerar somente a partir do mês atual)"* no modal de novo contrato.
6. **Ações em Lote na Aba Inadimplência & Cobrança:** checkboxes + barra contextual dourada para **Marcar como Recebido em lote** (valor original, sem multa/juros, data = vencimento e opção de já marcar como repassado ao proprietário) e **Excluir em lote** (soft-delete).

### O que Muda vs. O que Permanece Intacto
- **Muda:**
  - `sensatez-vistoria-ui`: `SensatezPdfGeneratorService` (fonte análoga à Arial 11pt + tradução `PropertyType`), `InspectionStore` + `HttpInspectionAdapter` (fila de upload com `reportProgress: true` e `getTenants()`), `RoomEditorComponent` + `ComplementaryPhotosComponent` (botões sempre ativos + overlay 0–100%), `InspectionCoverPage` (selects de Contrato e Locatário cadastrado).
  - `Sensatez.Domain` / `Sensatez.Infra`: nova coluna nullable `TenantId` em `Inspections` (com FK `Restrict` para `Tenants` e índice), filtro `IsActive` nas charges carregadas por `LeaseContractRepository`.
  - `Sensatez.Application` / `Sensatez.Api`: `InspectionService` / `InspectionMapper` (atualização e resolução de `LeaseContractId` + `TenantId`), `RentCalculator` + `LeaseContractService` (cálculo pós-pago de parcelas + `OnlyGenerateFromCurrentMonth`), `ChargesController` + `RentChargeService` (endpoints `POST /api/charges/batch/pay` e `POST /api/charges/batch/delete`).
  - `sensatez-ui`: modal de `Novo Contrato` (checkbox *Parcelas anteriores em dia* + prévia de parcelas), aba `Inadimplência & Cobrança` em `FinancialHubPage` (checkboxes + barra contextual + modais de confirmação).
- **Permanece Intacto (Zero Regressão):**
  - Contratos e parcelas já persistidos no banco não são reescritos automaticamente pela correção de geração de 12 parcelas.
  - Contrato de API de `POST /api/contracts` permanece 100% retrocompatível (`OnlyGenerateFromCurrentMonth` default `false`).
  - Contrato de API de `PUT /api/inspections/{id}` permanece retrocompatível (`LeaseContractId` e `TenantId` opcionais, com envio explícito no front para evitar limpeza acidental em `updateAgreementsAsync`).
  - Fluxo de baixa individual (`POST /api/charges/{id}/pay`), repasse individual, análise por IA em lotes (`FEAT-001`) e upload via Presigned URLs no Cloudflare R2 permanecem intactos.
  - KPIs de `DashboardService` continuam excluindo `IsActive == false` e `ChargeStatus.Cancelled`.

### Decisões Visuais Aprovadas (Figma MCP)
- **Arquivo Figma:** [Sensatez — FEAT-002 (Antes vs. Depois)](https://www.figma.com/design/X8QN9As0ta8l4epz3czjZ3?node-id=2-14)
- **Fileira 1 — Captura de Fotos em Fila 0–100% (`node-id=3-2`):** **Proposta A — Overlay Central Limpo** aprovada (botões `Tirar Foto` e `Galeria` 100% livres; miniatura com overlay `#0D0D10` 72%, percentual central em destaque e barra dourada `0–100%` que some automaticamente ao atingir 100%).
- **Fileira 2 — Editar Capa da Vistoria (`node-id=4-2`):** **Proposta A — Selects Diretos no Card 1** aprovada (resumo compacto de Imóvel + Locador + 2 selects editáveis `Contrato de Locação` e `Locatário Cadastrado` + botão `Limpar`).
- **Fileira 3 — Inadimplência & Cobrança em Lote (`node-id=4-178`):** **Proposta A — Barra Contextual no Header da Tabela** aprovada (checkbox por linha e header; ao marcar 1+ parcelas, o header vira barra dourada com contagem, soma total, botão verde `✓ Marcar Recebido`, botão vermelho outline `🗑 Excluir` e `Limpar`).
- **Design Tokens obrigatórios:** `--dark-bg` (`#0d0d10`), `--dark-card` (`#151519`), `--dark-elevated` (`#1c1c22`), `--dark-border` (`#262630`), `--dark-text` (`#f4f4f5`), `--dark-muted` (`#a1a1aa`), `--brand-gold` (`#d4a872`), `--brand-gold-dark` (`#b8864b`), `--status-bom` (`#10b981`), `--status-regular` (`#f59e0b`), `--status-ruim` (`#ef4444`).

---

## 2. Tabela Resumo das Tasks

| Status | ID | Título | Tier / Effort | Escopo |
| :---: | :---: | :--- | :---: | :---: |
| [x] | `TASK-01` | Traduzir `PropertyType` e aplicar fonte análoga à Arial 11pt no PDF da vistoria | `flash` | Front (`vistoria`) |
| [x] | `TASK-02` | Fila assíncrona de upload de fotos com progresso 0–100% no `InspectionStore` | `critico` | Front (`vistoria`) |
| [x] | `TASK-03` | Botões livres + overlay de progresso 0–100% nas fotos (Proposta A) | `flash` | Front (`vistoria`) |
| [x] | `TASK-04` | Migration `TenantId` nullable em `Inspection` + atualização de vínculo na API | `critico` | Back / DB |
| [x] | `TASK-05` | Editar Capa da Vistoria com selects de Contrato e Locatário cadastrado (Proposta A) | `flash` | Front (`vistoria`) |
| [x] | `TASK-06` | Geração pós-paga de 12 parcelas (Fev→Jan) + opção `OnlyGenerateFromCurrentMonth` | `critico` | Back |
| [x] | `TASK-07` | Checkbox *"Parcelas anteriores em dia"* no Novo Contrato + prévia de parcelas | `flash` | Front (`gestão`) |
| [x] | `TASK-08` | Endpoints de Baixa em Lote (sem multa/juros) e Exclusão em Lote de cobranças | `critico` | Back |
| [x] | `TASK-09` | Checkboxes e Barra Contextual Dourada na aba Inadimplência (Proposta A) | `flash` | Front (`gestão`) |
| [x] | `TASK-SEC` | Auditoria de Segurança Pré-Push (`agent_security`) | `critico` | Sec |

---

## 3. Lista de Tasks em Zero-Break Order

### [x] TASK-01: Traduzir `PropertyType` e aplicar fonte análoga à Arial 11pt no PDF da vistoria

- ⚡ **Tier / Effort Sugerido:** `flash` — ajuste localizado no gerador de PDF (`pdfmake`), mapeamento de enum e configuração de fontes sem impacto em banco ou regras concorrentes.
- 🎯 **Por quê (Didático — Nível Júnior):**
  O laudo em PDF hoje imprime o valor bruto do enum C# (`Apartment`, `House`, etc.) em inglês e usa `Roboto 9pt`, dificultando a leitura no celular e na impressão. Como o `pdfmake` roda no navegador e não acessa fontes instaladas no Windows/iOS/Android, vamos embutir os arquivos TTF da fonte **Arimo** (ou **Liberation Sans**, 100% metricamente idêntica à Arial e com acentuação PT-BR completa) carregados sob demanda, padronizando o corpo em **11pt** e reescalonando tabelas e títulos para não quebrar o layout A4.
- 📍 **Arquivos a criar/editar:**
  - Criar: `sensatez-vistoria-ui/public/fonts/` (ou `src/assets/fonts/` conforme `angular.json`): `Arimo-Regular.ttf`, `Arimo-Bold.ttf`, `Arimo-Italic.ttf`, `Arimo-BoldItalic.ttf` (ou equivalente `LiberationSans-*.ttf`)
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/pdf/sensatez-pdf-constants.ts`
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/pdf/sensatez-pdf-generator.service.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Verificar em `sensatez-vistoria-ui/angular.json` o diretório de assets públicos (`public/` ou `src/assets/`) e incluir os 4 arquivos TTF da fonte **Arimo** (Apache 2.0, métrica idêntica à Arial) para carregamento lazy via `fetch('/fonts/Arimo-*.ttf')` convertido em Base64 no VFS do `pdfmake` (evita inchar o bundle JS inicial e mantém fallback automático para `Roboto` caso falhe).
  2. Em `sensatez-pdf-constants.ts`, adicionar o mapa completo de tradução de `PropertyType`:
     ```ts
     export const PROPERTY_TYPE_LABELS: Readonly<Record<string, string>> = {
       house: 'Casa',
       '1': 'Casa',
       apartment: 'Apartamento',
       '2': 'Apartamento',
       commercialroom: 'Sala Comercial',
       '3': 'Sala Comercial',
       warehouse: 'Galpão / Barracão',
       '4': 'Galpão / Barracão',
       land: 'Terreno',
       '5': 'Terreno',
       other: 'Outro',
       '6': 'Outro'
     };
     ```
  3. Em `sensatez-pdf-generator.service.ts`:
     - Criar helper `translatePropertyType(raw: unknown): string` que normaliza `String(raw ?? '').trim().toLowerCase()`, busca em `PROPERTY_TYPE_LABELS` e retorna fallback sanitizado (`'—'` se vazio). Usar na Seção 2 (`buildSection2`).
     - Registrar o dicionário de fontes `ArialLike` (ou `Arimo`) com `normal`, `bold`, `italics`, `bolditalics` no `createPdf(docDefinition, undefined, fonts, vfs)`.
     - Atualizar `defaultStyle` para `font: 'Arimo', fontSize: 11, color: TEXT, lineHeight: 1.25`.
     - Reescalar proporcionalmente as fontes hardcoded do documento para manter harmonia com corpo **11pt**:
       - Header empresa: `15pt` / subtítulo `9pt`
       - Título principal: `14.5pt` / subtítulo `10.5pt` / tagline `11pt`
       - Títulos de seção (`buildSectionHeading`) e ambiente (`5.X`): `12pt` bold
       - Labels de tabela (`buildLabelCell`), parágrafos das Seções 3, 4, 8, 9 e observações do checklist: **`11pt`** (herdado de `defaultStyle` ou explícito `11`)
       - Cabeçalho dourado Seção 6 (`buildGoldHeaderCell`), linhas de ocorrência e legendas de fotos: `9.5pt`–`10pt`
       - Rodapé e linhas secundárias das assinaturas: `8.5pt`–`9pt`
     - Conferir `widths` das tabelas (ex.: Seção 1 e 2 `[175, '*']`, Seção 4 `[125, '*']`, Seção 6 `[30, 110, '*', 145]`) e `pageMargins: [36, 66, 36, 50]` para garantir zero sobreposição com o cabeçalho/rodapé.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-vistoria-ui`.
  - Gerar o PDF de uma vistoria de imóvel tipo `Apartment` e conferir visualmente: exibe **"Apartamento"** e texto do corpo nítido em **Arial/Arimo 11pt** sem quebras de tabela nem sobreposição de header/footer.
- 💾 **Git Commit:**
  - `fix(vistoria-pdf): traduz tipo de imovel para PT-BR e aplica fonte analoga a Arial 11pt`

---

### [x] TASK-02: Fila assíncrona de upload de fotos com progresso 0–100% no `InspectionStore`

- ⚡ **Tier / Effort Sugerido:** `critico` — envolve concorrência de fila FIFO/workers, controle de `sortOrder` sem corrida, rastreamento de progresso HTTP real (`HttpEventType.UploadProgress`), gerenciamento de memória (`URL.createObjectURL` / `revokeObjectURL`) e resiliência em rede móvel.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Hoje `uploadRoomPhotos` bloqueia toda a captura via `uploadingPhotos()` e `navigator.locks` até o lote inteiro terminar. Se apenas removêssemos o `[disabled]` do botão sem uma fila dedicada, duas fotos tiradas em sequência colidiriam no `sortOrder`, sobrescreveriam o texto de progresso uma da outra e o usuário não saberia qual foto já terminou de subir. Esta task cria uma fila reativa baseada em `signal` no `InspectionStore`, preservando a ordem exata e entregando progresso individual `0–100%` por foto.
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-vistoria-ui/src/app/domain/models/inspection.model.ts`
  - Editar: `sensatez-vistoria-ui/src/app/domain/ports/inspection.port.ts`
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/adapters/http-inspection.adapter.ts`
  - Editar: `sensatez-vistoria-ui/src/app/application/stores/inspection.store.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `inspection.model.ts`, adicionar o modelo de item da fila de upload:
     ```ts
     export type PhotoUploadStage = 'queued' | 'compressing' | 'uploading' | 'confirming' | 'error';

     export interface PendingPhotoUpload {
       localId: string;
       inspectionId: string;
       roomId: string | null;
       isComplementary: boolean;
       localDetail: string;
       sortOrder: number;
       file: File;
       previewUrl: string; // URL.createObjectURL(file)
       progress: number;   // 0..100
       stage: PhotoUploadStage;
       errorMessage: string | null;
     }
     ```
  2. Em `inspection.port.ts` e `http-inspection.adapter.ts`, adicionar `uploadToPresignedUrlWithProgress(uploadUrl: string, file: Blob, contentType: string): Observable<number>` usando `this.http.put(uploadUrl, file, { headers, reportProgress: true, observe: 'events' })`, emitindo frações `0..1` (convertidas para a faixa **20% → 92%** na fila). Manter `uploadToPresignedUrl` existente para zero quebra em outros chamadores (como PDF).
  3. Em `inspection.store.ts`:
     - Adicionar `private readonly _pendingPhotoUploads = signal<PendingPhotoUpload[]>([]);` e expor `readonly pendingPhotoUploads = this._pendingPhotoUploads.asReadonly();`.
     - Derivar `readonly uploadingPhotos = computed(() => this._pendingPhotoUploads().some(item => item.stage !== 'error'));` e `readonly hasPendingUploadsForRoom = (roomId: string | null, isComplementary: boolean) => ...`.
     - Criar método `enqueueRoomPhotos(inspectionId: string, roomId: string | null, roomName: string, files: File[], options?: { isComplementary?: boolean }): void`:
       - Calcula o próximo `sortOrder` considerando `Math.max(maior sortOrder já salvo no room/complementar, maior sortOrder já na fila para o mesmo destino) + 1`, garantindo zero colisão mesmo clicando 5 vezes seguidas!
       - Cria imediatamente os itens `PendingPhotoUpload` com `previewUrl = URL.createObjectURL(file)`, `progress: 0`, `stage: 'queued'` e adiciona ao `_pendingPhotoUploads`.
       - Aciona o bombeador `pumpUploadQueue()` (concorrência máxima = `2` workers simultâneos para não travar memória de celular, mantendo `navigator.locks` enquanto houver itens ativos).
     - Fluxo de progresso por item:
       - `queued` (`0%`) → `compressing` (`5%` ao iniciar `imageCompressor.compress`, `20%` ao concluir compressão + obter presigned URL) → `uploading` (`20%` a `92%` via `uploadToPresignedUrlWithProgress`) → `confirming` (`95%` no `confirmPhotoUpload`) → **`100%`**: chama `upsertPhotoInDetail(confirmed)`, remove o item da fila e executa `URL.revokeObjectURL(item.previewUrl)`.
       - Em caso de falha: muda `stage: 'error'`, guarda `errorMessage`, mantém o `previewUrl` visível para o usuário acionar `retryPendingUpload(localId)` ou `dismissPendingUpload(localId)` (revogando `previewUrl` ao descartar).
     - Em `clearSelectedInspection()`, limpar itens pendentes de outras vistorias somente se não houver upload ativo (ou revogar URLs ao cancelar/descartar).
     - Manter `uploadRoomPhotos` / `uploadComplementaryPhotos` delegando para `enqueueRoomPhotos` para manter compatibilidade com qualquer chamador existente.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-vistoria-ui`.
  - Conferir zero erro de tipagem Strict do Angular/TypeScript.
- 💾 **Git Commit:**
  - `feat(vistoria): cria fila assincrona de fotos com progresso real 0-100% no InspectionStore`

---

### [x] TASK-03: Botões livres + overlay de progresso 0–100% nas fotos (Proposta A)

- ⚡ **Tier / Effort Sugerido:** `flash` — sincronização direta da **Proposta A** aprovada no Figma (`node-id=3-2`) nos 2 componentes de fotos (`RoomEditorComponent` e `ComplementaryPhotosComponent`).
- 🎯 **Por quê (Didático — Nível Júnior):**
  Agora que a fila em segundo plano já gerencia a compressão e o envio sem bloquear o estado, precisamos aplicar exatamente o visual aprovado no Figma: botões **Tirar Foto** e **Galeria** sempre habilitados (exceto em modo somente leitura/vistoria cancelada), e cada foto em envio aparecendo imediatamente na grade 2 colunas com seu **overlay escuro + `%` + barra dourada 0–100%** que some assim que o envio termina.
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-vistoria-ui/src/app/presentation/components/room-editor/room-editor.component.ts`
  - Editar: `sensatez-vistoria-ui/src/app/presentation/components/complementary-photos/complementary-photos.component.ts`
  - Editar: `sensatez-vistoria-ui/src/app/presentation/components/agreements-review/agreements-review.component.ts` *(aviso preventivo se houver fotos ainda enviando ao tentar gerar PDF)*
- 💻 **Especificação Técnica & Código Base:**
  1. Em `room-editor.component.ts`:
     - Alterar `[disabled]` dos botões **Tirar Foto** e **Galeria** de `readonlyMode() || inspectionStore.uploadingPhotos()` para apenas **`readonlyMode()`**.
     - Trocar `onFilesSelected` para chamar `this.inspectionStore.enqueueRoomPhotos(this.inspectionId(), this.room().id, this.draftName() || this.room().name, files)` (sem `await` bloqueante).
     - Criar `computed` `pendingRoomUploads` filtrando `inspectionStore.pendingPhotoUploads()` por `inspectionId === this.inspectionId() && !isComplementary && roomId === this.room().id`.
     - Remover a pill antiga bloqueante que ficava acima da grade; renderizar os `pendingRoomUploads()` diretamente ao final da grade `grid-cols-2 gap-2.5` (e só mostrar o estado vazio quando `room().photos.length === 0 && pendingRoomUploads().length === 0`).
     - Visual da **Proposta A** no card pendente:
       - Miniatura `aspect-[4/3]` com `<img [src]="item.previewUrl">` + pill `FOTO XX` no canto superior esquerdo.
       - Overlay central translúcido `bg-[#0D0D10]/72 backdrop-blur-[1px]`: percentual `{{ item.progress }}%` em `font-display text-[15px] font-bold text-[var(--dark-text)] tabular-nums`, barra linear `h-1.5 w-full rounded-full bg-white/20` com preenchimento `bg-[var(--brand-gold)]` em `[style.width.%]="item.progress"`, e legenda curta de etapa (`Na fila...` / `Comprimindo...` / `Enviando...` / `Salvando...`).
       - Se `item.stage === 'error'`: overlay com borda `#EF4444`, mensagem curta de falha e botões compactos `Tentar` (`retryPendingUpload`) e `Descartar` (`dismissPendingUpload`).
     - Manter o botão **"Analisar Ambiente com IA"** desabilitado enquanto houver fotos pendentes **naquele ambiente** (`pendingRoomUploads().some(u => u.stage !== 'error')`), evitando analisar antes das fotos chegarem ao servidor.
  2. Em `complementary-photos.component.ts`:
     - Aplicar exatamente o mesmo padrão da **Proposta A** para fotos complementares (`isComplementary === true`), liberando os botões `Tirar Foto` e `Galeria` (`[disabled]="isLocked()"`).
  3. Em `agreements-review.component.ts`:
     - Se `inspectionStore.uploadingPhotos()` for `true`, exibir aviso discreto no bloco de geração do PDF (*"Aguarde o envio das fotos pendentes terminar antes de gerar o PDF"*) e desabilitar o botão de gerar PDF até a fila zerar.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-vistoria-ui`.
  - Testar no navegador (simulando rede *Slow 3G* no DevTools): selecionar 3 fotos e imediatamente clicar novamente em **Galeria** / **Tirar Foto** para adicionar mais 2; validar que os botões nunca travam, cada miniatura mostra sua barra `0% → 100%` e, ao atingir 100%, a barra desaparece mostrando a foto confirmada.
- 💾 **Git Commit:**
  - `feat(vistoria-ui): libera captura continua de fotos com barra 0-100% na miniatura (Proposta A)`

---

### [x] TASK-04: Migration `TenantId` nullable em `Inspection` + atualização de vínculo na API

- ⚡ **Tier / Effort Sugerido:** `critico` — envolve alteração de schema (migration EF Core SQLite/Turso retrocompatível), integridade referencial e regras de precedência entre `LeaseContract` e `Tenant` no snapshot/PDF.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Hoje uma vistoria só conhece o locatário através de `LeaseContractId`. Quando um imóvel é vistoriado antes da assinatura do contrato, não havia como vincular um locatário cadastrado depois na edição (nem removê-lo). Adicionamos `TenantId` nullable na tabela `Inspections` (zero impacto nos registros existentes), permitindo vincular/trocar/remover tanto o `LeaseContractId` quanto um `TenantId` já cadastrado na API `PUT /api/inspections/{id}` (e também no `POST /api/inspections`).
- 📍 **Arquivos a criar/editar:**
  - Editar: `src/Sensatez.Domain/Entities/Inspection.cs`
  - Editar: `src/Sensatez.Infra/Data/Configurations/InspectionConfiguration.cs`
  - Criar (via `dotnet ef migrations add`): `src/Sensatez.Infra/Migrations/<timestamp>_AddTenantIdToInspection.cs` (+ `.Designer.cs` + atualização de `SensatezDbContextModelSnapshot.cs`)
  - Editar: `src/Sensatez.Infra/Repository/InspectionRepository.cs`
  - Editar: `src/Sensatez.Application/DTOs/Requests/InspectionRequests.cs`
  - Editar: `src/Sensatez.Application/DTOs/Responses/InspectionResponses.cs`
  - Editar: `src/Sensatez.Application/Mappers/InspectionMapper.cs`
  - Editar: `src/Sensatez.Application/Services/InspectionService.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `Inspection.cs`:
     - Adicionar `public Guid? TenantId { get; set; }` e navegação `public Tenant? Tenant { get; set; }`.
  2. Em `InspectionConfiguration.cs`:
     - Adicionar `builder.HasIndex(x => x.TenantId);` e:
       ```csharp
       builder.HasOne(x => x.Tenant)
           .WithMany()
           .HasForeignKey(x => x.TenantId)
           .OnDelete(DeleteBehavior.Restrict);
       ```
  3. Gerar migration EF Core:
     - `dotnet ef migrations add AddTenantIdToInspection --project src/Sensatez.Infra --startup-project src/Sensatez.Api`
     - Conferir no arquivo gerado que a coluna `TenantId` é **nullable** (retrocompatível com SQLite/Turso).
  4. Em `InspectionRepository.cs`:
     - Em `GetByIdWithDetailsAsync`, adicionar `.Include(i => i.Tenant)`!
  5. Em `InspectionRequests.cs`:
     - Em `CreateInspectionRequest`: adicionar parâmetro opcional ao final `Guid? TenantId = null`.
     - Em `UpdateInspectionRequest`: adicionar parâmetros opcionais ao final:
       ```csharp
       Guid? LeaseContractId = null,
       Guid? TenantId = null,
       bool UpdateLeaseAndTenant = false
       ```
       *(Armadilha evitada: usando `UpdateLeaseAndTenant` — ou passando sempre explicitamente quando o cliente quiser alterar vínculo — garantimos que chamadas antigas ou parciais que não informam vínculo não apaguem um locatário existente por acidente!)*
  6. Em `InspectionResponses.cs`:
     - Em `InspectionPropertySnapshotResponse`, adicionar `Guid? TenantId = null` ao final (retrocompatível).
  7. Em `InspectionMapper.cs`:
     - Em `ToDetailResponse`:
       - Se `inspection.LeaseContract is not null`: usa os locatários do contrato (`LeaseContractMapper.FormatTenantsDisplayName(lease)` e documentos) + `TenantId = inspection.TenantId ?? lease.TenantId`.
       - Senão, se `inspection.Tenant is not null`: usa `inspection.Tenant.FullName` e `inspection.Tenant.Document` + `TenantId = inspection.TenantId`.
       - Senão: `TenantId = null`, `TenantName = null`, `TenantDocument = null`.
  8. Em `InspectionService.cs`:
     - Injetar `ITenantRepository tenantRepository` no construtor primário.
     - Criar helper `ResolveLeaseAndTenantAsync(Guid propertyId, Guid? leaseContractId, Guid? tenantId)`:
       - Se `leaseContractId.HasValue`: valida contrato existente, ativo e pertencente ao `propertyId` (como já faz hoje); se `tenantId` não foi informado, pode deixar `TenantId = null` (pois o contrato já fornece os locatários) ou sincronizar conforme escolha.
       - Se `tenantId.HasValue` (e sem `leaseContractId`): valida que o inquilino existe em `tenantRepository.GetByIdAsync(tenantId.Value)` e está ativo (`IsActive`), lançando `NotFoundException` / `BusinessRuleException` caso contrário.
       - Se ambos forem `null`: remove o vínculo (`LeaseContractId = null`, `TenantId = null`), permitindo "tirar" o locatário da vistoria!
     - Aplicar no `CreateAsync` e no `UpdateAsync` (quando `request.UpdateLeaseAndTenant` for `true`, recarregando `inspection.LeaseContract` e `inspection.Tenant` para retornar o `InspectionDetailResponse` já atualizado com o novo nome/CPF do locatário!).
- ✅ **Checkpoint de Validação:**
  - Rodar `dotnet build Sensatez.slnx`.
  - Confirmar que a migration aplica limpo no banco local (`sensatez.local.db`) sem erros.
- 💾 **Git Commit:**
  - `feat(inspections): adiciona TenantId opcional na vistoria e permite editar ou remover locatario`

---

### [x] TASK-05: Editar Capa da Vistoria com selects de Contrato e Locatário cadastrado (Proposta A)

- ⚡ **Tier / Effort Sugerido:** `flash` — sincronização direta da **Proposta A** aprovada no Figma (`node-id=4-2`) e ligação com o novo contrato da API na `sensatez-vistoria-ui`.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Na tela de edição da capa (`InspectionCoverPage`), toda a Seção 1 (*Imóvel e Locação*) ficava travada em "Somente leitura". Agora o imóvel continua fixo (para não quebrar o histórico da vistoria), mas o usuário pode adicionar, trocar ou remover um **Contrato do imóvel** ou um **Locatário já cadastrado** no sistema — e ao salvar, o nome/CPF atualiza na capa e sai imediatamente no PDF!
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-vistoria-ui/src/app/domain/models/inspection.model.ts`
  - Editar: `sensatez-vistoria-ui/src/app/domain/ports/inspection.port.ts`
  - Editar: `sensatez-vistoria-ui/src/app/infrastructure/adapters/http-inspection.adapter.ts`
  - Editar: `sensatez-vistoria-ui/src/app/application/stores/inspection.store.ts`
  - Editar: `sensatez-vistoria-ui/src/app/presentation/pages/inspection-cover/inspection-cover.page.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `inspection.model.ts`:
     - Adicionar `InspectionTenantOption` (`id`, `fullName`, `document`, `phone`, `isActive`).
     - Adicionar `tenantId?: string | null` em `CreateInspectionRequest` e `InspectionPropertySnapshotResponse`.
     - Adicionar `leaseContractId?: string | null`, `tenantId?: string | null`, `updateLeaseAndTenant?: boolean` em `UpdateInspectionRequest`.
  2. Em `inspection.port.ts` e `http-inspection.adapter.ts`:
     - Adicionar `getTenants(params?: { search?: string; onlyActive?: boolean }): Observable<InspectionTenantOption[]>` chamando `GET ${environment.apiUrl}/tenants?onlyActive=true`.
  3. Em `inspection.store.ts`:
     - Adicionar signal `_tenants` / `tenants` e método `loadTenants(params?)`.
     - Em `updateAgreementsAsync`, garantir `updateLeaseAndTenant: false` (nunca sobrescreve o locatário ao salvar acordos).
  4. Em `inspection-cover.page.ts` (**Proposta A**):
     - No `ngOnInit()`:
       - Em **modo edição**: carregar a vistoria, e assim que tiver `detail.propertySnapshot.propertyId`, carregar `loadContracts({ propertyId })` e `loadTenants({ onlyActive: true })`, preenchendo `leaseContractId` e `tenantId` no formulário.
       - Em **modo criação**: carregar `loadProperties()` e `loadTenants({ onlyActive: true })` (permitindo escolher locatário cadastrado já na criação caso não haja contrato!).
     - Na Seção 1 (**1. Imóvel e Locação**):
       - Em modo edição, trocar o badge `"Somente leitura"` por `"Editável"` em dourado, exibindo resumo compacto do **Imóvel + Locador** (fixos).
       - Exibir os 2 selects editáveis (tanto na edição quanto na criação após escolher o imóvel):
         1. **Contrato de Locação**: `<option value="">Sem contrato vinculado</option>` + contratos do imóvel. Ao selecionar um contrato, limpa/desabilita ou preenche automaticamente a indicação do locatário do contrato.
         2. **Locatário Cadastrado** (com botão vermelho discreto `Limpar` ao lado do label quando houver seleção): `<option value="">Sem locatário</option>` + lista de `inspectionStore.tenants()` no formato `Nome (CPF)`. Dica abaixo: *"Preenchido automaticamente se selecionar um contrato acima."*
       - Atualizar `previewInfo()` para refletir em tempo real o locatário escolhido (ou `null` quando removido).
     - No `submit()` em modo edição: enviar `leaseContractId: emptyToNull(raw.leaseContractId)`, `tenantId: emptyToNull(raw.leaseContractId) ? null : emptyToNull(raw.tenantId)`, `updateLeaseAndTenant: true`.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-vistoria-ui`.
  - Testar em uma vistoria criada sem locatário: abrir **Editar Capa**, adicionar um locatário cadastrado, salvar e gerar o PDF verificando o nome/CPF preenchido; depois editar novamente para **trocar** e para **remover** (`Limpar`).
- 💾 **Git Commit:**
  - `feat(vistoria-ui): permite vincular, editar ou remover locatario cadastrado na capa da vistoria (Proposta A)`

---

### [x] TASK-06: Geração pós-paga de 12 parcelas (Fev→Jan) + opção `OnlyGenerateFromCurrentMonth`

- ⚡ **Tier / Effort Sugerido:** `critico` — regra financeira central de geração de parcelas de contrato (afeta datas de vencimento, validação de duração e cenários de borda com início dia 1, dia 15, dia 31 e ano bissexto).
- 🎯 **Por quê (Didático — Nível Júnior):**
  O loop antigo `while (currentMonth <= endMonth)` contava os meses de calendário de ponta a ponta: um contrato de 12 meses (`15/01/2026` a `14/01/2027`) cruzava 13 meses de calendário (`Jan/26` até `Jan/27`), gerando 13 boletos. Como o aluguel é **pós-pago** (o mês da assinatura/entrada é desconsiderado e a 1ª parcela vence no mês seguinte), um contrato de 12 meses iniciado em Jan/2026 deve gerar exatamente **12 parcelas de Fev/2026 a Jan/2027**. Além disso, adicionamos a flag opcional `OnlyGenerateFromCurrentMonth` para contratos antigos que já estão em dia, pulando competências anteriores ao mês atual.
- 📍 **Arquivos a criar/editar:**
  - Editar: `src/Sensatez.Application/Services/RentCalculator.cs`
  - Editar: `src/Sensatez.Application/DTOs/Requests/CreateLeaseContractRequest.cs`
  - Editar: `src/Sensatez.Application/Validators/CreateLeaseContractRequestValidator.cs`
  - Editar: `src/Sensatez.Application/Services/LeaseContractService.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `RentCalculator.cs`, criar método puro e determinístico `CalculateInstallmentCount(DateOnly startDate, DateOnly endDate)` e `GenerateInstallmentMonths(DateOnly startDate, DateOnly endDate, DateOnly? minReferenceMonth = null)`:
     ```csharp
     // Regra pós-paga: um contrato de 12 meses (01/01/2026 a 31/12/2026 OU 15/01/2026 a 14/01/2027)
     // gera exatamente 12 parcelas começando no mês seguinte ao StartDate (Fev/2026 a Jan/2027).
     public static int CalculateInstallmentCount(DateOnly startDate, DateOnly endDate)
     {
         var endExclusive = endDate.AddDays(1);
         var months = ((endExclusive.Year - startDate.Year) * 12) + (endExclusive.Month - startDate.Month);
         return Math.Max(1, months);
     }

     public static IReadOnlyList<DateOnly> GenerateInstallmentMonths(
         DateOnly startDate,
         DateOnly endDate,
         DateOnly? minReferenceMonth = null)
     {
         var count = CalculateInstallmentCount(startDate, endDate);
         var firstMonth = new DateOnly(startDate.Year, startDate.Month, 1).AddMonths(1);
         var months = new List<DateOnly>(count);

         for (var i = 0; i < count; i++)
         {
             var refMonth = firstMonth.AddMonths(i);
             if (minReferenceMonth.HasValue && refMonth < minReferenceMonth.Value)
                 continue;

             months.Add(refMonth);
         }

         return months;
     }
     ```
     *Verificação dos casos de borda:*
     - `15/01/2026` → `14/01/2027`: `endExclusive = 15/01/2027` → `count = 12` → `Fev/2026` a `Jan/2027` (**12 parcelas**).
     - `01/01/2026` → `31/12/2026`: `endExclusive = 01/01/2027` → `count = 12` → `Fev/2026` a `Jan/2027` (**12 parcelas**).
     - `01/01/2026` → `01/01/2027`: `endExclusive = 02/01/2027` → `count = 12` → `Fev/2026` a `Jan/2027` (**12 parcelas**).
     - `15/01/2026` → `14/01/2028` (24m): `count = 24` → `Fev/2026` a `Jan/2028` (**24 parcelas**).
     - `15/01/2026` → `14/07/2028` (30m): `count = 30` → `Fev/2026` a `Jul/2028` (**30 parcelas**).
     - Com `OnlyGenerateFromCurrentMonth = true` em `Dez/2026` para contrato `15/01/2026` → `14/01/2027`: `minReferenceMonth = 2026-12-01` → gera apenas **`Dez/2026` e `Jan/2027`** (2 parcelas).
  2. Em `CreateLeaseContractRequest.cs`, adicionar `bool OnlyGenerateFromCurrentMonth = false` ao final do record (retrocompatível).
  3. Em `CreateLeaseContractRequestValidator.cs`, atualizar a regra de duração de `EndDate` para usar `RentCalculator.CalculateInstallmentCount(req.StartDate, endDate)` (`is >= 1 and <= 120`).
  4. Em `LeaseContractService.cs` (`CreateAsync`):
     - Substituir o `while (currentMonth <= endMonth)` por `RentCalculator.GenerateInstallmentMonths(request.StartDate, request.EndDate, minReferenceMonth)`, onde `minReferenceMonth` é `new DateOnly(today.Year, today.Month, 1)` quando `request.OnlyGenerateFromCurrentMonth` for `true` (usando timezone de referência consistente `DateTime.UtcNow` ou `TimeZoneInfo` local/UTC igual ao restante do `LeaseContractService`).
     - Se `request.OnlyGenerateFromCurrentMonth` for `true` e a lista resultante tiver `0` parcelas (contrato totalmente encerrado no passado), lançar `BusinessRuleException("Nenhuma parcela restante a partir do mês atual para a vigência informada. Ajuste a data de término ou desmarque a opção de parcelas em dia.")`.
- ✅ **Checkpoint de Validação:**
  - Rodar `dotnet build Sensatez.slnx`.
  - Testar via HTTP/Swagger criação de contrato `15/01/2026` a `14/01/2027` (confirma **12 parcelas: 02/2026 a 01/2027**) e criação com `onlyGenerateFromCurrentMonth: true` (confirma geração apenas do mês atual em diante).
- 💾 **Git Commit:**
  - `fix(contracts): gera 12 parcelas pos-pagas (mes seguinte ao inicio) e adiciona filtro de parcelas em dia`

---

### [x] TASK-07: Checkbox *"Parcelas anteriores em dia"* no Novo Contrato + prévia de parcelas

- ⚡ **Tier / Effort Sugerido:** `flash` — adição de controle booleano no formulário já existente de `ContractsPageComponent`, ajuste de cálculo seguro de meses em JS e prévia informativa de parcelas.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Para que o usuário possa cadastrar um contrato que começou meses atrás sem poluir a tela de inadimplência com boletos já pagos fora do sistema, expomos o checkbox *"Contrato já está em dia (gerar parcelas somente a partir do mês atual)"* direto no modal de Novo Contrato, com uma prévia em tempo real mostrando quantas parcelas e de qual mês até qual mês serão criadas. Aproveitamos para corrigir o bug clássico de `Date.setMonth()` em dias 29/30/31 no `applyDurationMonths`.
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-ui/src/app/domain/models/lease-contract.model.ts`
  - Editar: `sensatez-ui/src/app/presentation/pages/contracts/contracts.page.ts`
  - Editar: `sensatez-ui/src/app/presentation/pages/contracts/contracts.page.html`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `lease-contract.model.ts`, adicionar `onlyGenerateFromCurrentMonth?: boolean;` em `CreateLeaseContractRequest`.
  2. Em `contracts.page.ts`:
     - Adicionar `onlyGenerateFromCurrentMonth: [false]` no `contractForm`.
     - Em `openNewContractModal`, resetar `onlyGenerateFromCurrentMonth: false`.
     - Tornar `applyDurationMonths(months: number)` seguro contra overflow de dia (ex.: `31/08 + 30m` não pular para março) usando aritmética ano/mês/dia pura e subtraindo 1 dia.
     - Criar helper/getter `installmentsPreview` que espelha exatamente a fórmula do backend (`endExclusive = end + 1 dia`, primeira parcela = mês seguinte ao `startDate`, filtrando `>= mês atual` quando `onlyGenerateFromCurrentMonth` estiver marcado), retornando `{ count, firstLabel, lastLabel }`.
     - Enviar `onlyGenerateFromCurrentMonth: raw.onlyGenerateFromCurrentMonth` no `submitNewContract()`.
  3. Em `contracts.page.html`:
     - Logo acima do banner *"Automação do Motor de Contratos"*, adicionar card compacto com checkbox estilizado com os tokens do Sensatez:
       - Label: **"Parcelas anteriores já estão em dia"**
       - Subtexto: *"Gerar boletos somente a partir do mês atual em diante (ideal para cadastrar contratos já em andamento)."*
     - No banner dourado logo abaixo, exibir dinamicamente a prévia: ex. *"Serão geradas **12 parcelas** (02/2026 a 01/2027)"* ou alerta em âmbar caso `count === 0`.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-ui`.
  - Abrir o modal **+ Novo contrato**, testar `15/01/2026` + `+12m` → prévia mostra **12 parcelas (02/2026 a 01/2027)**; marcar o checkbox *"Parcelas anteriores já estão em dia"* → prévia atualiza imediatamente mostrando apenas do mês atual até `01/2027`.
- 💾 **Git Commit:**
  - `feat(contracts-ui): adiciona checkbox de parcelas em dia e previa de parcelas no novo contrato`

---

### [x] TASK-08: Endpoints de Baixa em Lote (sem multa/juros) e Exclusão em Lote de cobranças

- ⚡ **Tier / Effort Sugerido:** `critico` — operação financeira em lote com transação atômica, validação estrita de estado (`Pending` / `IsActive`), proteção contra IDs duplicados/inexistentes e ajuste de consulta em repositório.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Quando contratos antigos já foram cadastrados antes ou parcelas foram geradas indevidamente, o operador precisa selecionar várias parcelas vencidas e dar baixa de uma vez (sem aplicar multa/juros automáticos de hoje, pois foram pagas em dia fora do sistema) ou excluí-las em lote. Fazer isso em endpoints dedicados evita dezenas de chamadas HTTP concorrentes, garante consistência transacional e corrige também o `LeaseContractRepository` para nunca exibir parcelas excluídas (`IsActive == false`) no cronograma do contrato.
- 📍 **Arquivos a criar/editar:**
  - Criar: `src/Sensatez.Application/DTOs/Requests/BatchChargesRequests.cs`
  - Criar: `src/Sensatez.Application/DTOs/Responses/BatchChargesResponse.cs`
  - Criar: `src/Sensatez.Application/Validators/BatchChargesValidators.cs`
  - Editar: `src/Sensatez.Application/Repository/IRentChargeRepository.cs`
  - Editar: `src/Sensatez.Infra/Repository/RentChargeRepository.cs`
  - Editar: `src/Sensatez.Infra/Repository/LeaseContractRepository.cs`
  - Editar: `src/Sensatez.Application/Services/IRentChargeService.cs`
  - Editar: `src/Sensatez.Application/Services/RentChargeService.cs`
  - Editar: `src/Sensatez.Api/Controllers/ChargesController.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `BatchChargesRequests.cs`:
     ```csharp
     public record BatchPayChargesRequest(
         IReadOnlyList<Guid> ChargeIds,
         string PaymentMethod = "Pix",
         bool MarkAsTransferredToOwner = true,
         string? Notes = null);

     public record BatchDeleteChargesRequest(
         IReadOnlyList<Guid> ChargeIds,
         string? Reason = null);
     ```
  2. Em `BatchChargesResponse.cs`:
     ```csharp
     public record BatchChargeActionResponse(
         int ProcessedCount,
         decimal TotalAmountProcessed,
         IReadOnlyList<Guid> ProcessedChargeIds);
     ```
  3. Em `BatchChargesValidators.cs` (registrar automaticamente via FluentValidation já configurado):
     - `ChargeIds`: obrigatório, entre `1` e `100` itens, sem `Guid.Empty`, sem duplicados.
     - `PaymentMethod`: obrigatório, máx. 50 caracteres.
     - `Notes` / `Reason`: máx. 500 caracteres.
  4. Em `IRentChargeRepository` e `RentChargeRepository`:
     - Adicionar `Task<IReadOnlyList<RentCharge>> GetByIdsForUpdateAsync(IReadOnlyCollection<Guid> ids);` carregando todas as cobranças com `ch.IsActive && ids.Contains(ch.Id)` em 1 consulta tracked.
  5. Em `LeaseContractRepository.cs`:
     - Em `GetByIdWithDetailsAsync` e `GetAllAsync`, filtrar `.Include(c => c.Charges.Where(ch => ch.IsActive).OrderBy(ch => ch.DueDate))` (garantindo que parcelas excluídas sumam do cronograma do contrato!).
  6. Em `IRentChargeService` e `RentChargeService`:
     - **`BatchPayChargesAsync(BatchPayChargesRequest request)`:**
       - Valida request via FluentValidation.
       - Busca cobranças em `GetByIdsForUpdateAsync(request.ChargeIds)`. Se `charges.Count != request.ChargeIds.Count`, lança `NotFoundException("Uma ou mais cobranças selecionadas não foram encontradas ou estão inativas.")`.
       - Se alguma cobrança não estiver com `Status == ChargeStatus.Pending`, lança `BusinessRuleException("Apenas cobranças em aberto (pendentes) podem receber baixa em lote.")`.
       - Para cada cobrança:
         - **Sem multa e sem juros** (`PenaltyAmount = 0m`, `InterestAmount = 0m`, `DiscountAmount = 0m`).
         - Calcula split via `RentCalculator.CalculateSplit(charge.OriginalAmount, 0m, 0m, 0m, charge.CommissionPercentage)`.
         - Define `Status = ChargeStatus.Paid`, `PaidAt = charge.DueDate.ToDateTime(new TimeOnly(12, 0), DateTimeKind.Utc)`, `PaidAmount = totalAmount`, `PaymentMethod = request.PaymentMethod.Trim()`.
         - Se `request.MarkAsTransferredToOwner`: define `IsTransferredToOwner = true`, `TransferredToOwnerAt = charge.PaidAt`.
         - Anexa nota (ex.: `request.Notes` ou `"[Baixa em lote — sem multa/juros]"`).
       - Persiste tudo atomicamente com `await chargeRepository.SaveChangesAsync();` e retorna `BatchChargeActionResponse`.
     - **`BatchDeleteChargesAsync(BatchDeleteChargesRequest request)`:**
       - Valida request e busca via `GetByIdsForUpdateAsync`. Se faltar algum ID, lança `NotFoundException`.
       - Se alguma cobrança estiver com `Status == ChargeStatus.Paid`, lança `BusinessRuleException("Não é possível excluir cobranças que já foram pagas.")`.
       - Para cada cobrança: `charge.IsActive = false`, `charge.Status = ChargeStatus.Cancelled`, anexa motivo em `Notes` se informado.
       - Persiste tudo atomicamente com `SaveChangesAsync()` e retorna `BatchChargeActionResponse`.
  7. Em `ChargesController.cs`:
     - `[HttpPost("batch/pay")]` → `BatchPay([FromBody] BatchPayChargesRequest request)`
     - `[HttpPost("batch/delete")]` → `BatchDelete([FromBody] BatchDeleteChargesRequest request)`
- ✅ **Checkpoint de Validação:**
  - Rodar `dotnet build Sensatez.slnx`.
  - Testar ambos endpoints no Swagger/HTTP verificando que: (a) `batch/pay` dá baixa sem multa/juros e remove as parcelas da rota `/api/charges/overdue`; (b) `batch/delete` faz soft-delete e remove tanto da inadimplência quanto do cronograma do contrato e KPIs do dashboard.
- 💾 **Git Commit:**
  - `feat(charges): adiciona endpoints de baixa em lote sem multa e exclusao em lote de cobrancas`

---

### [x] TASK-09: Checkboxes e Barra Contextual Dourada na aba Inadimplência (Proposta A)

- ⚡ **Tier / Effort Sugerido:** `flash` — sincronização única da **Proposta A** aprovada no Figma (`node-id=4-178`) apenas na aba `Inadimplência & Cobrança` (`OVERDUE`) de `sensatez-ui`.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Com os endpoints em lote prontos no backend, conectamos a interface da aba **Inadimplência & Cobrança** (tanto tabela desktop quanto cards mobile) seguindo fielmente a **Proposta A**: quando nada está selecionado, a tela fica limpa como hoje; ao marcar 1 ou mais checkboxes, o cabeçalho se transforma na **Barra Contextual Dourada** com contagem, soma total e ações rápidas de **Marcar Recebido** (com modal de confirmação claro sobre ausência de multa/juros + toggle repasse ao proprietário) e **Excluir** (com confirmação segura).
- 📍 **Arquivos a criar/editar:**
  - Editar: `sensatez-ui/src/app/domain/models/rent-charge.model.ts`
  - Editar: `sensatez-ui/src/app/domain/ports/charge.port.ts`
  - Editar: `sensatez-ui/src/app/infrastructure/adapters/http/http-charge.adapter.ts`
  - Editar: `sensatez-ui/src/app/application/use-cases/dashboard-hub/financial-hub.store.ts`
  - Editar: `sensatez-ui/src/app/presentation/pages/financial-hub/financial-hub.page.ts`
  - Editar: `sensatez-ui/src/app/presentation/pages/financial-hub/financial-hub.page.html`
- 💻 **Especificação Técnica & Código Base:**
  1. Em `rent-charge.model.ts`, adicionar `BatchPayChargesRequest`, `BatchDeleteChargesRequest` e `BatchChargeActionResponse`.
  2. Em `charge.port.ts` e `http-charge.adapter.ts`, adicionar `batchPay(request)` (`POST /api/charges/batch/pay`) e `batchDelete(request)` (`POST /api/charges/batch/delete`).
  3. Em `financial-hub.store.ts`, adicionar:
     - `readonly batchProcessing = signal<boolean>(false);`
     - Métodos `batchPayOverdueCharges(request, onSuccess?)` e `batchDeleteOverdueCharges(request, onSuccess?)` que chamam a API, exibem toast de sucesso com quantidade processada e recarregam `loadAllHubData()`.
  4. Em `financial-hub.page.ts`:
     - Signals de seleção restritos à aba `OVERDUE`:
       - `readonly selectedOverdueIds = signal<Set<string>>(new Set());`
       - `readonly selectedOverdueItems = computed(...)` (sempre filtrado pelos itens atualmente existentes em `hubStore.overdueData()?.items`, evitando IDs fantasmas após reload).
       - `readonly selectedOverdueOriginalTotal = computed(...)` (soma de `originalAmount` dos itens selecionados).
       - `readonly allOverdueSelected = computed(...)` e `readonly someOverdueSelected = computed(...)` (para estado `indeterminate` do checkbox master).
     - Métodos: `toggleOverdueSelection(chargeId)`, `toggleAllOverdueSelection(checked)`, `clearOverdueSelection()`.
     - Estados de confirmação segura (modais/caixas compactas): `batchModalMode = signal<'pay' | 'delete' | null>(null)`, `batchPaymentMethod = signal('Pix')`, `batchMarkTransferred = signal(true)`, `batchNotes = signal('')`.
  5. Em `financial-hub.page.html` (somente dentro de `@if (hubStore.activeTab() === 'OVERDUE')` — **Proposta A**):
     - **Desktop (Tabela):**
       - Adicionar primeira coluna `<th>` / `<td>` com checkbox (`accent-[#D4A872]`).
       - Quando `selectedOverdueItems().length > 0`, substituir o cabeçalho superior do card da tabela pela **Barra Contextual Dourada** (`border-[#D4A872]/40 bg-[#D4A872]/12`), exibindo checkbox master + `{{ selectedOverdueItems().length }} selecionada(s) ({{ selectedOverdueOriginalTotal() | currency:'BRL' }})`, botão verde `✓ Marcar Recebido`, botão vermelho outline `🗑 Excluir` e botão discreto `Limpar`.
       - Aplicar destaque suave `bg-[#D4A872]/5` nas `<tr>` selecionadas.
     - **Mobile (Cards):**
       - Adicionar checkbox no topo de cada card de inadimplência e exibir a mesma **Barra Contextual Dourada** compacta no topo da lista quando houver 1+ selecionados (com botão *Selecionar todos*).
     - **Modais de Confirmação:**
       - *Marcar como Recebido em lote:* mostra quantidade e soma do **valor original** (aviso explícito: *"Baixa sem multa e sem juros, usando a data de vencimento de cada parcela"*), select de Meio de Pagamento (`Pix`, `Boleto`, `Transferência`, `Dinheiro`), checkbox marcado por padrão **"Também marcar como repassado ao proprietário"** e campo opcional de observação.
       - *Excluir em lote:* mostra quantidade de boletos que serão removidos da inadimplência e do contrato, campo opcional de motivo e botão vermelho **"Confirmar Exclusão"**.
- ✅ **Checkpoint de Validação:**
  - Rodar `npm run build` dentro de `sensatez-ui`.
  - Testar na aba **Inadimplência & Cobrança** (desktop e mobile): selecionar múltiplas parcelas, confirmar a Barra Contextual Dourada, testar **Marcar Recebido em lote** e **Excluir em lote** verificando atualização imediata dos contadores, KPIs e cronograma do contrato.
- 💾 **Git Commit:**
  - `feat(financial-hub): adiciona checkboxes e barra contextual de acoes em lote na inadimplencia (Proposta A)`

---

### [x] TASK-SEC: Auditoria de Segurança Pré-Push (`agent_security`)

- ⚡ **Tier / Effort Sugerido:** `critico` — análise profunda SAST/OWASP Top 10 sobre todo o `git diff` da `FEAT-002` antes de qualquer `git push`.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Esta feature toca em endpoints financeiros em lote (`batch/pay` e `batch/delete`), migration de banco (`TenantId` em `Inspection`), carregamento de fontes no PDF e upload concorrente no R2. A auditoria `agent_security` garante zero vulnerabilidades **Críticas** ou **Altas** (IDOR, mass assignment, bypass de validação de status pago/inativo, vazamento de PII, DoS por lote sem limite ou XSS/injeção no PDF) antes de liberar o push.
- 📍 **Arquivos a criar/editar:**
  - Auditar todo o `git diff` da branch contra `main`/`HEAD` anterior à `FEAT-002`.
  - Corrigir eventuais achados Críticos ou Altos antes de finalizar commits.
  - Gravar `.git/vibe-security-approved.json` com o hash exato de `git rev-parse HEAD` após aprovação (0 Críticas, 0 Altas).
- 💻 **Especificação Técnica & Código Base:**
  1. Executar a skill `agent_security` em subagente isolado (`Model: "inherit"`) sobre o `git diff` completo.
  2. Validar especialmente:
     - Autorização (`[Authorize]`) e limites de quantidade (`1..100`) nos novos endpoints `batch/pay` e `batch/delete`.
     - Impossibilidade de excluir parcelas já pagas (`ChargeStatus.Paid`) ou pagar parcelas canceladas/inativas.
     - Validação de `TenantId` ativo e `LeaseContractId` pertencente ao `PropertyId` da vistoria em `InspectionService`.
     - Sanitização defensiva no `SensatezPdfGeneratorService` e revogação de `ObjectURL` no `InspectionStore` sem vazamento de memória/credenciais.
  3. Zerar todas as vulnerabilidades **Críticas** e **Altas**.
  4. Após commits finais, gravar `.git/vibe-security-approved.json` com `{ "commit": "<HEAD>", "approvedAt": "<ISO-UTC>", "critical": 0, "high": 0, "summary": "..." }`.
- ✅ **Checkpoint de Validação:**
  - `dotnet build Sensatez.slnx` verde.
  - `npm run build` em `sensatez-ui` e `sensatez-vistoria-ui` verdes.
  - Relatório `agent_security` com **0 Críticas** e **0 Altas** + `.git/vibe-security-approved.json` válido para o `HEAD`.
- 💾 **Git Commit:**
  - `chore(security): aplica correcoes da auditoria agent_security da FEAT-002` *(se houver ajustes)*
