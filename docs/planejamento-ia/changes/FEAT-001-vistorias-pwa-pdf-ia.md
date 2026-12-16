# FEAT-001 — Módulo de Vistorias Imobiliárias (PWA Mobile + Cloudflare R2 + PDF `pdfmake` + Visão IA Gemini)

> **Skill aplicada:** `agente-incrementador` (Etapa 3) + `Agente_RoadMap` + `vibe-loop`  
> **Branch obrigatória de trabalho:** `develop` *(NUNCA commitar ou dar push direto na `main` — a `main` publica automaticamente em produção)*  
> **Arquitetura escolhida:** **Caminho 1** — Módulo integrado ao backend `.NET 10` (`Sensatez.Api` no Render Free + Turso libSQL) + **Cloudflare R2** (Object Storage privado com Presigned URLs) + **PWA separado** (`sensatez-vistoria-ui/` em Angular 18 + Tailwind no Cloudflare Pages) + **Geração de PDF no front-end com `pdfmake` oficial** + **Assistente de Visão IA (Google Gemini API Free Tier → escalável para Gemini Flash)**.

---

## 1. Resumo da Mudança & Análise de Impacto

### 1.1. Objetivo da Feature
Permitir que o vistoriador da **Sensatez Imóveis** realize vistorias de **Entrada**, **Saída** ou **Conferência Complementar** pelo celular (tirando fotos na hora pela câmera **ou** enviando fotos da galeria por ambiente), com:
1. **Compressão automática no celular** (~1280–1600px, JPEG ~250 KB) e **upload direto para o Cloudflare R2** via Presigned URL (zero carga de imagem na RAM de 512 MB do Render Free).
2. **Checklist descritivo por ambiente** com os **5 critérios oficiais** da Sensatez (`Bom`, `Regular`, `Ruim`, `Não se aplica`, `Não testado`) e legendas (`Local/detalhe`) em cada foto.
3. **Assistente de IA com Visão (opcional por ambiente):** envia as 2–4 fotos do ambiente para o **Google Gemini API** (via backend `.NET`, nunca expondo chave nem enviando dados pessoais/CPF/nome), pré-preenchendo notas, observações técnicas e sugestões de legenda para revisão humana obrigatória.
4. **Geração do Laudo PDF Oficial da Sensatez (9 Seções)** diretamente no navegador com **`pdfmake` oficial**, sem bug de quebra de legenda entre páginas (`unbreakable: true`) e com persistência opcional do PDF final no R2.

### 1.2. Mapa de Impacto & Garantia de Zero Regressão
- **O que MUDA (100% aditivo):**
  - `src/Sensatez.Domain`: novos Enums (`InspectionType`, `InspectionStatus`, `InspectionItemCondition`) e 5 novas Entidades (`Inspection`, `InspectionRoom`, `InspectionChecklistItem`, `InspectionPhoto`, `InspectionOccurrence`).
  - `src/Sensatez.Infra`: 5 novos `DbSet` em `SensatezDbContext`, 5 configurações Fluent API, 1 migration aditiva SQLite/Turso, `R2StorageService` (`AWSSDK.S3`) e `GeminiVisionService` (`HttpClient` tipado).
  - `src/Sensatez.Application`: DTOs, Mappers, Validators, `RoomTemplates`, `IInspectionRepository`, `IInspectionService`, `IStorageService`, `IInspectionAiService`.
  - `src/Sensatez.Api`: `InspectionsController`, registro DI em `Program.cs` e nova origem permitida em `Cors:AllowedOrigins`.
  - `sensatez-vistoria-ui/`: novo aplicativo PWA mobile em Angular 18 + Tailwind + `pdfmake` oficial.
- **O que PERMANECE 100% INTACTO:**
  - Todas as tabelas existentes (`Users`, `Owners`, `Tenants`, `Properties`, `LeaseContracts`, `RentCharges`), migrations anteriores, serviços financeiros, contratos, cobranças, autenticação JWT e o painel web `sensatez-ui/`.

### 1.3. Decisão Visual & Gate Paper.design MCP
- **Classificação Visual:** **Criação Nova** (novo PWA mobile `sensatez-vistoria-ui/`).
- **Design Tokens herdados de `sensatez-ui/src/styles/_tokens.scss` e `tailwind.config.js`:**
  - Ouro principal: `--brand-gold: #d4a872` / `--brand-gold-dark: #b8864b` / `--brand-bronze: #5c3a21`
  - Superfícies Dark: `--surface-bg: #0d0d10` / `--surface-card: #151519` / `--surface-border: #262630`
  - Superfícies Light: `--surface-bg: #f8fafc` / `--surface-card: #ffffff` / `--surface-border: #e2e8f0`
  - Tipografia: `Inter` (corpo) e `Plus Jakarta Sans` (títulos)
  - PDF Oficial Sensatez: Ouro institucional `#9A8040`, fundo suave de cabeçalhos/legendas `#F2EFE9`, bordas `#4A4A4A`
- **Decisão Visual Aprovada no Paper.design:** ✅ **Opção 1 — Dark Executivo Sensatez** (`Sensatez Vistorias Mobile` → `Page 1` → Artboards `Opção 1A — Vistorias & Nova Capa (Dark)` e `Opção 1B — Ambiente: Fotos + IA + Checklist (Dark)` — `https://app.paper.design/file/01M9TY91SVXFJ63H721YTX22QN/Pa1`). Paleta `#0D0D10` bg, `#151519` surface, `#1C1C22` elevated card, `#262630` border, `#D4A872` / `#B8864B` ouro, 5 notas em grade simétrica 3+2 (`Bom`, `Regular`, `Ruim`, `Não se aplica`, `Não testado`), botões grandes `Tirar Foto` / `Galeria` + `✨ Analisar Ambiente com IA` + `Notas rápidas de teste`.

---

## 2. Modelagem de Domínio & Contratos de API

### 2.1. Diagrama Entidade-Relacionamento (Módulo Vistorias integrado ao Sensatez)

