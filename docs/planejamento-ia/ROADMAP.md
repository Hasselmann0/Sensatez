# 🗺️ Roadmap Técnico Detalhado de Implementação — Sensatez (MVP)

> **Público-alvo:** Desenvolvedor Júnior programando em par com IA (Antigravity / Copilot / Cursor).  
> **Documento Base:** [REQUISITOS_MVP.md](REQUISITOS_MVP.md) e [README.md](README.md).  
> **Regra de Ouro deste Roadmap:** As tarefas (`TASK-01` a `TASK-24`) foram ordenadas respeitando a árvore de dependências do compilador C#. **Ao final de cada tarefa individual, o projeto deve compilar com zero erros (`dotnet build`) e gerar um commit atômico.**

---

## 🧭 Como usar este Roadmap (Guia para o Dev Júnior)

Para cada **TASK** abaixo, siga sempre o mesmo ritual de 4 passos:
1. **Leia o objetivo (`🎯 Por quê`)** para entender o papel daquela peça na Clean Architecture.
2. **Copie a especificação da tarefa (ou peça para a IA executar a `TASK-XX`)** verificando os caminhos exatos em `📍 Arquivos`.
3. **Rode o comando de validação (`✅ Checkpoint`)** no terminal para garantir que não quebrou nada.
4. **Faça o commit sugerido (`💾 Git Commit`)** antes de passar para a próxima tarefa.

---

## 📊 Visão Geral das Sprints e Tarefas

| Sprint | Foco | Tarefas | Status |
| :--- | :--- | :---: | :---: |
| **Sprint 0** | Bootstrap da Solução `.slnx`, Docker, DbContext vazio e Middleware RFC 7807 | Setup Inicial | ✅ Concluído |
| **Sprint 1** | **Domínio & Banco de Dados** (Enums, Entidades, Fluent API e Migration) | `TASK-01` a `TASK-05` | ✅ Concluído |
| **Sprint 2** | **Validador CPF/CNPJ & Módulo de Proprietários** (`Owners`) | `TASK-06` a `TASK-09` | ✅ Concluído |
| **Sprint 3** | **Módulo de Inquilinos** (`Tenants`) | `TASK-10` a `TASK-11` | ✅ Concluído |
| **Sprint 4** | **Módulo de Imóveis** (`Properties`) | `TASK-12` a `TASK-14` | ✅ Concluído |
| **Sprint 5** | **Motor Financeiro & Contratos de Locação** (`LeaseContracts`) | `TASK-15` a `TASK-18` | ✅ Concluído |
| **Sprint 6** | **Calendário Financeiro, Pagamentos & Inadimplência** (`RentCharges`) | `TASK-19` a `TASK-21` | ✅ Concluído |
| **Sprint 7** | **Dashboard Financeiro & Central de Alertas** (`Dashboard`) | `TASK-22` | ✅ Concluído |
| **Sprint 8** | **Autenticação JWT & Blindagem para Produção** (`Auth` & CORS) | `TASK-23` a `TASK-24` | ✅ Concluído |

---

# 🧱 SPRINT 1 — Domínio & Banco de Dados (`Domain` + `Infra`)

> **Objetivo da Sprint:** Modelar todas as entidades e enumerações puras do sistema e criar a estrutura física de tabelas no PostgreSQL via Entity Framework Core Migrations.

---

### 🔹 TASK-01: Criar as Enumerações de Domínio (`Enums`)

- 🎯 **Por quê:** Começamos pelos `Enums` porque as entidades de domínio dependem deles. Eles não possuem dependências e definem os estados válidos do negócio.
- 📍 **Arquivos a criar em `src/Sensatez.Domain/Enums/`:**
  1. `PropertyType.cs`
  2. `PropertyStatus.cs`
  3. `ContractStatus.cs`
  4. `ReadjustmentIndex.cs`
  5. `ChargeStatus.cs`
  6. `CalendarVisualStatus.cs`
- 💻 **Especificação do Código:**
  ```csharp
  // 1. PropertyType.cs
  namespace Sensatez.Domain.Enums;
  public enum PropertyType
  {
      House = 1,
      Apartment = 2,
      CommercialRoom = 3,
      Warehouse = 4,
      Land = 5,
      Other = 6
  }

  // 2. PropertyStatus.cs
  namespace Sensatez.Domain.Enums;
  public enum PropertyStatus
  {
      Available = 1,
      Rented = 2,
      Maintenance = 3
  }

  // 3. ContractStatus.cs
  namespace Sensatez.Domain.Enums;
  public enum ContractStatus
  {
      Active = 1,
      Expired = 2,
      Terminated = 3
  }

  // 4. ReadjustmentIndex.cs
  namespace Sensatez.Domain.Enums;
  public enum ReadjustmentIndex
  {
      IGPM = 1,
      IPCA = 2,
      INPC = 3,
      Fixed = 4
  }

  // 5. ChargeStatus.cs
  namespace Sensatez.Domain.Enums;
  public enum ChargeStatus
  {
      Pending = 1,
      Paid = 2,
      Cancelled = 3
  }

  // 6. CalendarVisualStatus.cs
  namespace Sensatez.Domain.Enums;
  public enum CalendarVisualStatus
  {
      Paid = 1,       // Verde: aluguel pago
      DueSoon = 2,    // Amarelo: vence hoje ou nos próximos 5 dias
      Overdue = 3,    // Vermelho: vencido e não pago
      Upcoming = 4    // Cinza: vence em mais de 5 dias
  }
  ```
- ✅ **Checkpoint:** Rodar `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(domain): add domain enums for properties, contracts and charges"`

---

### 🔹 TASK-02: Criar as Entidades Cadastrais (`Owner`, `Tenant`, `Property`)

- 🎯 **Por quê:** São as entidades base necessárias antes de existir qualquer contrato. Lembre-se: zero atributos de banco (`[Table]`, `[Key]`) no `Domain`! Toda entidade nasce com `Id = Guid.NewGuid()`, `IsActive = true` e `CreatedAt = DateTime.UtcNow`.
- 📍 **Arquivos a criar em `src/Sensatez.Domain/Entities/`:**
  1. `Owner.cs` (Proprietário)
  2. `Tenant.cs` (Inquilino)
  3. `Property.cs` (Imóvel)
