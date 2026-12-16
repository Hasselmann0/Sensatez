# FEAT-002 — Múltiplos Inquilinos (Locatários) por Contrato de Locação

## 1. Resumo da Mudança & Análise de Impacto

- **Objetivo:** Permitir vincular **2, 3, 4 ou mais inquilinos (locatários)** em um mesmo contrato de locação na aplicação padrão da Sensatez (`Sensatez.Api` + `sensatez-ui`), mantendo a ordem dos locatários com um **Locatário 1 (Titular)** e permitindo também **editar os participantes** de contratos já ativos.
- **O que muda:**
  - Nova tabela associativa `LeaseContractTenants` (`LeaseContractId`, `TenantId`, `IsPrimary`, `SortOrder`, `CreatedAt`) com backfill automático dos contratos já existentes na migration.
  - Endpoints de contratos (`POST /api/contracts` aceitando `tenantIds[]` e `PUT /api/contracts/{id}/tenants` para gerenciar locatários de contratos ativos).
  - Respostas de contrato, cobrança (Raio-X), inadimplência, extrato e alertas passando a refletir todos os locatários vinculados.
  - Interface de Contratos (`sensatez-ui`) atualizada com a **Proposta B — Lista Dinâmica** aprovada no Paper.design.
- **O que permanece intacto (Retrocompatibilidade / Zero Regressão):**
  - A coluna `LeaseContracts.TenantId` continua existindo e sempre sincronizada com o Locatário 1 (Titular), garantindo 100% de compatibilidade com dados existentes e com o módulo de Vistoria (`sensatez-vistoria-ui`).
  - `CreateLeaseContractRequest` continua aceitando `tenantId` único como fallback caso um cliente legado envie o formato antigo.
  - Nenhum arquivo de `sensatez-vistoria-ui` será alterado.
- **Decisão Visual Aprovada no Paper.design:**
  - Arquivo: `Sensatez Vistorias Mobile` → Página `Contratos — Múltiplos Inquilinos` → Artboard **`Proposta B — Lista Dinâmica`** (`https://app.paper.design/file/01M9TY91SVXFJ63H721YTX22QN/Pa2`).
  - Modal "Novo Contrato de Locação" com linhas numeradas de `<select>` (`Locatário 1 · Titular` com destaque `#D4A872`, `Locatário 2`, `Locatário 3`... com lixeira `#F43F5E`) + botão tracejado full-width `+ Adicionar outro inquilino`.
  - Drawer de Detalhes com cards numerados (`1º`, `2º`, `3º`...), CPF formatado, botão `WhatsApp` condicional (oculto quando sem celular) e ação `Editar locatários`.

---

## 2. Tabela Resumo das Tasks

| Status | ID | Título | Tier / Effort | Escopo |
| :--- | :--- | :--- | :--- | :--- |
| `[x]` | `TASK-01` | Entidade `LeaseContractTenant`, EF Core Config e Migration com Backfill | `critico` | DB / Domain / Infra |
| `[x]` | `TASK-02` | DTOs, Validadores, Repositórios, Serviços e Endpoints Multi-Inquilino | `critico` | Back-end (.NET) |
| `[x]` | `TASK-03` | Models, ContractPort, HttpContractAdapter e ContractsStore | `flash` | Front-end (Core/Store) |
| `[x]` | `TASK-04` | Sincronização Única da UI (`Proposta B — Lista Dinâmica`) no `sensatez-ui` | `flash` | Front-end (UI) |
| `[x]` | `TASK-SEC` | Auditoria de Segurança Pré-Push (`agent_security`) | `critico` | Segurança (AppSec) |

---

## 3. Lista de Tasks em Zero-Break Order

### [x] TASK-01: Entidade `LeaseContractTenant`, EF Core Config e Migration com Backfill