```mermaid
erDiagram
    Properties ||--o{ Inspections : "possui vistorias"
    LeaseContracts ||--o{ Inspections : "vincula (opcional)"
    Users ||--o{ Inspections : "vistoria realizada por"
    Inspections ||--o{ InspectionRooms : "contem ambientes"
    Inspections ||--o{ InspectionOccurrences : "registra ocorrencias (Sec 6)"
    Inspections ||--o{ InspectionPhotos : "fotos complementares (Sec 7)"
    InspectionRooms ||--o{ InspectionChecklistItems : "itens avaliados"
    InspectionRooms ||--o{ InspectionPhotos : "fotos do ambiente (2 por linha)"

    Inspections {
        uuid Id PK
        uuid PropertyId FK
        uuid LeaseContractId FK "nullable"
        uuid InspectorUserId FK
        string Type "Entry | Exit | ComplementaryCheck"
        string Status "Draft | Completed | Cancelled"
        date InspectionDate
        string InspectionTime "HH:mm"
        string InspectorName
        string AccompaniedBy "nullable"
        string ContractReference "nullable"
        decimal ApproximateAreaSqm "nullable"
        boolean IsFurnished
        string KeysAndControlsCount "nullable"
        string AgreementsAndNotes "Secao 8"
        string PdfObjectKey "nullable - R2 key"
        boolean IsActive
        datetime CreatedAt
        datetime CompletedAt "nullable"
    }

    InspectionRooms {
        uuid Id PK
        uuid InspectionId FK
        string Name "ex: 5.1 Area externa, fachada e acesso"
        string RoomTemplateKey "nullable - ex: Bedroom, Bathroom, Kitchen"
        int SortOrder
        string InspectorQuickNotes "nullable - notas rapidas de teste fisico p/ IA"
    }

    InspectionChecklistItems {
        uuid Id PK
        uuid InspectionRoomId FK
        string Category "ex: Paredes e pintura"
        string Condition "Good | Regular | Poor | NotApplicable | NotTested"
        string Observations "nullable"
        boolean IsAiSuggested
        int SortOrder
    }

    InspectionPhotos {
        uuid Id PK
        uuid InspectionId FK
        uuid InspectionRoomId FK "nullable - null quando Secao 7 complementar"
        string ObjectKey "caminho no Cloudflare R2"
        string LocalDetail "legenda: Local/detalhe"
        string ContentType "image/jpeg ou image/webp"
        long FileSizeBytes
        boolean IsComplementary "false = Sec 5, true = Sec 7"
        int SortOrder
        datetime TakenAt
    }

    InspectionOccurrences {
        uuid Id PK
        uuid InspectionId FK
        string Location "Ambiente / localizacao"
        string Description "Descricao da ocorrencia"
        string ActionPlan "Providencia / responsavel / prazo"
        int SortOrder
    }
```

### 2.2. Enums de Domínio
| Enum | Valores | Rótulo no PDF / UI |
| :--- | :--- | :--- |
| `InspectionType` | `Entry`, `Exit`, `ComplementaryCheck` | `Entrada`, `Saída`, `Conferência complementar` |
| `InspectionStatus` | `Draft`, `Completed`, `Cancelled` | `Rascunho`, `Finalizada`, `Cancelada` |
| `InspectionItemCondition` | `Good`, `Regular`, `Poor`, `NotApplicable`, `NotTested` | `Bom`, `Regular`, `Ruim`, `Não se aplica`, `Não testado` |

### 2.3. Contratos REST (`/api/inspections`)
Todos os endpoints exigem JWT (`[Authorize]`):
- `GET /api/inspections` — Lista vistorias (filtros: `propertyId`, `status`, `type`, `search`)
- `POST /api/inspections` — Cria nova vistoria em `Draft` (já puxando dados do `Property` / `LeaseContract` / `Owner` / `Tenant`)
- `GET /api/inspections/{id}` — Retorna a vistoria completa (capa + dados do imóvel/partes + ambientes + checklist + fotos com URLs assinadas de leitura temporárias + ocorrências)
- `PUT /api/inspections/{id}` — Atualiza dados da capa (Seções 1–2) e observações/acordos (Seção 8)
- `PATCH /api/inspections/{id}/status` — Finaliza (`Completed`) ou cancela (`Cancelled`)
- `GET /api/inspections/room-templates` — Retorna lista de templates de cômodos + itens padrão de checklist
- `POST /api/inspections/{id}/rooms` — Adiciona ambiente (opcionalmente pré-populando itens do template escolhido)
- `PUT /api/inspections/{id}/rooms/{roomId}` — Renomeia/reordena ambiente e salva `InspectorQuickNotes` + itens do checklist em lote
- `DELETE /api/inspections/{id}/rooms/{roomId}` — Remove ambiente e apaga suas fotos no R2
- `POST /api/inspections/{id}/photos/upload-url` — Valida tipo/tamanho e gera **Presigned PUT URL** (5 min) para upload direto celular → R2
- `POST /api/inspections/{id}/photos/confirm` — Confirma persistência do objeto no R2 e grava `InspectionPhoto` no Turso
- `PATCH /api/inspections/{id}/photos/{photoId}` — Atualiza legenda (`LocalDetail`) ou ordem
- `DELETE /api/inspections/{id}/photos/{photoId}` — Exclui foto no R2 e no Turso
- `POST /api/inspections/{id}/rooms/{roomId}/analyze-ai` — Envia as fotos comprimidas do ambiente + critérios da Página 2 para Gemini Vision API e devolve sugestões de notas, observações e legendas (JSON estruturado)
- `PUT /api/inspections/{id}/occurrences` — Substitui/salva lista de ocorrências da Seção 6
- `POST /api/inspections/{id}/pdf/upload-url` e `POST /api/inspections/{id}/pdf/confirm` — Upload direto do PDF final gerado no front-end para arquivamento no R2 (`PdfObjectKey`) + `GET /api/inspections/{id}/pdf/download-url`

---

## 3. Tabela Resumo das Tasks (Visão Rápida de Controle)

| Status | ID | Título | Tier / Effort | Escopo |
| :---: | :--- | :--- | :---: | :--- |
| `[x]` | `TASK-01` | Sincronizar e isolar branch `develop` a partir da `main` | `flash` | Git / Ops |
| `[x]` | `TASK-02` | Criar Enums e Entidades de Domínio de Vistorias | `flash` | Back (Domain) |
| `[x]` | `TASK-03` | Configurar EF Core Fluent API, `DbContext` e Migration Turso/SQLite | `critico` | Back / DB |
| `[x]` | `TASK-04` | Implementar Storage S3/Cloudflare R2 com Presigned URLs (`AWSSDK.S3`) | `critico` | Back (Infra) |
| `[x]` | `TASK-05` | Criar DTOs, Mappers, Validators e Templates de Ambientes | `flash` | Back (App) |
| `[x]` | `TASK-06` | Criar `InspectionRepository` e `InspectionService` (regras + limpeza R2) | `critico` | Back (App/Infra) |
| `[x]` | `TASK-07` | Criar `InspectionsController`, DI e CORS em `Program.cs` | `flash` | Back (API) |
| `[x]` | `TASK-08` | Implementar Assistente de Visão IA (Gemini API + Structured Output) | `critico` | Back (IA/Sec) |
| `[x]` | `TASK-09` | Criar base do PWA `sensatez-vistoria-ui` (Angular 18 + Tailwind + Auth + Tokens) | `flash` | Front (PWA) |
| `[x]` | `TASK-10` | Telas de Login, Lista de Vistorias e Capa (Seções 1–2) *(com Gate Paper MCP)* | `flash` | Front (UI) |
| `[x]` | `TASK-11` | Tela de Ambiente: Câmera/Galeria, Compressão, Upload R2, Checklist e Botão IA *(com Gate Paper MCP)* | `critico` | Front (UI/Core) |
| `[x]` | `TASK-12` | Telas de Ocorrências (Seção 6), Fotos Extras (Seção 7) e Acordos (Seção 8) | `flash` | Front (UI) |
| `[x]` | `TASK-13` | Motor de Geração do PDF Oficial da Sensatez (9 Seções) com `pdfmake` | `critico` | Front (PDF) |
| `[x]` | `TASK-14` | Arquivamento do PDF no R2, PWA Manifest/Service Worker e Config de Deploy | `flash` | Full-Stack / Ops |
| `[x]` | `TASK-SEC` | Auditoria de Segurança Pré-Push (`agent_security` — OWASP/CWE + Carimbo) | `critico` | Segurança |