- 💻 **Especificação do Código:**
  ```csharp
  // 1. Owner.cs
  namespace Sensatez.Domain.Entities;

  public class Owner
  {
      public Guid Id { get; set; } = Guid.NewGuid();
      public required string FullName { get; set; }
      public required string Document { get; set; } // CPF (11) ou CNPJ (14) apenas dígitos
      public required string Email { get; set; }
      public required string Phone { get; set; }
      public string? PixKey { get; set; }
      public string? BankName { get; set; }
      public string? BankAgency { get; set; }
      public string? BankAccount { get; set; }
      public string? Notes { get; set; }
      public bool IsActive { get; set; } = true;
      public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

      public ICollection<Property> Properties { get; set; } = [];
  }
  ```
  ```csharp
  // 2. Tenant.cs
  namespace Sensatez.Domain.Entities;

  public class Tenant
  {
      public Guid Id { get; set; } = Guid.NewGuid();
      public required string FullName { get; set; }
      public required string Document { get; set; } // CPF (11) ou CNPJ (14) apenas dígitos
      public required string Email { get; set; }
      public required string Phone { get; set; }
      public string? AdditionalInfo { get; set; }
      public bool IsActive { get; set; } = true;
      public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

      public ICollection<LeaseContract> Contracts { get; set; } = [];
  }
  ```
  ```csharp
  // 3. Property.cs
  using Sensatez.Domain.Enums;

  namespace Sensatez.Domain.Entities;

  public class Property
  {
      public Guid Id { get; set; } = Guid.NewGuid();
      public Guid OwnerId { get; set; }
      public string? Code { get; set; }
      public required string Street { get; set; }
      public required string Number { get; set; }
      public string? Complement { get; set; }
      public required string Neighborhood { get; set; }
      public required string City { get; set; }
      public required string State { get; set; } // UF (2 caracteres, ex: SP, RJ)
      public required string ZipCode { get; set; } // CEP (8 dígitos)
      public PropertyType Type { get; set; }
      public PropertyStatus Status { get; set; } = PropertyStatus.Available;
      public decimal SuggestedRentAmount { get; set; }
      public decimal DefaultCommissionPercentage { get; set; } = 10.00m;
      public string? Notes { get; set; }
      public bool IsActive { get; set; } = true;
      public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

      public Owner Owner { get; set; } = null!;
      public ICollection<LeaseContract> Contracts { get; set; } = [];
  }
  ```
  *(Nota: `Tenant` e `Property` referenciam `LeaseContract`, que criaremos na `TASK-03` antes de compilar ou você pode criar `TASK-02` e `TASK-03` juntas).*

---

### 🔹 TASK-03: Criar as Entidades de Locação e Cobrança (`LeaseContract`, `RentCharge`)

- 🎯 **Por quê:** Representam o vínculo contratual entre Imóvel e Inquilino (`LeaseContract`) e cada boleto/mensalidade gerada no calendário (`RentCharge`).
- 📍 **Arquivos a criar em `src/Sensatez.Domain/Entities/`:**
  1. `LeaseContract.cs`
  2. `RentCharge.cs`
- 💻 **Especificação do Código:**
  ```csharp
  // 1. LeaseContract.cs
  using Sensatez.Domain.Enums;

  namespace Sensatez.Domain.Entities;

  public class LeaseContract
  {
      public Guid Id { get; set; } = Guid.NewGuid();
      public Guid PropertyId { get; set; }
      public Guid TenantId { get; set; }
      public DateOnly StartDate { get; set; }
      public DateOnly EndDate { get; set; }
      public int DueDay { get; set; } // 1 a 31
      public decimal RentAmount { get; set; }
      public decimal CommissionPercentage { get; set; }
      public decimal SecurityDepositAmount { get; set; }
      public decimal PenaltyPercentage { get; set; } = 2.00m; // Multa padrão 2%
      public decimal MonthlyInterestPercentage { get; set; } = 1.00m; // Juros padrão 1% a.m.
      public ReadjustmentIndex ReadjustmentIndex { get; set; } = ReadjustmentIndex.IGPM;
      public ContractStatus Status { get; set; } = ContractStatus.Active;
      public DateTime? TerminatedAt { get; set; }
      public string? Notes { get; set; }
      public bool IsActive { get; set; } = true;
      public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

      public Property Property { get; set; } = null!;
      public Tenant Tenant { get; set; } = null!;
      public ICollection<RentCharge> Charges { get; set; } = [];
  }
  ```
  ```csharp
  // 2. RentCharge.cs
  using Sensatez.Domain.Enums;

  namespace Sensatez.Domain.Entities;

  public class RentCharge
  {
      public Guid Id { get; set; } = Guid.NewGuid();
      public Guid LeaseContractId { get; set; }
      public int ReferenceYear { get; set; }
      public int ReferenceMonth { get; set; }
      public DateOnly DueDate { get; set; }
      public decimal OriginalAmount { get; set; }
      public decimal PenaltyAmount { get; set; }
      public decimal InterestAmount { get; set; }
      public decimal DiscountAmount { get; set; }
      public decimal TotalAmount { get; set; }
      public decimal CommissionPercentage { get; set; }
      public decimal CommissionAmount { get; set; }
      public decimal NetOwnerAmount { get; set; }
      public ChargeStatus Status { get; set; } = ChargeStatus.Pending;
      public DateTime? PaidAt { get; set; }
      public decimal? PaidAmount { get; set; }
      public string? PaymentMethod { get; set; }
      public bool IsTransferredToOwner { get; set; }
      public DateTime? TransferredToOwnerAt { get; set; }
      public string? Notes { get; set; }
      public string? ExternalChargeId { get; set; }
      public string? Barcode { get; set; }
      public string? PixCopyPaste { get; set; }
      public bool IsActive { get; set; } = true;
      public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

      public LeaseContract LeaseContract { get; set; } = null!;
  }
  ```
- ✅ **Checkpoint:** Rodar `dotnet build Sensatez.slnx`. Deve compilar sem nenhum erro!
- 💾 **Git Commit:** `git commit -m "feat(domain): add Owner, Tenant, Property, LeaseContract and RentCharge entities"`

---

### 🔹 TASK-04: Configurar `SensatezDbContext` e Mapeamentos Fluent API (`Configurations`)

- 🎯 **Por quê:** Na Clean Architecture, o banco de dados conhece o domínio, nunca o contrário. As classes `IEntityTypeConfiguration<T>` definem tamanhos de string (`HasMaxLength`), precisão de dinheiro (`HasPrecision(18, 2)`), conversão de `Enum` para `string` (`HasConversion<string>()`, facilitando leitura no banco) e bloqueio de exclusão em cascata (`DeleteBehavior.Restrict`).
- 📍 **Arquivos a editar/criar em `src/Sensatez.Infra/Data/`:**
  1. Editar `SensatezDbContext.cs` (adicionar os 5 `DbSet<T>`)
  2. Criar `Configurations/OwnerConfiguration.cs`
  3. Criar `Configurations/TenantConfiguration.cs`
  4. Criar `Configurations/PropertyConfiguration.cs`
  5. Criar `Configurations/LeaseContractConfiguration.cs`
  6. Criar `Configurations/RentChargeConfiguration.cs`