- ⚡ **Tier / Effort Sugerido:** `critico` — Envolve modelagem relacional N:N em banco já existente (SQLite/Turso) com backfill SQL retrocompatível para não perder vínculos de contratos em produção.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Hoje cada `LeaseContract` aponta para um único `TenantId`. Para suportar 2, 3, 4 ou mais inquilinos sem quebrar contratos já salvos nem o app de Vistoria, criamos uma tabela de junção `LeaseContractTenants` mantendo `TenantId` sincronizado com o titular (`IsPrimary = true`, `SortOrder = 0`). O backfill direto na migration garante que todo contrato antigo já apareça na nova tabela ao subir o sistema.
- 📍 **Arquivos a criar/editar:**
  - Criar `src/Sensatez.Domain/Entities/LeaseContractTenant.cs`
  - Editar `src/Sensatez.Domain/Entities/LeaseContract.cs`
  - Editar `src/Sensatez.Domain/Entities/Tenant.cs`
  - Criar `src/Sensatez.Infra/Data/Configurations/LeaseContractTenantConfiguration.cs`
  - Editar `src/Sensatez.Infra/Data/SensatezDbContext.cs`
  - Editar `src/Sensatez.Infra/Data/DatabaseSeeder.cs`
  - Gerar migration `src/Sensatez.Infra/Migrations/<timestamp>_AddLeaseContractTenants.cs` (e atualizar `SensatezDbContextModelSnapshot.cs`)
- 💻 **Especificação Técnica & Código Base:**
  1. Criar `LeaseContractTenant` em `Sensatez.Domain.Entities`:
     - `Guid LeaseContractId`, `Guid TenantId`, `bool IsPrimary`, `int SortOrder`, `DateTime CreatedAt = DateTime.UtcNow`, navegações `LeaseContract` e `Tenant`.
  2. Adicionar `public ICollection<LeaseContractTenant> ContractTenants { get; set; } = [];` em `LeaseContract` e em `Tenant`.
  3. Configurar `LeaseContractTenantConfiguration`:
     - Tabela `"LeaseContractTenants"`, chave composta `(LeaseContractId, TenantId)`, índice em `TenantId`.
     - FK `LeaseContractId` com `OnDelete(DeleteBehavior.Cascade)` e FK `TenantId` com `OnDelete(DeleteBehavior.Restrict)`.
  4. Registrar `public DbSet<LeaseContractTenant> LeaseContractTenants => Set<LeaseContractTenant>();` em `SensatezDbContext`.
  5. Gerar migration via `dotnet ef migrations add AddLeaseContractTenants --project src/Sensatez.Infra --startup-project src/Sensatez.Api`.
  6. Adicionar no final do método `Up()` da migration o backfill SQL idempotente:
     ```sql
     INSERT INTO "LeaseContractTenants" ("LeaseContractId", "TenantId", "IsPrimary", "SortOrder", "CreatedAt")
     SELECT "Id", "TenantId", 1, 0, "CreatedAt"
     FROM "LeaseContracts"
     WHERE "TenantId" IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM "LeaseContractTenants" lct
           WHERE lct."LeaseContractId" = "LeaseContracts"."Id"
             AND lct."TenantId" = "LeaseContracts"."TenantId"
       );
     ```
  7. Atualizar `DatabaseSeeder.CreateContractWithSchedule` para também adicionar o registro `LeaseContractTenant` (`IsPrimary = true`, `SortOrder = 0`).
- ✅ **Checkpoint de Validação:**
  - `dotnet build src/Sensatez.Api/Sensatez.Api.csproj --no-restore -m:1 /nr:false` com 0 erros e 0 avisos.
  - Verificar SQL gerado da migration via `dotnet ef migrations script 20261214175813_AddInspectionsModule AddLeaseContractTenants --project src/Sensatez.Infra --startup-project src/Sensatez.Api --no-build`.
- 💾 **Git Commit:** `feat(infra): add LeaseContractTenants entity, EF mapping and backfill migration`

---

### [x] TASK-02: DTOs, Validadores, Repositórios, Serviços e Endpoints Multi-Inquilino