---

## 4. Lista de Tasks em Zero-Break Order

---

### [x] TASK-01: Sincronizar e isolar branch `develop` a partir da `main`

- ⚡ **Tier / Effort Sugerido:** `flash` — operação Git padronizada sem alteração de código-fonte.
- 🎯 **Por quê (Didático — Nível Júnior):** Hoje a `main` está à frente da `develop` (contém commits de produção `fix: seed` e `fix: CPF, CNPJ...`) e está conectada ao deploy automático. Se desenvolvermos sobre a `develop` desatualizada, teremos conflitos dolorosos no merge futuro; se commitarmos na `main`, quebraremos produção antes da hora.
- 📍 **Arquivos a criar/editar:** Nenhum arquivo de código (apenas branch Git e `.gitignore` caso deseje manter docs locais fora do commit).
- 💻 **Especificação Técnica & Código Base:**
  1. Verificar `git status` para garantir que nenhum arquivo rastreado está modificado.
  2. Trocar para `develop`: `git checkout develop`
  3. Atualizar `develop` com o estado atual de produção: `git merge --ff-only main` (ou `git merge main` caso haja histórico divergente).
  4. Conferir que `git branch --show-current` retorna exatamente `develop`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  git branch --show-current; git log --oneline -n 3; dotnet build Sensatez.slnx
  ```
  Saída esperada: branch `develop`, topo igual ao último commit da `main`, build `.NET` com 0 erros.
- 💾 **Git Commit:** *(Nenhum commit necessário nesta task; apenas sincronização local da branch `develop`.)*

---

### [x] TASK-02: Criar Enums e Entidades de Domínio de Vistorias

- ⚡ **Tier / Effort Sugerido:** `flash` — classes puras de domínio sem dependências externas nem lógica de banco.
- 🎯 **Por quê (Didático — Nível Júnior):** Na Clean Architecture do Sensatez, `Sensatez.Domain` é o núcleo sem dependências. Criar primeiro os Enums e Entidades garante que as camadas externas (`Application`, `Infra`, `Api`) compilem em cascata sem referências quebradas. Note que usamos `Guid` e `DateTime.UtcNow` seguindo o mesmo padrão de `Property.cs` e `LeaseContract.cs`.
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Domain/Enums/InspectionType.cs` (criar)
  - `src/Sensatez.Domain/Enums/InspectionStatus.cs` (criar)
  - `src/Sensatez.Domain/Enums/InspectionItemCondition.cs` (criar)
  - `src/Sensatez.Domain/Entities/Inspection.cs` (criar)
  - `src/Sensatez.Domain/Entities/InspectionRoom.cs` (criar)
  - `src/Sensatez.Domain/Entities/InspectionChecklistItem.cs` (criar)
  - `src/Sensatez.Domain/Entities/InspectionPhoto.cs` (criar)
  - `src/Sensatez.Domain/Entities/InspectionOccurrence.cs` (criar)
- 💻 **Especificação Técnica & Código Base:**
  1. Criar os 3 Enums em `Sensatez.Domain.Enums`:
     - `InspectionType { Entry = 1, Exit = 2, ComplementaryCheck = 3 }`
     - `InspectionStatus { Draft = 1, Completed = 2, Cancelled = 3 }`
     - `InspectionItemCondition { Good = 1, Regular = 2, Poor = 3, NotApplicable = 4, NotTested = 5 }`
  2. Criar as 5 Entidades em `Sensatez.Domain.Entities` conforme o diagrama ER da Seção 2.1, inicializando `Id = Guid.NewGuid()`, coleções com `= []` e `CreatedAt = DateTime.UtcNow`.
  3. **Não alterar** propriedades existentes em `Property`, `LeaseContract` ou `User` (as navegações podem ficar apenas no lado de `Inspection` para manter diff mínimo e zero impacto nos mappers atuais).
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build src/Sensatez.Domain/Sensatez.Domain.csproj
  ```
- 💾 **Git Commit:** `git commit -m "feat(domain): add inspection entities and evaluation enums"`

---

### [x] TASK-03: Configurar EF Core Fluent API, `DbContext` e Migration Turso/SQLite

- ⚡ **Tier / Effort Sugerido:** `critico` — migrations em SQLite/Turso precisam ser estritamente aditivas e compatíveis com `TursoSqliteDatabaseCreator` sem risco de corromper dados existentes em produção.
- 🎯 **Por quê (Didático — Nível Júnior):** O Sensatez usa SQLite/libSQL via Turso (`Turso.Data.Sqlite.Provider`). Alterar tabelas antigas no SQLite pode gerar rebuild de tabela; por isso esta migration deve conter **apenas** `CreateTable` e `CreateIndex` novos, com `DeleteBehavior.Restrict` para `Property`/`LeaseContract`/`User` (evitando exclusão em cascata acidental de cadastros principais) e `DeleteBehavior.Cascade` apenas nos filhos internos da vistoria (`Rooms`, `ChecklistItems`, `Photos`, `Occurrences`).
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Infra/Data/Configurations/InspectionConfiguration.cs` (criar)
  - `src/Sensatez.Infra/Data/Configurations/InspectionRoomConfiguration.cs` (criar)
  - `src/Sensatez.Infra/Data/Configurations/InspectionChecklistItemConfiguration.cs` (criar)
  - `src/Sensatez.Infra/Data/Configurations/InspectionPhotoConfiguration.cs` (criar)
  - `src/Sensatez.Infra/Data/Configurations/InspectionOccurrenceConfiguration.cs` (criar)
  - `src/Sensatez.Infra/Data/SensatezDbContext.cs` (editar — adicionar 5 `DbSet`)
  - `src/Sensatez.Infra/Migrations/<timestamp>_AddInspectionsModule.cs` (gerar via EF Core)
- 💻 **Especificação Técnica & Código Base:**
  1. Configurar todos os Enums com `.HasConversion<string>().HasMaxLength(30)` (mesmo padrão de `PropertyConfiguration.cs`).
  2. Definir `MaxLength` em todos os campos texto (`Observations` até 2000, `AgreementsAndNotes` até 4000, `ObjectKey` até 500, `LocalDetail` até 200).
  3. Criar índices em `Inspections(PropertyId)`, `InspectionRooms(InspectionId, SortOrder)`, `InspectionPhotos(InspectionId, InspectionRoomId, SortOrder)`.
  4. Gerar migration aditiva usando o banco local SQLite (`sensatez.db`):
     `dotnet ef migrations add AddInspectionsModule --project src/Sensatez.Infra --startup-project src/Sensatez.Api`
  5. Auditar manualmente o arquivo `.cs` da migration gerada para confirmar que **nenhuma tabela existente** foi alterada ou recriada.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