- 📋 **Regras obrigatórias nos Configurations:**
  - **`OwnerConfiguration`:** Tabela `Owners`, PK `Id`, `FullName` (max 150, required), `Document` (max 14, required, **Índice Único `HasIndex(x => x.Document).IsUnique()`**), `Email` (max 150, required), `Phone` (max 20, required), `PixKey` (max 150), `BankName` (max 100), `BankAgency` (max 20), `BankAccount` (max 30), `Notes` (max 1000).
  - **`TenantConfiguration`:** Tabela `Tenants`, PK `Id`, `FullName` (max 150, required), `Document` (max 14, required, **Índice Único `HasIndex(x => x.Document).IsUnique()`**), `Email` (max 150, required), `Phone` (max 20, required), `AdditionalInfo` (max 1000).
  - **`PropertyConfiguration`:** Tabela `Properties`, PK `Id`, `Code` (max 30), `Street` (max 200, required), `Number` (max 20, required), `Complement` (max 100), `Neighborhood` (max 100, required), `City` (max 100, required), `State` (max 2, required), `ZipCode` (max 8, required), `Type` (`HasConversion<string>()`, max 30), `Status` (`HasConversion<string>()`, max 30), `SuggestedRentAmount` (`HasPrecision(18, 2)`), `DefaultCommissionPercentage` (`HasPrecision(5, 2)`), `Notes` (max 1000). Relacionamento com `Owner` usando `OnDelete(DeleteBehavior.Restrict)`.
  - **`LeaseContractConfiguration`:** Tabela `LeaseContracts`, PK `Id`, `RentAmount` (`HasPrecision(18, 2)`), `CommissionPercentage` (`HasPrecision(5, 2)`), `SecurityDepositAmount` (`HasPrecision(18, 2)`), `PenaltyPercentage` (`HasPrecision(5, 2)`), `MonthlyInterestPercentage` (`HasPrecision(5, 2)`), `ReadjustmentIndex` (`HasConversion<string>()`, max 20), `Status` (`HasConversion<string>()`, max 20), `Notes` (max 1000). Relacionamentos com `Property` e `Tenant` usando `OnDelete(DeleteBehavior.Restrict)`.
  - **`RentChargeConfiguration`:** Tabela `RentCharges`, PK `Id`, todos os campos `decimal` de valores com `HasPrecision(18, 2)`, `CommissionPercentage` com `HasPrecision(5, 2)`, `Status` (`HasConversion<string>()`, max 20), `PaymentMethod` (max 30), `Notes` (max 1000), `ExternalChargeId` (max 100), `Barcode` (max 100), `PixCopyPaste` (max 500). Índice composto `HasIndex(x => new { x.ReferenceYear, x.ReferenceMonth, x.Status })` para acelerar a query do Calendário Financeiro! Relacionamento com `LeaseContract` usando `OnDelete(DeleteBehavior.Cascade)` ou `Restrict`.
- ✅ **Checkpoint:** Rodar `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(infra): configure DbContext and Fluent API mappings"`

---

### 🔹 TASK-05: Gerar a Migration Inicial (`InitialCreate`) e Subir o Banco

- 🎯 **Por quê:** Transformar o código C# da `TASK-04` em tabelas reais no PostgreSQL.
- 🛠️ **Comandos para executar na raiz (`c:\Users\Hass\Documents\NewEra\Sensatez`):**
  1. Subir o container do PostgreSQL:
     ```bash
     docker compose up -d
     ```
  2. Gerar a migration inicial (caso não tenha a ferramenta `dotnet-ef` instalada globalmente, instale com `dotnet tool install --global dotnet-ef`):
     ```bash
     dotnet ef migrations add InitialCreate --project src/Sensatez.Infra --startup-project src/Sensatez.Api --output-dir Migrations
     ```
  3. Aplicar a migration no banco (ou simplesmente rodar a API, pois o `Program.cs` já chama `dbContext.Database.Migrate()`):
     ```bash
     dotnet ef database update --project src/Sensatez.Infra --startup-project src/Sensatez.Api
     ```
- ✅ **Checkpoint:** Verificar se a pasta `src/Sensatez.Infra/Migrations` contém os arquivos `*_InitialCreate.cs` e se as 5 tabelas foram criadas no PostgreSQL.
- 💾 **Git Commit:** `git commit -m "feat(infra): add InitialCreate migration"`

---

# 👤 SPRINT 2 — Validador de Documentos & Módulo de Proprietários (`Owners`)

> **Objetivo da Sprint:** Construir um validador matemático reutilizável de CPF/CNPJ e entregar o CRUD completo de Proprietários (`Owners`).

---

### 🔹 TASK-06: Criar Helper de Validação de CPF e CNPJ (`DocumentValidator`)

- 🎯 **Por quê:** Tanto `Owner` quanto `Tenant` aceitam CPF (11 dígitos) ou CNPJ (14 dígitos). Em vez de duplicar o cálculo de módulo 11 em vários validadores, criamos uma classe estática limpa em `Sensatez.Application/Validators/DocumentValidator.cs`.
- 📍 **Arquivo a criar:** `src/Sensatez.Application/Validators/DocumentValidator.cs`
- 💻 **Especificação do Código:**
  - Método `public static bool IsValidCpfOrCnpj(string? document)`:
    - Retorna `false` se `string.IsNullOrWhiteSpace(document)` ou se conter caracteres não numéricos (`!document.All(char.IsDigit)`).
    - Se `document.Length == 11`, chama `IsValidCpf(document)` (rejeita dígitos repetidos como `11111111111` e valida os 2 dígitos verificadores módulo 11).
    - Se `document.Length == 14`, chama `IsValidCnpj(document)` (rejeita dígitos repetidos e valida os 2 dígitos verificadores com pesos `5,4,3,2,9,8,7,6,5,4,3,2` e `6,5,4,3,2,9,8,7,6,5,4,3,2`).
    - Caso contrário, retorna `false`.
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add CPF and CNPJ Modulo-11 DocumentValidator"`

---

### 🔹 TASK-07: Criar DTOs, Mapper e Validators de Proprietário (`Owner`)

- 🎯 **Por quê:** Isolar a camada HTTP das entidades de banco usando `record` imutáveis, validar os dados de entrada na borda com `FluentValidation` e converter dados sem reflexão.
- 📍 **Arquivos a criar em `src/Sensatez.Application/`:**
  1. `DTOs/Requests/CreateOwnerRequest.cs`
  2. `DTOs/Requests/UpdateOwnerRequest.cs`
  3. `DTOs/Responses/OwnerResponse.cs`
  4. `Mappers/OwnerMapper.cs`
  5. `Validators/CreateOwnerRequestValidator.cs`
  6. `Validators/UpdateOwnerRequestValidator.cs`
- 📋 **Especificação dos Records e Validações:**
  - `CreateOwnerRequest(string FullName, string Document, string Email, string Phone, string? PixKey = null, string? BankName = null, string? BankAgency = null, string? BankAccount = null, string? Notes = null)`
  - `UpdateOwnerRequest(string FullName, string Email, string Phone, string? PixKey = null, string? BankName = null, string? BankAgency = null, string? BankAccount = null, string? Notes = null)` *(Documento CPF/CNPJ não muda após criado)*
  - `OwnerResponse(Guid Id, string FullName, string Document, string Email, string Phone, string? PixKey, string? BankName, string? BankAgency, string? BankAccount, string? Notes, int PropertiesCount, bool IsActive, DateTime CreatedAt)`
  - **Regras no Validator:**
    - `FullName`: obrigatório, entre 3 e 150 caracteres.
    - `Document`: obrigatório, somente números, deve passar em `DocumentValidator.IsValidCpfOrCnpj`.
    - `Email`: obrigatório, formato de e-mail válido (`.EmailAddress()`), máx 150 caracteres.
    - `Phone`: obrigatório, entre 10 e 20 caracteres.
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add Owner DTOs, Mapper and FluentValidation validators"`

---

### 🔹 TASK-08: Criar Repositório de Proprietários (`IOwnerRepository` & `OwnerRepository`)