- ⚡ **Tier / Effort Sugerido:** `critico` — Altera regras centrais de contrato, proteção contra inativação de co-inquilinos, queries EF Core com split query e múltiplos mappers sem regressão.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Não basta salvar uma lista de IDs: precisamos validar se todos os inquilinos existem e estão ativos, impedir duplicatas, bloquear a inativação de qualquer co-inquilino com contrato ativo e garantir que o histórico do inquilino, a agenda, o Raio-X, a inadimplência, o extrato do proprietário e a vistoria enxerguem todos os locatários corretamente.
- 📍 **Arquivos a criar/editar:**
  - Criar `src/Sensatez.Application/DTOs/Requests/UpdateContractTenantsRequest.cs`
  - Criar `src/Sensatez.Application/Validators/UpdateContractTenantsRequestValidator.cs`
  - Editar `src/Sensatez.Application/DTOs/Requests/CreateLeaseContractRequest.cs`
  - Editar `src/Sensatez.Application/DTOs/Responses/LeaseContractResponse.cs`
  - Editar `src/Sensatez.Application/DTOs/Responses/RentChargeDetailResponse.cs`
  - Editar `src/Sensatez.Application/DTOs/Responses/OverdueSummaryResponse.cs`
  - Editar `src/Sensatez.Application/Validators/CreateLeaseContractRequestValidator.cs`
  - Editar `src/Sensatez.Application/Repository/ITenantRepository.cs` e `src/Sensatez.Infra/Repository/TenantRepository.cs`
  - Editar `src/Sensatez.Application/Repository/ILeaseContractRepository.cs` e `src/Sensatez.Infra/Repository/LeaseContractRepository.cs`
  - Editar `src/Sensatez.Infra/Repository/RentChargeRepository.cs`
  - Editar `src/Sensatez.Infra/Repository/InspectionRepository.cs`
  - Editar `src/Sensatez.Application/Mappers/LeaseContractMapper.cs`
  - Editar `src/Sensatez.Application/Mappers/RentChargeMapper.cs`
  - Editar `src/Sensatez.Application/Mappers/InspectionMapper.cs`
  - Editar `src/Sensatez.Application/Services/ILeaseContractService.cs` e `src/Sensatez.Application/Services/LeaseContractService.cs`
  - Editar `src/Sensatez.Application/Services/RentChargeService.cs`
  - Editar `src/Sensatez.Application/Services/DashboardService.cs`
  - Editar `src/Sensatez.Api/Controllers/ContractsController.cs`
- 💻 **Especificação Técnica & Código Base:**
  1. Criar `ContractTenantItemResponse(Guid TenantId, string FullName, string Document, string? Phone, bool IsPrimary, int SortOrder)` em `LeaseContractResponse.cs`.
  2. Atualizar `CreateLeaseContractRequest` para aceitar `Guid? TenantId = null` e `IReadOnlyList<Guid>? TenantIds = null` (método helper `ResolveTenantIds()`).
  3. Criar `UpdateContractTenantsRequest(IReadOnlyList<Guid> TenantIds)` e `UpdateContractTenantsRequestValidator` (1 a 20 inquilinos, sem `Guid.Empty`, sem duplicados).
  4. Atualizar `CreateLeaseContractRequestValidator` para validar os IDs resolvidos (mínimo 1, máximo 20, sem `Guid.Empty`, sem duplicados).
  5. Adicionar `Task<IReadOnlyList<Tenant>> GetByIdsAsync(IEnumerable<Guid> ids)` em `ITenantRepository`/`TenantRepository` e atualizar `HasActiveContractAsync` para checar `c.TenantId == tenantId || c.ContractTenants.Any(ct => ct.TenantId == tenantId)`.
  6. Atualizar `LeaseContractRepository` (`AsSplitQuery()` + `.Include(c => c.ContractTenants).ThenInclude(ct => ct.Tenant)`), filtro `tenantId` cobrindo `ContractTenants`, e método `ReplaceContractTenantsAsync(Guid contractId, IEnumerable<LeaseContractTenant> items)`.
  7. Atualizar `RentChargeRepository` e `InspectionRepository` com `.AsSplitQuery()` + `.Include(...ContractTenants).ThenInclude(ct => ct.Tenant)`.
  8. Atualizar mappers e services:
     - Helper compartilhado em `LeaseContractMapper` (`GetOrderedTenantItems(LeaseContract)` e `FormatTenantsDisplayName(LeaseContract)`) com fallback para `contract.Tenant` caso `ContractTenants` esteja vazio.
     - `LeaseContractResponse`, `RentChargeDetailResponse`, `OverdueChargeItemResponse` recebem `IReadOnlyList<ContractTenantItemResponse> Tenants` mantendo `TenantId`, `TenantName` (nomes separados por `, `) e `TenantPhone` (do titular ou primeiro com telefone) para retrocompatibilidade.
     - `InspectionMapper`: `TenantName` consolidado com todos os locatários do contrato (e `TenantDocument` consolidado ou do titular) mantendo o contrato JSON existente de `InspectionPropertySnapshotResponse`.
     - `LeaseContractService.CreateAsync`: valida existência e `IsActive` de todos os `TenantIds`, grava `TenantId = tenantIds[0]` e popula `ContractTenants` com `IsPrimary = (i == 0)` e `SortOrder = i`.
     - `LeaseContractService.UpdateTenantsAsync(Guid id, UpdateContractTenantsRequest request)` + `ContractsController` `[HttpPut("{id:guid}/tenants")]`: permite atualizar os locatários de contratos ativos com as mesmas validações.