- 💾 **Git Commit:** `git commit -m "feat(infra): add EF Core configurations and Turso migration for inspections"`

---

### [x] TASK-04: Implementar Storage S3/Cloudflare R2 com Presigned URLs (`AWSSDK.S3`)

- ⚡ **Tier / Effort Sugerido:** `critico` — integração com storage privado S3/R2 envolve assinatura criptográfica, controle de MIME/tamanho, isolamento de chave (evitando Path Traversal) e peculiaridade do R2 (`ForcePathStyle` / `DisablePayloadSigning`).
- 🎯 **Por quê (Didático — Nível Júnior):** No Render Free (512 MB RAM), nunca devemos enviar arquivos pesados passando pela memória da API. Com **Presigned URLs**, o backend `.NET` valida o usuário JWT, gera um caminho seguro (`inspections/{inspectionId}/photos/{photoId}.jpg`) e devolve uma URL temporária de 5 minutos para o celular fazer `PUT` direto no Cloudflare R2. Além disso, o bucket fica **100% privado** — a leitura também usa Presigned GET URLs temporárias (15 min).
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Application/Storage/IStorageService.cs` (criar)
  - `src/Sensatez.Infra/Sensatez.Infra.csproj` (editar — adicionar `AWSSDK.S3`)
  - `src/Sensatez.Infra/Storage/R2StorageOptions.cs` (criar)
  - `src/Sensatez.Infra/Storage/R2StorageService.cs` (criar)
  - `src/Sensatez.Api/appsettings.json` (editar — adicionar seção `Storage` com valores vazios/placeholder)
- 💻 **Especificação Técnica & Código Base:**
  1. Interface `IStorageService`:
     ```csharp
     public interface IStorageService
     {
         string GenerateUploadUrl(string objectKey, string contentType, TimeSpan expiry);
         string GenerateReadUrl(string objectKey, TimeSpan expiry);
         Task<bool> ExistsAsync(string objectKey, CancellationToken ct = default);
         Task<byte[]> DownloadBytesAsync(string objectKey, CancellationToken ct = default);
         Task DeleteAsync(string objectKey, CancellationToken ct = default);
     }
     ```
  2. Em `R2StorageService`:
     - Configurar `AmazonS3Config { ServiceURL = options.Endpoint, ForcePathStyle = true, AuthenticationRegion = "auto" }`.
     - Garantir validação de `objectKey` (proibir `..`, barra inicial ou caracteres inválidos — prevenção de Path Traversal).
     - `DownloadBytesAsync` deve aplicar limite máximo defensivo (ex.: 5 MB por foto) para proteger a RAM do Render quando a IA precisar ler a foto.
     - Em `GetPreSignedUrlRequest` para `HttpVerb.PUT`, configurar `ContentType` e expiração curta (`5 min`).
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
- 💾 **Git Commit:** `git commit -m "feat(infra): implement Cloudflare R2 presigned storage service"`

---

### [x] TASK-05: Criar DTOs, Mappers, Validators e Templates de Ambientes

- ⚡ **Tier / Effort Sugerido:** `flash` — records imutáveis, mappers manuais (Extension Methods) e regras FluentValidation seguindo exatamente o padrão já existente no projeto.
- 🎯 **Por quê (Didático — Nível Júnior):** O Sensatez nunca expõe entidades do EF Core direto nos Controllers. Criar DTOs (`Requests` e `Responses`), `FluentValidation` (fail-fast) e os templates de cômodos (baseados nas páginas 3 a 19 do seu PDF: Área externa, Garagem, Sala, Cozinha, Banheiro, Dormitório/Suíte, Área Gourmet/Lavanderia, Escada/Hall) evita duplicação de regras entre front e back.
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Application/DTOs/Requests/InspectionRequests.cs` (criar — `CreateInspectionRequest`, `UpdateInspectionRequest`, `CreateInspectionRoomRequest`, `UpdateInspectionRoomRequest`, `RequestPhotoUploadUrlRequest`, `ConfirmPhotoUploadRequest`, `UpdatePhotoRequest`, `UpdateOccurrencesRequest`, `UpdateInspectionStatusRequest`)
  - `src/Sensatez.Application/DTOs/Responses/InspectionResponses.cs` (criar — `InspectionSummaryResponse`, `InspectionDetailResponse`, `InspectionRoomResponse`, `InspectionChecklistItemResponse`, `InspectionPhotoResponse`, `InspectionOccurrenceResponse`, `PresignedUrlResponse`, `RoomTemplateResponse`, `AiRoomAnalysisResponse`)
  - `src/Sensatez.Application/Mappers/InspectionMapper.cs` (criar)
  - `src/Sensatez.Application/Validators/InspectionValidators.cs` (criar)
  - `src/Sensatez.Application/Services/InspectionRoomTemplates.cs` (criar — templates prontos com categorias exatas do PDF oficial da Sensatez)
- 💻 **Especificação Técnica & Código Base:**
  1. Validar `ContentType` permitido para fotos apenas em `["image/jpeg", "image/webp", "image/png"]` e `FileSizeBytes` <= `3 * 1024 * 1024` (3 MB — pois o celular já comprime para ~250 KB).
  2. Validar `ContentType` para PDF final apenas como `"application/pdf"` e tamanho <= `25 * 1024 * 1024`.
  3. Em `InspectionDetailResponse`, incluir bloco `PropertySnapshot` (`Street`, `Number`, `Complement`, `Neighborhood`, `City`, `State`, `ZipCode`, `Type`, `OwnerName`, `OwnerDocument`, `TenantName`, `TenantDocument`, `LeaseStartDate`, `LeaseEndDate`) puxado automaticamente das entidades do Sensatez para preencher as Seções 1, 2 e 9 do PDF sem redigitação!
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build src/Sensatez.Application/Sensatez.Application.csproj
  ```
- 💾 **Git Commit:** `git commit -m "feat(application): add inspection DTOs, validators, mappers and room templates"`

---

### [x] TASK-06: Criar `InspectionRepository` e `InspectionService`

- ⚡ **Tier / Effort Sugerido:** `critico` — envolve consultas relacionais profundas (AsNoTracking vs Tracking), validação de chaves estrangeiras inativas, geração de chaves R2 únicas, limpeza de arquivos órfãos no R2 e regras de transição de status (`Draft → Completed`).
- 🎯 **Por quê (Didático — Nível Júnior):** Armadilhas clássicas no EF Core com SQLite: (1) esquecer `.AsSplitQuery()` ao carregar vários `Include` (`Rooms` + `ChecklistItems` + `Photos` + `Occurrences`) causa explosão cartesiana; (2) esquecer de apagar o arquivo no R2 ao remover uma foto ou ambiente gera "lixo fantasma" consumindo sua cota de 10 GB grátis.
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Application/Repository/IInspectionRepository.cs` (criar)
  - `src/Sensatez.Application/Services/IInspectionService.cs` (criar)
  - `src/Sensatez.Application/Services/InspectionService.cs` (criar)
  - `src/Sensatez.Infra/Repository/InspectionRepository.cs` (criar)