- 🎯 **Por quê:** Definir o contrato de acesso a dados na `Application` e a implementação com EF Core na `Infra`.
- ⚠️ **Atenção ao Tracking do EF Core:** Métodos de consulta usam `.AsNoTracking()`. Métodos que buscam a entidade para edição/inativação (`GetByIdForUpdateAsync`) **não** usam `AsNoTracking()` para que o EF salve as alterações no `SaveChangesAsync()`.
- 📍 **Arquivos a criar:**
  1. `src/Sensatez.Application/Repository/IOwnerRepository.cs`
  2. `src/Sensatez.Infra/Repository/OwnerRepository.cs`
- 📋 **Métodos obrigatórios na Interface `IOwnerRepository`:**
  - `Task AddAsync(Owner owner);`
  - `Task<IReadOnlyList<Owner>> GetAllAsync(string? search = null, bool onlyActive = true);` *(Incluir `.Include(o => o.Properties)` para preencher `PropertiesCount`)*
  - `Task<Owner?> GetByIdAsync(Guid id);` *(Com `.AsNoTracking().Include(o => o.Properties)`)*
  - `Task<Owner?> GetByIdForUpdateAsync(Guid id);` *(Com tracking para `PUT` e `DELETE`)*
  - `Task<bool> ExistsByDocumentAsync(string document);`
  - `Task<bool> HasActivePropertiesOrContractsAsync(Guid ownerId);` *(Verifica se possui imóveis ativos ou locados antes de inativar)*
  - `Task SaveChangesAsync();`
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(infra): implement OwnerRepository with EF Core"`

---

### 🔹 TASK-09: Criar `OwnerService`, `OwnersController` e Registrar DI

- 🎯 **Por quê:** Orquestrar as regras de negócio de Proprietários e expor os endpoints REST no Scalar.
- 📍 **Arquivos a criar/editar:**
  1. Criar `src/Sensatez.Application/Services/IOwnerService.cs`
  2. Criar `src/Sensatez.Application/Services/OwnerService.cs`
  3. Criar `src/Sensatez.Api/Controllers/OwnersController.cs`
  4. Editar `src/Sensatez.Api/Program.cs` (registrar `AddScoped<IOwnerRepository, OwnerRepository>()` e `AddScoped<IOwnerService, OwnerService>()`)
- 📋 **Regras de Negócio no `OwnerService`:**
  - No `CreateAsync`:
    1. Validar request com `IValidator<CreateOwnerRequest>`.
    2. Checar `ExistsByDocumentAsync(request.Document)` → se existir, lançar `new BusinessRuleException("Já existe um proprietário cadastrado com este CPF/CNPJ.")`.
    3. Mapear `.ToEntity()`, salvar e retornar `.ToResponse()`.
  - No `GetByIdAsync`: se não encontrar, lançar `new NotFoundException("Proprietário não encontrado.")`.
  - No `DeactivateAsync(Guid id)`:
    1. Buscar com `GetByIdForUpdateAsync(id)` (404 se não existir).
    2. Se `HasActivePropertiesOrContractsAsync(id)` for `true`, lançar `new BusinessRuleException("Não é possível inativar um proprietário que possui imóveis ativos vinculados.")`.
    3. Marcar `owner.IsActive = false` e chamar `SaveChangesAsync()`.
- ✅ **Checkpoint:** Rodar a API (`dotnet run --project src/Sensatez.Api`), abrir `/scalar/v1` e testar `POST /api/owners` e `GET /api/owners`.
- 💾 **Git Commit:** `git commit -m "feat(api): add OwnerService and OwnersController endpoints"`

---

# 👥 SPRINT 3 — Módulo de Inquilinos (`Tenants`)

> **Objetivo da Sprint:** Entregar o CRUD completo de Inquilinos seguindo exatamente o mesmo padrão arquitetural da Sprint 2.

---

### 🔹 TASK-10: Criar DTOs, Mapper e Validators de Inquilino (`Tenant`)

- 📍 **Arquivos a criar em `src/Sensatez.Application/`:**
  1. `DTOs/Requests/CreateTenantRequest.cs`
  2. `DTOs/Requests/UpdateTenantRequest.cs`
  3. `DTOs/Responses/TenantResponse.cs`
  4. `Mappers/TenantMapper.cs`
  5. `Validators/CreateTenantRequestValidator.cs`
  6. `Validators/UpdateTenantRequestValidator.cs`
- 📋 **Especificação:**
  - `CreateTenantRequest(string FullName, string Document, string Email, string Phone, string? AdditionalInfo = null)`
  - `UpdateTenantRequest(string FullName, string Email, string Phone, string? AdditionalInfo = null)`
  - `TenantResponse(Guid Id, string FullName, string Document, string Email, string Phone, string? AdditionalInfo, bool IsActive, DateTime CreatedAt)`
  - Reutilizar `DocumentValidator.IsValidCpfOrCnpj` para validar o campo `Document`.
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add Tenant DTOs, Mapper and validators"`

---

### 🔹 TASK-11: Criar Repositório, Service e Controller de Inquilinos (`Tenants`)

- 📍 **Arquivos a criar/editar:**
  1. `src/Sensatez.Application/Repository/ITenantRepository.cs`
  2. `src/Sensatez.Infra/Repository/TenantRepository.cs`
  3. `src/Sensatez.Application/Services/ITenantService.cs`
  4. `src/Sensatez.Application/Services/TenantService.cs`
  5. `src/Sensatez.Api/Controllers/TenantsController.cs`
  6. Editar `src/Sensatez.Api/Program.cs` (registrar `ITenantRepository` e `ITenantService`)
- 📋 **Regras de Negócio no `TenantService`:**
  - Bloquear CPF/CNPJ duplicado com `BusinessRuleException` (HTTP 409).
  - Bloquear inativação (`DELETE /api/tenants/{id}`) caso o inquilino possua algum contrato com `Status == ContractStatus.Active` (`HasActiveContractAsync(tenantId)`).
- ✅ **Checkpoint:** Testar `POST /api/tenants` e `GET /api/tenants` no Scalar.
- 💾 **Git Commit:** `git commit -m "feat(api): add TenantRepository, TenantService and TenantsController"`

---

# 🏠 SPRINT 4 — Módulo de Imóveis (`Properties`)

> **Objetivo da Sprint:** Permitir o cadastro e gerenciamento dos imóveis administrados pela imobiliária, sempre vinculados a um Proprietário válido.

---

### 🔹 TASK-12: Criar DTOs, Mapper e Validators de Imóvel (`Property`)

- 📍 **Arquivos a criar em `src/Sensatez.Application/`:**
  1. `DTOs/Requests/CreatePropertyRequest.cs`
  2. `DTOs/Requests/UpdatePropertyRequest.cs`
  3. `DTOs/Requests/UpdatePropertyStatusRequest.cs`
  4. `DTOs/Responses/PropertyResponse.cs`
  5. `Mappers/PropertyMapper.cs`
  6. `Validators/CreatePropertyRequestValidator.cs`
  7. `Validators/UpdatePropertyRequestValidator.cs`