- ✅ **Checkpoint de Validação:**
  - `dotnet build src/Sensatez.Api/Sensatez.Api.csproj --no-restore -m:1 /nr:false` com 0 erros e 0 avisos.
- 💾 **Git Commit:** `feat(contracts): support multiple tenants on creation, queries and participant updates`

---

### [x] TASK-03: Models, ContractPort, HttpContractAdapter e ContractsStore (`sensatez-ui`)

- ⚡ **Tier / Effort Sugerido:** `flash` — Atualização direta de interfaces TypeScript, porta HTTP e store Angular com contratos já definidos na TASK-02.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Separar a atualização da camada de domínio/infraestrutura do Angular antes dos templates HTML garante que o contrato de dados esteja 100% tipado e compilando antes de mexer nos componentes de tela.
- 📍 **Arquivos a criar/editar:**
  - Editar `sensatez-ui/src/app/domain/models/lease-contract.model.ts`
  - Editar `sensatez-ui/src/app/domain/models/rent-charge.model.ts`
  - Editar `sensatez-ui/src/app/domain/ports/contract.port.ts`
  - Editar `sensatez-ui/src/app/infrastructure/adapters/http/http-contract.adapter.ts`
  - Editar `sensatez-ui/src/app/application/use-cases/contracts/contracts.store.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Adicionar `ContractTenantItem` (`tenantId`, `fullName`, `document`, `phone`, `isPrimary`, `sortOrder`) em `lease-contract.model.ts`.
  2. Atualizar `CreateLeaseContractRequest` (`tenantId?: string`, `tenantIds: string[]`), adicionar `UpdateContractTenantsRequest` (`tenantIds: string[]`), e adicionar `tenants?: ContractTenantItem[]` em `LeaseContractResponse`.
  3. Adicionar `tenants?: ContractTenantItem[]` em `RentChargeDetailResponse` e `OverdueChargeItemResponse` (`rent-charge.model.ts`).
  4. Adicionar `updateTenants(id: string, request: UpdateContractTenantsRequest): Observable<LeaseContractResponse>` em `ContractPort` e `HttpContractAdapter` (`PUT ${this.baseUrl}/${id}/tenants`).
  5. Adicionar `updateContractTenants(id, payload, onSuccess?)` em `ContractsStore` atualizando `selectedContract`, recarregando `contracts` e disparando notificação de sucesso.
- ✅ **Checkpoint de Validação:**
  - `npm --prefix sensatez-ui run build` concluído sem erros.
- 💾 **Git Commit:** `feat(sensatez-ui): add multi-tenant contract models, HTTP adapter and store action`

---

### [x] TASK-04: Sincronização Única da UI (`Proposta B — Lista Dinâmica`) no `sensatez-ui`

- ⚡ **Tier / Effort Sugerido:** `flash` — Sincronização única de layout já aprovado no Paper.design (`Proposta B — Lista Dinâmica`) usando os Design Tokens existentes do projeto.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Implementar a Proposta B aprovada no Paper.design em um único passo cirúrgico evita iteração visual no código e mantém consistência total entre o modal de criação, a listagem de contratos, o Drawer de Detalhes (incluindo edição de participantes em contratos ativos) e o contato via WhatsApp no Raio-X e Inadimplência.
- 📍 **Arquivos a criar/editar:**
  - Editar `sensatez-ui/src/app/presentation/pages/contracts/contracts.page.ts`
  - Editar `sensatez-ui/src/app/presentation/pages/contracts/contracts.page.html`
  - Editar `sensatez-ui/src/app/presentation/pages/financial-hub/drawers/charge-xray-drawer.component.html`
  - Editar `sensatez-ui/src/app/presentation/pages/financial-hub/financial-hub.page.html`
- 💻 **Especificação Técnica & Código Base:**
  1. **Modal "Novo Contrato de Locação" (`contracts.page.ts` + `contracts.page.html`) — Proposta B:**
     - Substituir `tenantId` único por `FormArray` `tenantIds` (inicializado com 1 controle obrigatório).
     - Renderizar bloco `Locatários do Contrato *` com linhas numeradas:
       - Linha 1 com destaque dourado (`border-[#D4A872]/60`), label `Locatário 1 · Titular`.
       - Linhas 2, 3, 4... com label `Locatário N`, opção de promover a titular (`↑ Titular` ou estrela) e botão de remover em rose (`text-rose-500`) quando houver mais de 1 linha.
       - Opções já escolhidas em outras linhas ficam desabilitadas (`[disabled]="isTenantSelectedElsewhere(t.id, i)"`) para evitar duplicatas.
     - Botão tracejado full-width `+ Adicionar outro inquilino` (`border-dashed border-[#D4A872]/50 text-[#5C3A21] dark:text-[#D4A872]`).
     - Enviar `tenantIds` (e `tenantId: tenantIds[0]`) em `submitNewContract()`.
  2. **Listagem de Contratos (Mobile Cards + Tabela Desktop):**
     - Exibir titular + badge `+N` quando houver co-inquilinos (e lista completa nos detalhes/subtítulo), garantindo que a busca (`filteredContracts`) pesquise também em `c.tenants` (nome e CPF).
  3. **Drawer de Detalhes do Contrato (`contracts.page.html` + `contracts.page.ts`):**
     - Importar `WhatsappButtonComponent` em `contracts.page.ts`.
     - Bloco `Locatários do Contrato ({{ sc.tenants?.length || 1 }})` com cards numerados (`1º`, `2º`, `3º`...), badge `Titular` no 1º, CPF formatado (`cpfCnpj`), botão `<app-whatsapp-button>` condicional (ou etiqueta discreta `Sem celular`).
     - Em contratos ativos, botão `✏️ Editar locatários` que abre o painel inline com a mesma **Lista Dinâmica** (`+ Adicionar outro inquilino`, remover, promover a titular, `Salvar locatários`).
  4. **Raio-X da Cobrança (`charge-xray-drawer.component.html`) & Inadimplência (`financial-hub.page.html`):**
     - Exibir todos os locatários quando `tenants.length > 1`, cada um com seu `<app-whatsapp-button>` (oculto automaticamente se não tiver celular cadastrado).
- ✅ **Checkpoint de Validação:**
  - `npm --prefix sensatez-ui run build` concluído sem erros.
- 💾 **Git Commit:** `feat(sensatez-ui): implement dynamic multi-tenant list UI in contracts and charges`

---

### [x] TASK-SEC: Auditoria de Segurança Pré-Push (`agent_security`)

- ⚡ **Tier / Effort Sugerido:** `critico` — Gate obrigatório de segurança em contexto isolado (`inherit` no melhor modelo ativo) sobre todo o `git diff` antes de liberar o código para commit/push.
- 🎯 **Por quê (Didático — Nível Júnior):**
  Mudanças que alteram relacionamentos N:N, endpoints `PUT` e validações de entrada podem introduzir IDOR, DoS por listas gigantes, SQL injection em migrations/queries ou vazamento de dados. A auditoria independente garante 0 vulnerabilidades Críticas e 0 Altas.
- 📍 **Arquivos a auditar:**
  - Todo o `git diff` e arquivos novos da feature (telefone opcional + múltiplos inquilinos).
- 💻 **Especificação Técnica & Código Base:**
  1. Acionar subagente isolado com `Model: "inherit"` lendo `C:\Users\isaac\.gemini\config\skills\agent_security\SKILL.md`.
  2. Auditar os 10 pilares OWASP/CWE sobre todas as alterações.
  3. Corrigir qualquer achado Crítico ou Alto e revalidar builds.
  4. Emitir relatório consolidado de segurança (e gravar `.git/vibe-security-approved.json` se os commits forem finalizados para push).
- ✅ **Checkpoint de Validação:**
  - 0 vulnerabilidades Críticas e 0 Altas + builds `.NET` e `sensatez-ui` verdes.
- 💾 **Git Commit:** N/A (validação pré-push)