- 💻 **Especificação Técnica & Código Base:**
  1. No `CreateAsync`: validar que `Property` existe e está `IsActive = true`; se `LeaseContractId` for enviado, validar que pertence ao mesmo `PropertyId`; preencher `InspectorUserId` a partir das claims do usuário autenticado (nunca confiar em ID de usuário enviado no body).
  2. No `GetByIdAsync`: carregar com `.AsNoTracking().AsSplitQuery()`, gerar `ReadUrl` temporária (15 min) via `IStorageService.GenerateReadUrl(...)` para cada foto e para `PdfObjectKey` (se existir).
  3. No `ConfirmPhotoUploadAsync`: verificar `await storageService.ExistsAsync(objectKey)` antes de gravar no Turso (garante que o upload para o R2 realmente ocorreu e evita registros quebrados).
  4. No `DeletePhotoAsync` e `DeleteRoomAsync`: remover do banco e excluir os `ObjectKey`s correspondentes no R2.
  5. Bloquear edições estruturais em vistoria `Cancelled` (lançar `BusinessRuleException` → 409).
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
- 💾 **Git Commit:** `git commit -m "feat(inspections): implement inspection repository and service with R2 lifecycle"`

---

### [x] TASK-07: Criar `InspectionsController`, DI e CORS em `Program.cs`

- ⚡ **Tier / Effort Sugerido:** `flash` — controller REST fino delegando 100% ao serviço e registro no container de DI.
- 🎯 **Por quê (Didático — Nível Júnior):** Mantemos os Controllers magros seguindo `PropertiesController.cs`: o `ExceptionHandlingMiddleware` já converte `ValidationException` (400), `NotFoundException` (404) e `BusinessRuleException` (409) em `ProblemDetails` RFC 7807 automaticamente. Também extraímos o `UserId` diretamente do `ClaimsPrincipal` autenticado.
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Api/Controllers/InspectionsController.cs` (criar)
  - `src/Sensatez.Api/Program.cs` (editar — registrar `R2StorageOptions`, `IStorageService`, `IInspectionRepository`, `IInspectionService`)
- 💻 **Especificação Técnica & Código Base:**
  1. Mapear todos os endpoints REST da Seção 2.3 sob `[Route("api/inspections")]` e `[Authorize]`.
  2. Adicionar rate limiting específico (`"ai-vision"`) preparado em `Program.cs` (ex.: 10 req/min por usuário) para proteger a cota gratuita da Gemini API na próxima task.
  3. Manter `SensatezCorsPolicy` lendo `Cors:AllowedOrigins` (permitindo adicionar a URL do PWA via variável `Cors__AllowedOrigins__1` no Render sem tocar no código).
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Subir a API localmente em Development (`dotnet run --project src/Sensatez.Api`) e conferir os novos endpoints no Scalar (`/scalar/v1`) sem quebrar `/health` nem `/api/properties`.
- 💾 **Git Commit:** `git commit -m "feat(api): expose inspections REST controller and DI registrations"`

---

### [x] TASK-08: Implementar Assistente de Visão IA (Gemini API + Structured Output)

- ⚡ **Tier / Effort Sugerido:** `critico` — integração externa com IA, controle estrito de privacidade (zero PII enviado), proteção contra prompt injection, controle de timeout/quota (429) e configuração flexível de modelo (Free Tier → Gemini Flash pago).
- 🎯 **Por quê (Didático — Nível Júnior):** A chave da Google AI Studio **NUNCA** pode ficar no front-end (qualquer pessoa abriria o DevTools e roubaria sua cota). Fazendo a chamada no backend `.NET`, garantimos: (1) chave segura no servidor; (2) envio exclusivo das fotos do ambiente + lista de categorias + notas rápidas de teste físico (**zero nome, CPF ou endereço**); (3) resposta forçada em JSON estrito (`responseMimeType: "application/json"` + `responseSchema`) alinhada aos **5 critérios da Página 2** do laudo oficial.
- 📍 **Arquivos a criar/editar:**
  - `src/Sensatez.Application/AI/IInspectionAiService.cs` (criar)
  - `src/Sensatez.Infra/AI/GeminiOptions.cs` (criar — `ApiKey`, `Model` default `"gemini-2.5-flash"`, `TimeoutSeconds = 45`, `MaxPhotosPerRequest = 6`)
  - `src/Sensatez.Infra/AI/GeminiInspectionAiService.cs` (criar)
  - `src/Sensatez.Api/Controllers/InspectionsController.cs` (editar — adicionar `POST {id}/rooms/{roomId}/analyze-ai` com `[EnableRateLimiting("ai-vision")]`)
  - `src/Sensatez.Api/Program.cs` (editar — registrar `HttpClient<IInspectionAiService, GeminiInspectionAiService>`)
  - `src/Sensatez.Api/appsettings.json` (editar — seção `Ai` com placeholders vazios)
- 💻 **Especificação Técnica & Código Base:**
  1. System Prompt técnico calibrado com os 5 critérios exatos da Página 2 do PDF:
     - `Good` (Bom): em boas condições aparentes, sem avarias relevantes identificadas.
     - `Regular`: marcas de uso, desgaste ou pequenas avarias, descritas nas observações.
     - `Poor` (Ruim): dano, defeito ou irregularidade que deve ser detalhado.
     - `NotApplicable` (Não se aplica): item inexistente ou não aplicável ao ambiente.
     - `NotTested` (Não testado): não foi possível verificar funcionamento apenas pela foto e não há nota de teste do vistoriador.
  2. Regra de segurança no prompt: instruir o modelo a **nunca inventar funcionamento elétrico/hidráulico não visível** — se o vistoriador não informou teste em `InspectorQuickNotes`, marcar itens funcionais não verificáveis como `NotTested` ou descrever apenas o aspecto visual aparente ("em bom estado aparente", igual ao laudo oficial!).
  3. Limitar para no máximo 6 fotos por análise de ambiente (baixando em paralelo controlado do R2 via `IStorageService.DownloadBytesAsync`) para manter a RAM do Render Free abaixo de 50 MB por requisição.
  4. Se a API retornar `429 Too Many Requests` (limite do Free Tier) ou a `ApiKey` não estiver configurada, devolver erro amigável (`503` / `429` em `ProblemDetails`) sem travar o preenchimento manual.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx
  ```
  Testar `POST /api/inspections/{id}/rooms/{roomId}/analyze-ai` com 2 fotos reais de teste no Scalar usando chave do Google AI Studio em `appsettings.Local.json` e confirmar JSON estruturado em PT-BR técnico.
- 💾 **Git Commit:** `git commit -m "feat(ai): add Gemini Vision room inspection analyzer with structured output"`

---