- 📋 **Especificação:**
  - `CreatePropertyRequest`: `Guid OwnerId`, `string? Code`, `string Street`, `string Number`, `string? Complement`, `string Neighborhood`, `string City`, `string State`, `string ZipCode`, `PropertyType Type`, `decimal SuggestedRentAmount`, `decimal DefaultCommissionPercentage = 10.00m`, `string? Notes = null`.
  - `PropertyResponse`: deve retornar os dados do imóvel + `OwnerId` + `OwnerName` (`property.Owner?.FullName`) + `FullAddress` formatado (`"{Street}, {Number} - {Neighborhood}, {City}/{State}"`).
  - **Regras no Validator:**
    - `OwnerId != Guid.Empty`
    - `State`: exatamente 2 letras (`^[A-Za-z]{2}$`).
    - `ZipCode`: exatamente 8 dígitos numéricos (`^\d{8}$`).
    - `SuggestedRentAmount > 0`.
    - `DefaultCommissionPercentage` entre `0` e `100`.
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add Property DTOs, Mapper and validators"`

---

### 🔹 TASK-13: Criar Repositório de Imóveis (`IPropertyRepository` & `PropertyRepository`)

- 📍 **Arquivos a criar:**
  1. `src/Sensatez.Application/Repository/IPropertyRepository.cs`
  2. `src/Sensatez.Infra/Repository/PropertyRepository.cs`
- 📋 **Métodos obrigatórios:**
  - `Task AddAsync(Property property);`
  - `Task<IReadOnlyList<Property>> GetAllAsync(PropertyStatus? status = null, Guid? ownerId = null, string? search = null);` *(Sempre com `.AsNoTracking().Include(p => p.Owner)`)*
  - `Task<Property?> GetByIdAsync(Guid id);` *(Com `.AsNoTracking().Include(p => p.Owner)`)*
  - `Task<Property?> GetByIdForUpdateAsync(Guid id);` *(Com tracking)*
  - `Task SaveChangesAsync();`
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(infra): implement PropertyRepository with filters and owner include"`

---

### 🔹 TASK-14: Criar `PropertyService`, `PropertiesController` e Registrar DI

- 📍 **Arquivos a criar/editar:**
  1. `src/Sensatez.Application/Services/IPropertyService.cs`
  2. `src/Sensatez.Application/Services/PropertyService.cs`
  3. `src/Sensatez.Api/Controllers/PropertiesController.cs`
  4. Editar `src/Sensatez.Api/Program.cs`
- 📋 **Regras de Negócio no `PropertyService`:**
  - Ao criar imóvel (`CreateAsync`): buscar o proprietário via `IOwnerRepository.GetByIdAsync(request.OwnerId)`. Se não existir → `NotFoundException` (404). Se `!owner.IsActive` → `BusinessRuleException("O proprietário informado está inativo.")` (409).
  - Ao alterar status manualmente (`PATCH /api/properties/{id}/status`): não permitir mudar manualmente para `Rented` (pois `Rented` é controlado exclusivamente pela abertura de um contrato) e não permitir mudar um imóvel `Rented` para `Available` ou `Maintenance` enquanto houver contrato ativo!
- ✅ **Checkpoint:** Testar cadastro de imóvel vinculado a um proprietário no Scalar.
- 💾 **Git Commit:** `git commit -m "feat(api): add PropertyService and PropertiesController"`

---

# 📝 SPRINT 5 — Motor Financeiro & Contratos de Locação (`LeaseContracts`)

> **Objetivo da Sprint:** Implementar o coração de regras de negócio do sistema: cálculo de comissões, vencimentos inteligentes, multa/juros e geração automática das parcelas mensais (`RentCharge`) ao criar um contrato.

---

### 🔹 TASK-15: Criar a Calculadora Financeira de Domínio (`RentCalculator`)

- 🎯 **Por quê:** Centralizar todas as fórmulas matemáticas (`RN01`, `RN02`, `RN03`, `RN04.3` do [REQUISITOS_MVP.md](REQUISITOS_MVP.md)) em uma classe estática pura e determinística. Assim não espalhamos contas de porcentagem e arredondamento em vários Services.
- 📍 **Arquivo a criar:** `src/Sensatez.Domain/Services/RentCalculator.cs` (ou `src/Sensatez.Application/Services/RentCalculator.cs`)
- 💻 **Métodos que `RentCalculator` deve ter:**
  ```csharp
  using Sensatez.Domain.Enums;

  namespace Sensatez.Application.Services;

  public static class RentCalculator
  {
      // RN01: Calcula comissão da imobiliária sobre o valor base
      public static decimal CalculateCommission(decimal baseAmount, decimal commissionPercentage) =>
          Math.Round(baseAmount * (commissionPercentage / 100m), 2, MidpointRounding.AwayFromZero);

      // RN01: Calcula valor total da cobrança e líquido do proprietário
      public static (decimal TotalAmount, decimal CommissionAmount, decimal NetOwnerAmount) CalculateSplit(
          decimal originalAmount,
          decimal penaltyAmount,
          decimal interestAmount,
          decimal discountAmount,
          decimal commissionPercentage)
      {
          var totalAmount = originalAmount + penaltyAmount + interestAmount - discountAmount;
          var commissionAmount = CalculateCommission(originalAmount, commissionPercentage);
          var netOwnerAmount = totalAmount - commissionAmount;
          return (totalAmount, commissionAmount, netOwnerAmount);
      }

      // RN04.3: Ajusta o dia de vencimento para meses mais curtos (ex: dia 31 em fevereiro vira 28 ou 29)
      public static DateOnly CalculateDueDate(int year, int month, int preferredDueDay)
      {
          var maxDaysInMonth = DateTime.DaysInMonth(year, month);
          var actualDay = Math.Min(preferredDueDay, maxDaysInMonth);
          return new DateOnly(year, month, actualDay);
      }

      // RN03: Calcula dias em atraso, multa e juros pro rata die na data de referência
      public static (int DaysOverdue, decimal PenaltyAmount, decimal InterestAmount, decimal UpdatedTotalAmount) CalculateOverdueCharges(
          decimal originalAmount,
          DateOnly dueDate,
          DateOnly referenceDate,
          decimal penaltyPercentage,
          decimal monthlyInterestPercentage,
          decimal discountAmount = 0m)
      {
          if (referenceDate <= dueDate)
              return (0, 0m, 0m, originalAmount - discountAmount);

          var daysOverdue = referenceDate.DayNumber - dueDate.DayNumber;
          var penalty = Math.Round(originalAmount * (penaltyPercentage / 100m), 2, MidpointRounding.AwayFromZero);
          var dailyInterestRate = (monthlyInterestPercentage / 30m) / 100m;
          var interest = Math.Round(originalAmount * dailyInterestRate * daysOverdue, 2, MidpointRounding.AwayFromZero);
          var updatedTotal = originalAmount + penalty + interest - discountAmount;

          return (daysOverdue, penalty, interest, updatedTotal);
      }

      // RN02: Semáforo de cores do Calendário Financeiro
      public static CalendarVisualStatus GetCalendarVisualStatus(ChargeStatus status, DateOnly dueDate, DateOnly today)
      {
          if (status == ChargeStatus.Paid)
              return CalendarVisualStatus.Paid; // Verde

          if (dueDate < today)
              return CalendarVisualStatus.Overdue; // Vermelho

          if (dueDate <= today.AddDays(5))
              return CalendarVisualStatus.DueSoon; // Amarelo

          return CalendarVisualStatus.Upcoming; // Cinza
      }
  }
  ```
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add RentCalculator for split, overdue and calendar status"`

---

### 🔹 TASK-16: Criar DTOs, Mapper e Validators de Contratos (`LeaseContract`)

- 📍 **Arquivos a criar em `src/Sensatez.Application/`:**
  1. `DTOs/Requests/CreateLeaseContractRequest.cs`
  2. `DTOs/Requests/TerminateContractRequest.cs`
  3. `DTOs/Requests/ReadjustContractRequest.cs`
  4. `DTOs/Responses/LeaseContractResponse.cs`
  5. `Mappers/LeaseContractMapper.cs`
  6. `Validators/CreateLeaseContractRequestValidator.cs`
  7. `Validators/ReadjustContractRequestValidator.cs`
- 📋 **Regras de Validação (`CreateLeaseContractRequestValidator`):**
  - `PropertyId` e `TenantId` obrigatórios (`!= Guid.Empty`).
  - `EndDate > StartDate` (e duração mínima de pelo menos 1 mês, máximo ex: 120 meses para evitar loop acidental gigante).
  - `DueDay` entre `1` e `31`.
  - `RentAmount > 0`.
  - `CommissionPercentage` entre `0` e `100`.
  - `SecurityDepositAmount >= 0`.
  - `PenaltyPercentage >= 0` e `MonthlyInterestPercentage >= 0`.
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add LeaseContract DTOs, Mapper and validators"`

---

### 🔹 TASK-17: Criar Repositórios de Contrato e de Cobranças (`ILeaseContractRepository` & `IRentChargeRepository`)

- 📍 **Arquivos a criar:**
  1. `src/Sensatez.Application/Repository/ILeaseContractRepository.cs`
  2. `src/Sensatez.Infra/Repository/LeaseContractRepository.cs`
  3. `src/Sensatez.Application/Repository/IRentChargeRepository.cs`
  4. `src/Sensatez.Infra/Repository/RentChargeRepository.cs`
- 📋 **Métodos essenciais em `ILeaseContractRepository`:**
  - `Task AddAsync(LeaseContract contract);`
  - `Task<bool> HasActiveContractForPropertyAsync(Guid propertyId);`
  - `Task<LeaseContract?> GetByIdWithDetailsAsync(Guid id);` *(Include `Property.Owner`, `Tenant` e `Charges` ordenadas por `DueDate`)*
  - `Task<LeaseContract?> GetByIdForUpdateAsync(Guid id);` *(Include `Property` e `Charges` com tracking para rescisão e reajuste)*
  - `Task<IReadOnlyList<LeaseContract>> GetAllAsync(ContractStatus? status = null, Guid? propertyId = null, Guid? tenantId = null);`
  - `Task SaveChangesAsync();`
- 📋 **Métodos essenciais em `IRentChargeRepository`:**
  - `Task AddRangeAsync(IEnumerable<RentCharge> charges);`
  - `Task<IReadOnlyList<RentCharge>> GetByMonthAsync(int year, int month);` *(Include `LeaseContract.Property.Owner` e `LeaseContract.Tenant`, filtrando `Status != ChargeStatus.Cancelled`, ordenado por `DueDate`)*
  - `Task<IReadOnlyList<RentCharge>> GetOverdueAsync(DateOnly today);` *(Onde `Status == ChargeStatus.Pending && DueDate < today`, ordenado por `DueDate` ascendente)*
  - `Task<RentCharge?> GetByIdWithDetailsAsync(Guid id);`
  - `Task<RentCharge?> GetByIdForUpdateAsync(Guid id);`
  - `Task SaveChangesAsync();`
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(infra): implement LeaseContractRepository and RentChargeRepository"`

---

### 🔹 TASK-18: Criar `LeaseContractService` (Geração Automática de Parcelas, Rescisão e Reajuste) e `ContractsController`

- 🎯 **Por quê:** Quando um contrato é criado, o sistema deve validar tudo, mudar o status do imóvel para `Rented` e gerar automaticamente todas as mensalidades (`RentCharge`) do contrato usando `RentCalculator`.
- 📍 **Arquivos a criar/editar:**
  1. `src/Sensatez.Application/Services/ILeaseContractService.cs`
  2. `src/Sensatez.Application/Services/LeaseContractService.cs`
  3. `src/Sensatez.Api/Controllers/ContractsController.cs`
  4. Editar `src/Sensatez.Api/Program.cs` (registrar repositórios e serviço)
- 📋 **Passo a Passo da Lógica no `CreateAsync` do `LeaseContractService`:**
  1. Validar `CreateLeaseContractRequest` via FluentValidation.
  2. Buscar o imóvel com tracking (`_propertyRepository.GetByIdForUpdateAsync(request.PropertyId)`). Se não existir → 404. Se `!property.IsActive` ou `property.Status == PropertyStatus.Maintenance` → 409 (`BusinessRuleException`).
  3. Verificar `HasActiveContractForPropertyAsync(request.PropertyId)`. Se já houver contrato ativo → 409 (`"Este imóvel já possui um contrato de locação ativo."`).
  4. Buscar o inquilino (`_tenantRepository.GetByIdAsync(request.TenantId)`). Se não existir → 404. Se `!tenant.IsActive` → 409.
  5. Instanciar `LeaseContract` e gerar a lista de `RentCharge` iterando mês a mês do `StartDate` até o `EndDate`:
     - Para cada competência `(year, month)`:
       - Calcular `dueDate = RentCalculator.CalculateDueDate(year, month, request.DueDay)`.
       - Calcular `(total, commission, netOwner) = RentCalculator.CalculateSplit(request.RentAmount, 0, 0, 0, request.CommissionPercentage)`.
       - Adicionar o `RentCharge` na coleção `contract.Charges`.
  6. Alterar `property.Status = PropertyStatus.Rented`.
  7. Salvar tudo no banco (`await _contractRepository.AddAsync(contract)`).
- 📋 **Lógica do `TerminateAsync` (`POST /api/contracts/{id}/terminate`):**
  1. Buscar contrato com `GetByIdForUpdateAsync(id)` (incluindo `Property` e `Charges`).
  2. Se já estiver encerrado, lançar `BusinessRuleException`.
  3. Marcar `contract.Status = ContractStatus.Terminated`, `contract.TerminatedAt = DateTime.UtcNow`.
  4. Mudar `contract.Property.Status = PropertyStatus.Available`.
  5. Para todas as parcelas `charge` do contrato onde `charge.Status == ChargeStatus.Pending` e `charge.DueDate > DateOnly.FromDateTime(DateTime.UtcNow)`: marcar `charge.Status = ChargeStatus.Cancelled`.
  6. Salvar alterações.
- 📋 **Lógica do `ReadjustAsync` (`POST /api/contracts/{id}/readjust`):**
  1. Receber `ReadjustmentPercentage` (ex: `4.50` para +4,5%).
  2. Atualizar `contract.RentAmount` com o novo valor.
  3. Para todas as parcelas futuras ainda `Pending` a partir da data de início do reajuste: atualizar `OriginalAmount`, recalcular `TotalAmount`, `CommissionAmount` e `NetOwnerAmount` via `RentCalculator.CalculateSplit`.