### [x] TASK-09: Criar base do PWA `sensatez-vistoria-ui` (Angular 18 + Tailwind + Auth + Tokens)

- ⚡ **Tier / Effort Sugerido:** `flash` — scaffolding padronizado espelhando a arquitetura hexagonal + Signal Stores já usada em `sensatez-ui/`.
- 🎯 **Por quê (Didático — Nível Júnior):** Usar **Angular 18 + Tailwind CSS 3.4** (a mesma stack do `sensatez-ui/`) permite reutilizar os mesmos Design Tokens (`#d4a872`, `#0d0d10`), o mesmo padrão `jwtInterceptor` + `problemDetailsInterceptor`, e facilita sua manutenção futura. Manter em pasta separada `sensatez-vistoria-ui/` garante um bundle ultraleve para 4G de celular e deploy independente no Cloudflare Pages.
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/` (novo app Angular 18 standalone + `@angular/pwa` + Tailwind)
  - `sensatez-vistoria-ui/tailwind.config.js` (mesmos tokens de `sensatez-ui/tailwind.config.js`)
  - `sensatez-vistoria-ui/src/styles/_tokens.scss` (cópia fiel dos tokens da marca)
  - `sensatez-vistoria-ui/src/environments/environment.ts` e `environment.development.ts`
  - `sensatez-vistoria-ui/src/app/infrastructure/http/jwt.interceptor.ts` e `problem-details.interceptor.ts`
  - `sensatez-vistoria-ui/src/app/application/stores/auth.store.ts` e `inspection.store.ts`
  - `sensatez-vistoria-ui/src/app/infrastructure/adapters/http-inspection.adapter.ts`
  - `sensatez-vistoria-ui/public/_redirects` (`/* /index.html 200`)
- 💻 **Especificação Técnica & Código Base:**
  1. Instalar dependências oficiais verificadas (`pdfmake` + `@types/pdfmake` já validados na `TASK-13` ou nesta base, travando `package-lock.json` e rodando `npm audit`).
  2. Configurar porta local `4201` (`ng serve --port 4201`) para poder rodar junto com `sensatez-ui` (porta `4200`) sem conflito.
  3. Configurar `authGuard` redirecionando para `/login` quando sem JWT válido.
- ✅ **Checkpoint de Validação:**
  ```powershell
  Set-Location sensatez-vistoria-ui; npm run build; npm audit --omit=dev
  ```
- 💾 **Git Commit:** `git commit -m "feat(vistoria-ui): scaffold Angular 18 PWA with Sensatez tokens and auth"`

---

### [x] TASK-10: Telas de Login, Lista de Vistorias e Capa (Seções 1–2)

- ⚡ **Tier / Effort Sugerido:** `flash` — sincronização única do design aprovado no Paper.design para telas CRUD mobile-first.
- 🎨 **Design MCP (Paper) — GATE OBRIGATÓRIO ANTES DE CODAR:**
  Conectar o Paper.design MCP e delegar ao subagente `flash` a criação de **3 opções visuais distintas** (mobile `390×844`) usando os Design Tokens da Sensatez (`#d4a872`, `#0d0d10`, `Inter`/`Plus Jakarta Sans`) para: (1) Login Mobile, (2) Lista de Vistorias com badges de status, (3) Formulário da Capa (Seções 1 e 2) com busca de Imóvel/Contrato. **Aguardar aprovação do usuário no canvas antes de escrever HTML/CSS.**
- 🎯 **Por quê (Didático — Nível Júnior):** Como o vistoriador vai usar o app em pé, com uma mão só, no imóvel, o layout mobile precisa de botões grandes (mínimo `44px` de altura de toque), contraste alto sob luz solar e preenchimento automático ao selecionar o Imóvel (puxando Locador, Locatário, Endereço e Datas do contrato do Sensatez).
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/src/app/presentation/pages/login/login.page.ts`
  - `sensatez-vistoria-ui/src/app/presentation/pages/inspections-list/inspections-list.page.ts`
  - `sensatez-vistoria-ui/src/app/presentation/pages/inspection-cover/inspection-cover.page.ts`
  - `sensatez-vistoria-ui/src/app/app.routes.ts`
- 💻 **Especificação Técnica & Código Base:**
  1. Tela de Login conectada ao `POST /api/auth/login` já existente.
  2. Lista de Vistorias com filtro por status (`Rascunho`, `Finalizada`), busca por endereço/código e FAB "+ Nova Vistoria".
  3. Tela de Capa permitindo selecionar `Property` (via `GET /api/properties`) e opcionalmente `LeaseContract` ativo, exibindo preview somente leitura do Locador/Locatário/Endereço e campos editáveis: Tipo (`Entrada`/`Saída`/`Conferência complementar`), Data, Horário, Vistoriador, Acompanhante, Área m², Mobiliado (Sim/Não) e Nº de chaves/controles.
- ✅ **Checkpoint de Validação:**
  ```powershell
  Set-Location sensatez-vistoria-ui; npm run build
  ```
- 💾 **Git Commit:** `git commit -m "feat(vistoria-ui): implement login, inspection list and cover form pages"`

---

### [x] TASK-11: Tela de Ambiente — Câmera/Galeria, Compressão, Upload Direto R2, Checklist e Botão IA

- ⚡ **Tier / Effort Sugerido:** `critico` — núcleo de UX e performance mobile: manipulação de `<canvas>` para compressão sem travar a memória do celular, correção de orientação EXIF, upload direto `PUT` com progresso para Cloudflare R2, edição de legendas e fluxo de revisão da IA.
- 🎨 **Design MCP (Paper) — GATE OBRIGATÓRIO ANTES DE CODAR:**
  Gerar **3 opções visuais** (mobile `390×844`) no Paper.design MCP para a tela principal do Ambiente (seletor de cômodo, dois botões claros **"📷 Tirar Foto"** e **"🖼️ Enviar da Galeria"**, grade de miniaturas com legenda editável `Local/detalhe`, botão **"✨ Analisar com IA"** com estado de carregamento, e cards do checklist com os 5 botões de nota). **Aguardar aprovação antes de codar.**
- 🎯 **Por quê (Didático — Nível Júnior):** Esta é a tela onde o vistoriador passa 90% do tempo. Comprimir a imagem no navegador (`createImageBitmap` + `<canvas>` para largura máxima `1600px`, JPEG qualidade `0.78`) reduz fotos de 6 MB para ~250 KB **antes** de saírem do 4G, economiza 95% do seu Cloudflare R2 e evita estouro de memória ao montar o PDF.
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/src/app/infrastructure/media/image-compressor.service.ts` (criar — compressão client-side em Canvas para JPEG ~250 KB)
  - `sensatez-vistoria-ui/src/app/presentation/pages/inspection-workspace/inspection-workspace.page.ts` (criar — navegação por ambientes + botão "+ Adicionar Ambiente" a partir dos templates)
  - `sensatez-vistoria-ui/src/app/presentation/components/room-editor/room-editor.component.ts` (criar — câmera + galeria múltipla + legendas + checklist + botão IA)
- 💻 **Especificação Técnica & Código Base:**
  1. **Duas opções explícitas de captura dentro do ambiente:**
     - Botão **"Tirar foto"**: `<input type="file" accept="image/*" capture="environment">`
     - Botão **"Subir da galeria"**: `<input type="file" accept="image/*" multiple>` (permite selecionar 3–4 fotos já tiradas de uma vez!)
  2. Pipeline por foto selecionada:
     - Comprime no `ImageCompressorService` (max `1600px`, JPEG `0.78`).
     - Pede `POST /api/inspections/{id}/photos/upload-url`.
     - Faz `fetch(presignedUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: compressedBlob })` direto pro R2 (**sem enviar header Authorization do Sensatez para o R2!**).
     - Confirma com `POST /api/inspections/{id}/photos/confirm` já com legenda padrão editável (ex.: `"Quarto 1 — Foto 1"`).
  3. Campo opcional *"Notas rápidas do vistoriador (testes feitos no local)"* + Botão **"✨ Analisar Ambiente com IA"**:
     - Chama `POST /api/inspections/{id}/rooms/{roomId}/analyze-ai`.
     - Exibe badge visual *"Sugestão IA — revise antes de salvar"* nos itens preenchidos, permitindo editar livremente qualquer nota (`Bom | Regular | Ruim | Não se aplica | Não testado`), observação e legenda `Local/detalhe`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  Set-Location sensatez-vistoria-ui; npm run build
  ```
  Testar no navegador em modo mobile (DevTools) o upload de 3 fotos em um cômodo, confirmar que o payload enviado ao R2 tem ~150–350 KB e testar o botão "Analisar com IA".
- 💾 **Git Commit:** `git commit -m "feat(vistoria-ui): implement room editor with camera/gallery compression, R2 upload and AI assist"`

---

### [x] TASK-12: Telas de Ocorrências (Seção 6), Fotos Complementares (Seção 7) e Acordos (Seção 8)

- ⚡ **Tier / Effort Sugerido:** `flash` — formulários CRUD diretos reutilizando o `ImageCompressorService` e o fluxo de upload R2 da `TASK-11`.
- 🎯 **Por quê (Didático — Nível Júnior):** Fecha o preenchimento de todas as seções finais do laudo oficial da Sensatez (páginas 20 a 22 do modelo), com o atalho produtivo de importar automaticamente para a Seção 6 todos os itens marcados como `Ruim` no checklist.
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/src/app/presentation/components/occurrences-editor/occurrences-editor.component.ts` (criar)
  - `sensatez-vistoria-ui/src/app/presentation/components/complementary-photos/complementary-photos.component.ts` (criar)
  - `sensatez-vistoria-ui/src/app/presentation/components/agreements-review/agreements-review.component.ts` (criar — Seção 8 + resumo pré-geração do PDF + botão "Finalizar e Gerar PDF")
- 💻 **Especificação Técnica & Código Base:**
  1. Na Seção 6: botão **"Importar itens 'Ruim' automaticamente"** que varre os `InspectionChecklistItems` com `Condition === 'Poor'` e cria linhas pré-preenchidas com `Ambiente` + `Observação`, deixando livre para o vistoriador preencher `Providência / responsável / prazo`.
  2. Na Seção 7: reutilizar o componente de câmera/galeria salvando com `isComplementary: true` e `inspectionRoomId: null`.
  3. Na Seção 8: campo de texto livre para acordos entre as partes + confirmação dos nomes que sairão nos quadros de assinatura da Seção 9.
- ✅ **Checkpoint de Validação:**
  ```powershell
  Set-Location sensatez-vistoria-ui; npm run build
  ```
- 💾 **Git Commit:** `git commit -m "feat(vistoria-ui): add occurrences, complementary photos and agreements steps"`

---

### [x] TASK-13: Motor de Geração do PDF Oficial da Sensatez (9 Seções) com `pdfmake`

- ⚡ **Tier / Effort Sugerido:** `critico` — fidelidade visual milimétrica ao modelo real de 22 páginas, carregamento seguro de imagens assinadas do R2 em DataURL com controle de memória no celular, cabeçalho/rodapé institucional em todas as páginas e prevenção de quebra órfã entre foto e legenda.
- 🎯 **Por quê (Didático — Nível Júnior):** O valor percebido pelo cliente final (imobiliária, proprietário e inquilino) está 100% na qualidade jurídica e estética desse PDF. Usar `pdfmake` oficial com `unbreakable: true` em cada par de fotos garante que **nunca** aconteça o bug do Word onde a foto fica no fim de uma página e a legenda cai na página seguinte.
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/package.json` (garantir `pdfmake` oficial `github.com/bpampuch/pdfmake` + `@types/pdfmake`)
  - `sensatez-vistoria-ui/src/app/infrastructure/pdf/sensatez-pdf-constants.ts` (criar — textos jurídicos fixos das Seções 3, 4 e 9 + dados da Sensatez Imóveis CRECI/CNPJ/endereço)
  - `sensatez-vistoria-ui/src/app/infrastructure/pdf/sensatez-pdf-generator.service.ts` (criar — construtor completo do `TDocumentDefinitions`)
- 💻 **Especificação Técnica & Código Base:**
  1. **Cabeçalho fixo em todas as páginas (`header`):** `SENSATEZ IMÓVEIS` (`#9A8040`, negrito, centralizado) + `CRECI J-9177 / F-40590 | CNPJ 51.640.469/0001-26` (cinza).
  2. **Rodapé fixo em todas as páginas (`footer`):** `Rua Rio de Janeiro, 59 (esquina com Rua Ceará), Iguaçu – Araucária/PR | (41) 99600-9629 / (41) 3552-0266` + numeração discreta `Página X de Y`.
  3. **Seções 1 e 2:** Tabelas 2 colunas com primeira coluna em `#F2EFE9`, checkboxes reais `☑`/`☐` preenchidos conforme tipo de vistoria e mobiliado, e todos os dados do imóvel/locador/locatário preenchidos.
  4. **Seções 3 e 4:** Texto jurídico exato + tabela oficial dos 5 critérios (`BOM`, `REGULAR`, `RUIM`, `NÃO SE APLICA`, `NÃO TESTADO`).
  5. **Seção 5 (Loop por Ambiente):**
     - Título dourado (`5.1 <Nome do Ambiente>`, `5.2 ...`).
     - Lista dos itens do checklist (`Categoria: Nota` + `Observações: texto`).
     - Grade de fotos **2 por linha** em tabela com borda: linha superior com imagem proporcional (`fit: [240, 180]`), linha inferior em `#F2EFE9` com `Foto 01 – Local/detalhe: <legenda>` — envolto em bloco `unbreakable: true`!
  6. **Seções 6, 7, 8 e 9:** Tabela de ocorrências (cabeçalho `#9A8040` texto branco), grade de fotos complementares (somente se houver, ou espaços padrão opcionais), observações/acordos e grade 2×3 de assinaturas (`LOCADOR(A)`, `LOCATÁRIO(A)`, `SENSATEZ IMÓVEIS`, `RESPONSÁVEL PELA VISTORIA`, `TESTEMUNHA 1`, `TESTEMUNHA 2`).
  7. Baixar imagens do R2 em lotes pequenos (ex.: 4 por vez via `fetch(readUrl)`) convertendo para DataURL, com sanitização de texto (nunca interpretar objeto de definição vindo do usuário).
- ✅ **Checkpoint de Validação:**
  ```powershell
  Set-Location sensatez-vistoria-ui; npm run build
  ```
  Gerar um PDF de teste com 3 ambientes e 6 fotos, abrir o arquivo e conferir visualmente lado a lado com o PDF oficial enviado.
- 💾 **Git Commit:** `git commit -m "feat(pdf): implement official 9-section Sensatez inspection PDF generator with pdfmake"`

---

### [x] TASK-14: Arquivamento do PDF no R2, PWA Manifest e Guia de Deploy Cloudflare Pages

- ⚡ **Tier / Effort Sugerido:** `flash` — wiring final do upload do PDF gerado para o R2, configuração de ícones/manifest PWA instalável e documentação de variáveis de ambiente.
- 🎯 **Por quê (Didático — Nível Júnior):** Ao salvar o PDF gerado (blob do `pdfmake`) no R2 via Presigned PUT URL, o histórico fica persistido na nuvem: tanto o vistoriador quanto o escritório (no painel web futuramente) podem baixar exatamente o mesmo PDF oficial assinado sem precisar regerar no navegador.
- 📍 **Arquivos a criar/editar:**
  - `sensatez-vistoria-ui/public/manifest.webmanifest` (configurar nome `"Sensatez Vistorias"`, `display: "standalone"`, `theme_color: "#0d0d10"`, `background_color: "#0d0d10"`, ícones)
  - `sensatez-vistoria-ui/src/app/application/stores/inspection.store.ts` (adicionar ação `finalizeAndArchivePdf`: gera blob no `pdfmake`, baixa no celular do usuário E sobe para o R2 via `pdf/upload-url` + `pdf/confirm`)
  - `PLANO_DEPLOY_PRODUCAO.md` (atualizar adicionando a seção do Cloudflare R2, Gemini API Key e deploy do segundo Cloudflare Pages `sensatez-vistoria-ui`)
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx; Set-Location sensatez-vistoria-ui; npm run build
  ```
- 💾 **Git Commit:** `git commit -m "feat(ops): archive generated PDF to R2 and configure PWA manifest for Cloudflare Pages"`

---

### [x] TASK-SEC: Auditoria de Segurança Pré-Push (`agent_security`)

- ⚡ **Tier / Effort Sugerido:** `critico` *(rodar em subagente isolado com `Model: "inherit"` — melhor modelo ativo, ex.: Gemini 4 Neon High)* — gate obrigatório antes de qualquer `git push`.
- 🎯 **Por quê (Didático — Nível Júnior):** Esta feature manipula uploads de arquivos, storage na nuvem (R2), chamadas a API externa de IA (Gemini) e geração de PDF com conteúdo de usuário — quatro superfícies clássicas de vulnerabilidades (IDOR, Path Traversal, SSRF, vazamento de chaves, MIME spoofing, XSS/Injection no `pdfmake`, abuso de cota/DoS).
- 📍 **Arquivos a criar/editar:**
  - Revisão completa de `git diff main..HEAD` e todos os arquivos novos em `src/` e `sensatez-vistoria-ui/`.
  - `.git/vibe-security-approved.json` (gravado **somente** após 0 Críticas e 0 Altas, com o hash exato de `git rev-parse HEAD`).
- 💻 **Especificação Técnica & Código Base:**
  1. Invocar subagente isolado lendo `C:\Users\isaac\.gemini\config\skills\agent_security\SKILL.md`.
  2. Verificar especificamente:
     - **A01 Broken Access Control (IDOR):** validar se `inspectionId` / `roomId` / `photoId` pertencem à mesma vistoria antes de gerar Presigned URL, editar ou deletar.
     - **Segurança de Upload & R2:** bucket privado (sem acesso público), validação estrita de `ContentType` e tamanho, bloqueio de Path Traversal no `ObjectKey`, expiração curta das Presigned URLs.
     - **Segurança de IA (Gemini):** chave nunca exposta no front-end, zero PII enviado no prompt, rate limiting ativo, timeout configurado, proteção contra prompt injection via `responseSchema`.
     - **Supply Chain & PDF:** confirmar `pdfmake` oficial no `package-lock.json`, `npm audit`, e ausência de injeção de objetos no `docDefinition`.
     - **Branch Protection:** confirmar que o push será feito para `origin/develop` (e nunca direto na `main` sem validação em staging/homologação).
  3. Corrigir todas as vulnerabilidades **Críticas** e **Altas** encontradas, revalidar os builds e gravar `.git/vibe-security-approved.json`.
- ✅ **Checkpoint de Validação:**
  ```powershell
  dotnet build Sensatez.slnx; Set-Location sensatez-vistoria-ui; npm run build; npm audit --omit=dev
  ```
- 💾 **Git Commit:** `git commit -m "chore(security): harden inspections module after AppSec audit"` *(se houver correções)*

---

## 5. Checklist de Credenciais Externas (Quando você for ativar)

| Serviço | Onde criar | Variáveis de Ambiente (Render / `appsettings.Local.json`) | Custo Inicial |
| :--- | :--- | :--- | :---: |
| **Cloudflare R2** | `dash.cloudflare.com` → R2 Object Storage → Bucket `sensatez-vistorias` (privado + CORS) → API Token (`Object Read & Write`) | `Storage__Endpoint`, `Storage__BucketName`, `Storage__AccessKeyId`, `Storage__SecretAccessKey` | **R\$ 0,00** (até 10 GB) |
| **Google Gemini API** | `aistudio.google.com` → *Get API key* → *Create API key* | `Ai__GeminiApiKey`, `Ai__Model` (`gemini-2.5-flash` ou `gemini-2.5-flash-lite`) | **R\$ 0,00** (Free Tier) |
| **Cloudflare Pages** | `dash.cloudflare.com` → Workers & Pages → Create Pages → Root: `sensatez-vistoria-ui` → Build: `npm run build` → Output: `dist/sensatez-vistoria-ui/browser` | `NODE_VERSION=20` + adicionar URL gerada em `Cors__AllowedOrigins__1` no Render | **R\$ 0,00** |

---

## 6. Prompt Pronto para Execução Controlada com `vibe-loop`

Quando quiser começar a executar em lotes pequenos (recomendado 2 a 3 tasks por vez para revisar com calma):

> *"Rode o `vibe-loop`: execute apenas da `TASK-01` até a `TASK-03` de `@CHANGES/FEAT-001-vistorias-pwa-pdf-ia.md` na branch `develop`, respeitando o Tier/Effort de cada task, rode os checkpoints de validação e aguarde minha revisão antes de continuar."*