- ✅ **Checkpoint:** Criar um contrato de 12 meses via `POST /api/contracts` no Scalar e verificar no retorno (`GET /api/contracts/{id}`) se as 12 parcelas vieram criadas com a comissão e o líquido do proprietário calculados!
- 💾 **Git Commit:** `git commit -m "feat(api): implement LeaseContractService with automatic charge generation and ContractsController"`

---

# 📅 SPRINT 6 — Calendário Financeiro, Pagamentos & Inadimplência (`RentCharges`)

> **Objetivo da Sprint:** Construir a tela principal pedida pelo cliente (o **Calendário Financeiro Mensal** com cores), a baixa manual de pagamentos, o controle de repasse ao proprietário e o painel de inadimplência.

---

### 🔹 TASK-19: Criar DTOs, Mapper e Validators de Cobranças e Calendário

- 📍 **Arquivos a criar em `src/Sensatez.Application/`:**
  1. `DTOs/Requests/PayChargeRequest.cs`
  2. `DTOs/Requests/TransferToOwnerRequest.cs`
  3. `DTOs/Requests/UpdateChargeNotesRequest.cs`
  4. `DTOs/Responses/CalendarMonthResponse.cs`
  5. `DTOs/Responses/CalendarChargeItemResponse.cs`
  6. `DTOs/Responses/RentChargeDetailResponse.cs`
  7. `DTOs/Responses/OverdueSummaryResponse.cs`
  8. `Mappers/RentChargeMapper.cs`
  9. `Validators/PayChargeRequestValidator.cs`
- 📋 **Campos do Card do Calendário (`CalendarChargeItemResponse`):**
  - `Guid ChargeId`, `Guid LeaseContractId`, `Guid PropertyId`
  - `string PropertyAddress` (Endereço resumido)
  - `string TenantName`, `string OwnerName`
  - `DateOnly DueDate`
  - `decimal OriginalAmount`, `decimal UpdatedTotalAmount` (já com multa/juros se estiver atrasado!)
  - `decimal CommissionPercentage`, `decimal CommissionAmount`, `decimal NetOwnerAmount`
  - `ChargeStatus Status`
  - `CalendarVisualStatus VisualStatus` (`Paid` = Verde, `DueSoon` = Amarelo, `Overdue` = Vermelho, `Upcoming` = Cinza)
  - `int DaysOverdue`
  - `bool IsTransferredToOwner`
- 📋 **Campos de `PayChargeRequest`:**
  - `DateTime? PaidAt` (se nulo, assume `DateTime.UtcNow`)
  - `decimal? PenaltyAmount` (se nulo, mantém ou usa o calculado)
  - `decimal? InterestAmount`
  - `decimal DiscountAmount = 0m`
  - `string PaymentMethod = "Manual"` (`Pix`, `Boleto`, `Transferencia`, `Dinheiro`)
  - `string? Notes = null`
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): add Calendar and RentCharge DTOs, Mapper and validators"`

---

### 🔹 TASK-20: Criar `IRentChargeService` e `RentChargeService`

- 📍 **Arquivos a criar:**
  1. `src/Sensatez.Application/Services/IRentChargeService.cs`
  2. `src/Sensatez.Application/Services/RentChargeService.cs`
- 📋 **Casos de Uso a implementar no `RentChargeService`:**
  1. **`GetCalendarMonthAsync(int year, int month)`:**
     - Busca todas as cobranças do mês com `_chargeRepository.GetByMonthAsync(year, month)`.
     - Para cada cobrança, calcula o `VisualStatus` com `RentCalculator.GetCalendarVisualStatus` e, se estiver atrasada (`Overdue`), calcula o valor atualizado com multa e juros usando `RentCalculator.CalculateOverdueCharges`.
     - Retorna `CalendarMonthResponse` contendo a lista de itens e os somatórios do mês (`TotalExpected`, `TotalPaid`, `TotalOverdue`, `TotalCommissionExpected`, `TotalNetOwnerExpected`).
  2. **`PayChargeAsync(Guid chargeId, PayChargeRequest request)`:**
     - Busca a parcela com tracking (`GetByIdForUpdateAsync`).
     - Se `Status == ChargeStatus.Paid`, lança `BusinessRuleException("Este aluguel já consta como pago.")`.
     - Se `Status == ChargeStatus.Cancelled`, lança `BusinessRuleException("Não é possível pagar uma cobrança cancelada.")`.
     - Aplica `PenaltyAmount`, `InterestAmount` e `DiscountAmount`, recalcula `(total, commission, netOwner) = RentCalculator.CalculateSplit(...)`.
     - Define `Status = ChargeStatus.Paid`, `PaidAt = request.PaidAt ?? DateTime.UtcNow`, `PaidAmount = total`, `PaymentMethod = request.PaymentMethod`.
     - Salva no banco e retorna o `RentChargeDetailResponse`.
  3. **`MarkAsTransferredToOwnerAsync(Guid chargeId, TransferToOwnerRequest request)`:**
     - Verifica se a cobrança está `Paid` (não pode repassar ao proprietário um aluguel que ainda não foi pago pelo inquilino → `BusinessRuleException`).
     - Marca `IsTransferredToOwner = true` e `TransferredToOwnerAt = request.TransferredAt ?? DateTime.UtcNow`.
  4. **`GetOverdueChargesAsync()`:**
     - Busca todas as parcelas vencidas e não pagas (`GetOverdueAsync(today)`).
     - Calcula para cada uma: `DaysOverdue`, `PenaltyAmount`, `InterestAmount` e `UpdatedTotalAmount` com base nas taxas do contrato (`PenaltyPercentage` e `MonthlyInterestPercentage`).
     - Retorna `OverdueSummaryResponse` com o valor total atualizado em aberto, quantidade de contratos inadimplentes e a lista detalhada.
  5. **`UpdateNotesAsync(Guid chargeId, UpdateChargeNotesRequest request)`:**
     - Atualiza o campo `Notes` da cobrança (para registrar interações de cobrança com o inquilino).
- ✅ **Checkpoint:** `dotnet build Sensatez.slnx`.
- 💾 **Git Commit:** `git commit -m "feat(application): implement RentChargeService for calendar, payments and overdue"`

---

### 🔹 TASK-21: Criar `ChargesController` e Registrar DI

- 📍 **Arquivos a criar/editar:**
  1. `src/Sensatez.Api/Controllers/ChargesController.cs`
  2. Editar `src/Sensatez.Api/Program.cs` (registrar `IRentChargeService, RentChargeService`)
- 📋 **Rotas do `ChargesController` (`/api/charges`):**
  - `GET /api/charges/calendar?year=2026&month=11`
  - `GET /api/charges/overdue`
  - `GET /api/charges/{id}`
  - `POST /api/charges/{id}/pay`
  - `POST /api/charges/{id}/transfer-to-owner`
  - `PATCH /api/charges/{id}/notes`
- ✅ **Checkpoint:** Testar no Scalar:
  1. Consultar `GET /api/charges/calendar?year=2026&month=11`.
  2. Dar baixa em um aluguel via `POST /api/charges/{id}/pay`.
  3. Consultar novamente o calendário e verificar se o status mudou para `Paid` (Verde)!
- 💾 **Git Commit:** `git commit -m "feat(api): add ChargesController for financial calendar, payments and overdue"`

---

# 📊 SPRINT 7 — Dashboard Financeiro & Central de Alertas (`Dashboard`)

> **Objetivo da Sprint:** Entregar os relatórios consolidados de resultado da imobiliária e os alertas automáticos de vencimento e reajuste.

---

### 🔹 TASK-22: Criar DTOs, `DashboardService` e `DashboardController`

- 📍 **Arquivos a criar/editar:**
  1. `src/Sensatez.Application/DTOs/Responses/MonthlyDashboardResponse.cs`
  2. `src/Sensatez.Application/DTOs/Responses/OwnerStatementResponse.cs`
  3. `src/Sensatez.Application/DTOs/Responses/AlertsResponse.cs`
  4. `src/Sensatez.Application/Services/IDashboardService.cs`
  5. `src/Sensatez.Application/Services/DashboardService.cs`
  6. `src/Sensatez.Api/Controllers/DashboardController.cs`
  7. Editar `src/Sensatez.Api/Program.cs`
- 📋 **Endpoints do `DashboardController` (`/api/dashboard`):**
  1. `GET /api/dashboard/summary?year=2026&month=11`:
     - Retorna KPIs financeiros do mês:
       - `TotalExpectedRent` (Total previsto no mês)
       - `TotalReceivedRent` (Total efetivamente recebido)
       - `TotalPendingRent` (Total aguardando pagamento no mês)
       - `TotalOverdueRentInMonth` (Total atrasado no mês)
       - `ExpectedCommission` vs `RealizedCommission` (Comissão da imobiliária prevista vs já recebida)
       - `NetOwnerPendingTransfer` vs `NetOwnerTransferred` (Quanto falta transferir aos proprietários vs quanto já foi repassado)
       - Contadores de imóveis: `TotalProperties`, `RentedProperties`, `AvailableProperties`, `MaintenanceProperties`.
  2. `GET /api/dashboard/owner-statement/{ownerId}?year=2026&month=11`:
     - Relatório individual por proprietário (lista os imóveis dele, valores brutos, comissões retidas, líquidos e status de repasse).
  3. `GET /api/dashboard/alerts`:
     - Lista alertas acionáveis:
       - `DueSoonCharges`: aluguéis vencendo nos próximos 5 dias.
       - `OverdueCharges`: aluguéis em atraso.
       - `PendingOwnerTransfers`: aluguéis já pagos pelo inquilino que ainda não foram repassados ao proprietário (`Status == Paid && !IsTransferredToOwner`).
       - `ExpiringContracts`: contratos ativos que vencem nos próximos 45 dias.
- ✅ **Checkpoint:** Testar `GET /api/dashboard/summary` e `GET /api/dashboard/alerts` no Scalar.
- 💾 **Git Commit:** `git commit -m "feat(api): add DashboardService and DashboardController for KPIs and alerts"`

---

# 🔐 SPRINT 8 — Autenticação JWT & Blindagem de Produção (`Auth` & Resiliência)

> **Objetivo da Sprint:** Proteger os dados da imobiliária com login e senha (JWT Bearer), configurar CORS para o Frontend e tratar erros de concorrência do banco de dados.

---

### 🔹 TASK-23: Implementar Autenticação JWT (`User`, `BCryptPasswordHasher`, `AuthController`)

- 🎯 **Por quê:** O requisito 11 do cliente pede *"Login e senha para proteger as informações"* e acesso em mais de um computador.
- 📍 **Arquivos a criar/editar:**
  1. Instalar pacote `Microsoft.AspNetCore.Authentication.JwtBearer` (versão `10.0.12`) em `Sensatez.Api.csproj`.
  2. Criar entidade `src/Sensatez.Domain/Entities/User.cs` (`Id`, `FullName`, `Email`, `PasswordHash`, `IsActive`, `CreatedAt`) + `UserConfiguration.cs` na `Infra` + nova Migration `AddUsersTable`.
  3. Criar `IPasswordHasher` em `Sensatez.Application/Security/IPasswordHasher.cs` e `BCryptPasswordHasher` em `Sensatez.Infra/Security/BCryptPasswordHasher.cs` (usando o pacote `BCrypt.Net-Next` que já está instalado em `Sensatez.Infra`).
  4. Criar `LoginRequest(string Email, string Password)` e `LoginResponse(string Token, DateTime ExpiresAt, string FullName, string Email)`.
  5. Criar `AuthService` e `AuthController` (`POST /api/auth/login`).
  6. Criar um *Data Seeder* no `Program.cs`: se a tabela `Users` estiver vazia após o `Migrate()`, cria automaticamente o usuário administrador inicial (`admin@sensatez.com.br` / senha definida no `appsettings.json`).
- ✅ **Checkpoint:** Fazer login em `POST /api/auth/login` e receber o token JWT válido.
- 💾 **Git Commit:** `git commit -m "feat(auth): add User entity, BCrypt password hasher and JWT authentication"`

---

### 🔹 TASK-24: Blindagem Final do `ExceptionHandlingMiddleware` e Configuração de CORS

- 🎯 **Por quê:** Garantir que qualquer violação de índice único no PostgreSQL (`DbUpdateException`) retorne `409 Conflict` amigável em vez de `500 Internal Server Error`, e habilitar CORS para que o Frontend possa chamar a API.
- 📍 **Arquivos a editar:**
  1. `src/Sensatez.Api/Middlewares/ExceptionHandlingMiddleware.cs`:
     - Adicionar no `switch` de exceções:
       - `UnauthorizedAccessException => (StatusCodes.Status401Unauthorized, "Não autorizado")`
       - `DbUpdateException => (StatusCodes.Status409Conflict, "Conflito de integridade de dados no banco")`
  2. `src/Sensatez.Api/Program.cs`:
     - Configurar `builder.Services.AddCors(...)` e `app.UseCors(...)`.
- ✅ **Checkpoint Final do MVP:**
  - Rodar `dotnet build Sensatez.slnx` (0 avisos, 0 erros).
  - Subir com `docker compose up -d` e `dotnet run --project src/Sensatez.Api`.
  - Testar o fluxo ponta a ponta no Scalar (`/scalar/v1`):
    1. Login (`POST /api/auth/login`)
    2. Criar Proprietário (`POST /api/owners`)
    3. Criar Inquilino (`POST /api/tenants`)
    4. Criar Imóvel (`POST /api/properties`)
    5. Criar Contrato de 12 meses (`POST /api/contracts`)
    6. Visualizar o Calendário do mês (`GET /api/charges/calendar`)
    7. Dar baixa em um aluguel (`POST /api/charges/{id}/pay`)
    8. Confirmar repasse ao proprietário (`POST /api/charges/{id}/transfer-to-owner`)
    9. Conferir Dashboard e Alertas (`GET /api/dashboard/summary` e `/api/dashboard/alerts`)
- 💾 **Git Commit:** `git commit -m "chore(api): harden ExceptionHandlingMiddleware and configure CORS for MVP production"`

---

## 🤖 Prompt Pronto para Iniciar Qualquer Tarefa com a IA

Sempre que quiser que a IA implemente uma ou mais tarefas deste Roadmap, basta enviar no chat:

> *"Implemente a **TASK-01 até a TASK-05** (Sprint 1) do `@ROADMAP.md` seguindo estritamente os padrões do projeto."*
