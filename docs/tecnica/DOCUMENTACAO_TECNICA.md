# Documentação Técnica Completa — Projeto Sensatez

> **Guia de estudo e referência para Desenvolvedor Júnior**  
> Este documento explica toda a arquitetura, o mapa de arquivos, os fluxos de negócio, o banco de dados e **todas as funções/métodos declarados** no Backend (**.NET 10 / C#**) e no Frontend (**Angular 18 / TypeScript**) até o momento atual.

---

## Sumário

1. [Visão Geral do Sistema](#1-visão-geral-do-sistema)
2. [Mapa de Pastas (Para Nunca Mais se Perder)](#2-mapa-de-pastas-para-nunca-mais-se-perder)
3. [Arquitetura e Conceitos Fundamentais (Explicados de Forma Simples)](#3-arquitetura-e-conceitos-fundamentais-explicados-de-forma-simples)
4. [Diagramas do Sistema](#4-diagramas-do-sistema)
5. [Regras de Negócio e Cálculos Financeiros](#5-regras-de-negócio-e-cálculos-financeiros)
6. [Catálogo Completo de Funções — Backend (.NET 10 / C#)](#6-catálogo-completo-de-funções--backend-net-10--c)
7. [Catálogo Completo de Funções — Frontend (Angular 18 / TypeScript)](#7-catálogo-completo-de-funções--frontend-angular-18--typescript)
8. [Banco de Dados, Startup e Pontos de Atenção Atuais](#8-banco-de-dados-startup-e-pontos-de-atenção-atuais)

---

## 1. Visão Geral do Sistema

O **Sensatez** é um sistema de **Administração Imobiliária e Gestão Financeira de Locações**. Ele gerencia o ciclo completo de aluguéis:

1. **Proprietários (`Owners`)**: donos dos imóveis, com dados bancários e chave Pix para receberem o repasse líquido.
2. **Inquilinos (`Tenants`)**: locatários (PF ou PJ) que assinam os contratos.
3. **Imóveis (`Properties`)**: casas, apartamentos, salas comerciais, galpões etc., sempre vinculados a um proprietário.
4. **Contratos de Locação (`LeaseContracts`)**: ligam 1 imóvel a 1 inquilino por um período (`StartDate` até `EndDate`), gerando automaticamente todas as parcelas mensais.
5. **Cobranças de Aluguel (`RentCharges`)**: parcelas mensais com vencimento, multa, juros, desconto, comissão da imobiliária e valor líquido de repasse ao proprietário.
6. **Painel Financeiro (`FinancialHub` / `Dashboard`)**: agenda do mês com semáforo de cores (Verde/Amarelo/Vermelho/Cinza), grade de calendário, inadimplência, visão executiva, alertas operacionais e extrato por proprietário.

### Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Backend** | C# 13 / .NET 10, ASP.NET Core Web API, Entity Framework Core 10 (`Npgsql`), FluentValidation 12, BCrypt.Net-Next, Scalar/OpenAPI |
| **Banco de Dados** | PostgreSQL 16 (via Docker Compose) + pgAdmin 4 |
| **Frontend** | Angular 18 (Standalone Components + Signals), TypeScript 5.5, Tailwind CSS 3.4, RxJS 7.8 |
| **Containerização** | Docker (`docker-compose.yml`, `sensatez-ui/Dockerfile`, `nginx.conf`) |

---

## 2. Mapa de Pastas (Para Nunca Mais se Perder)

A regra de ouro para navegar no projeto: **tudo do servidor C# fica em `src/`** e **tudo da interface visual fica em `sensatez-ui/src/app/`**.

```text
Sensatez/
├── docker-compose.yml               # Sobe PostgreSQL 16 (porta 5432) e pgAdmin (porta 5050)
├── Sensatez.slnx                    # Solution .NET unindo os 4 projetos de src/
├── src/                             # ================= BACKEND (.NET 10) =================
│   ├── Sensatez.Domain/             # Camada 1 (Núcleo): Entidades e Enums puros (zero dependências)
│   │   ├── Entities/                # Owner, Tenant, Property, LeaseContract, RentCharge, User
│   │   └── Enums/                   # PropertyStatus, ContractStatus, ChargeStatus, CalendarVisualStatus, etc.
│   │
│   ├── Sensatez.Application/        # Camada 2 (Regras de Negócio): O "cérebro" do backend
│   │   ├── DTOs/Requests/           # Objetos de entrada das requisições (records imutáveis)
│   │   ├── DTOs/Responses/          # Objetos de saída devolvidos pela API (records imutáveis)
│   │   ├── Exceptions/              # Exceções customizadas (NotFoundException, BusinessRuleException)
│   │   ├── Mappers/                 # Conversores manuais de Entity <-> DTO (Extension Methods)
│   │   ├── Repository/              # Interfaces (contratos) de acesso a dados (IOwnerRepository, etc.)
│   │   ├── Security/                # Interfaces IJwtTokenService e IPasswordHasher
│   │   ├── Services/                # Casos de uso (AuthService, LeaseContractService, RentCalculator, etc.)
│   │   └── Validators/              # Regras de validação com FluentValidation + DocumentValidator
│   │
│   ├── Sensatez.Infra/              # Camada 3 (Infraestrutura): Banco de dados e criptografia
│   │   ├── Data/                    # SensatezDbContext, DatabaseSeeder e Configurations (Fluent API)
│   │   ├── Migrations/              # Histórico de criação/alteração de tabelas no PostgreSQL
│   │   ├── Repository/              # Implementação real das interfaces usando EF Core
│   │   └── Security/                # BCryptPasswordHasher e JwtTokenService (HMAC-SHA256)
│   │
│   └── Sensatez.Api/                # Camada 4 (Entrada HTTP): Controllers, Auth, Middleware, Program.cs
│       ├── Controllers/             # Endpoints REST (/api/auth, /api/owners, /api/charges, etc.)
│       ├── Middlewares/             # ExceptionHandlingMiddleware (converte erros em JSON RFC 7807)
│       ├── Security/                # JwtBearerAuthenticationHandler (lê header Authorization: Bearer)
│       └── Program.cs               # Ponto de partida: configura DI, CORS, Auth, Seed e pipeline HTTP
│
└── sensatez-ui/                     # ================= FRONTEND (ANGULAR 18) =================
    ├── Dockerfile & nginx.conf      # Build de produção e servidor web Nginx
    └── src/
        ├── main.ts                  # Ponto de entrada que inicializa o AppComponent
        ├── environments/            # URL da API (http://localhost:5114/api)
        └── app/
            ├── app.config.ts        # Registra rotas, HTTP interceptors, locale pt-BR e Adapters
            ├── app.routes.ts        # Mapeamento de URLs (/login, /painel, /imoveis, /contratos, etc.)
            ├── domain/              # Camada 1: Modelos TS, Enums + Metadados visuais, Ports, Validadores
            ├── application/         # Camada 2: Signal Stores (gerenciam estado reativo da tela)
            ├── infrastructure/      # Camada 3: Adapters HTTP, LocalStorage, Toast, Interceptors, ThemeService
            └── presentation/        # Camada 4: Páginas, Drawers, Layout, Guard, Pipes e Componentes UI
```

---

## 3. Arquitetura e Conceitos Fundamentais (Explicados de Forma Simples)

### 3.1 Clean Architecture no Backend

O backend segue a **Regra da Dependência**: camadas externas dependem das internas, nunca o contrário.

* **`Sensatez.Domain`**: não conhece banco de dados nem HTTP. Só define as entidades (`Owner`, `Property`...) e enums.
* **`Sensatez.Application`**: só conhece o `Domain`. Quando precisa salvar no banco, ela pede através de uma **interface** (`IOwnerRepository`), sem saber que existe PostgreSQL ou EF Core.
* **`Sensatez.Infra`**: implementa as interfaces da `Application` usando EF Core, PostgreSQL, BCrypt e HMAC-SHA256.
* **`Sensatez.Api`**: recebe as requisições HTTP nos `Controllers`, chama os `Services` da `Application` e devolve JSON.

### 3.2 Padrões usados no Backend

* **DTOs (`record`)**: em vez de expor as tabelas do banco diretamente na API, o sistema usa *Data Transfer Objects* (`Requests` para entrada, `Responses` para saída). Isso evita vazamento de dados sensíveis (como `PasswordHash`) e evita loops de serialização JSON.
* **Extension Method Mappers**: métodos estáticos (`ToEntity()`, `ToResponse()`) que convertem DTO ↔ Entidade sem reflexão (muito rápido e fácil de debugar).
* **Fail-Fast Validation (`FluentValidation`)**: antes de executar qualquer lógica no banco, o Service chama `await validator.ValidateAndThrowAsync(request)`. Se algo estiver inválido, lança `ValidationException`.
* **Tratamento Global de Erros (`ExceptionHandlingMiddleware`)**: captura qualquer exceção lançada pelos Services e transforma em JSON padronizado **RFC 7807 (`ProblemDetails`)**:
  * `ValidationException` → `400 Bad Request`
  * `UnauthorizedAccessException` → `401 Unauthorized`
  * `NotFoundException` → `404 Not Found`
  * `BusinessRuleException` / `DbUpdateException` → `409 Conflict`
  * Qualquer outra → `500 Internal Server Error`

### 3.3 Arquitetura Hexagonal + Signal Stores no Frontend

O frontend usa **Ports & Adapters** (Arquitetura Hexagonal) combinada com **Angular Signals**:

1. **Pages / Components (`presentation/`)**: só cuidam da tela e eventos do usuário. Não fazem `http.get(...)` diretamente! Eles chamam métodos de uma **Store**.
2. **Signal Stores (`application/use-cases/`)**: guardam o estado em `signal()` (ex: `owners`, `loading`) e valores derivados em `computed()`. Para falar com a API, notificações ou `localStorage`, injetam **Ports** (classes abstratas como `OwnerPort`, `NotificationPort`).
3. **Infrastructure Adapters (`infrastructure/`)**: implementam os Ports usando `HttpClient` (`HttpOwnerAdapter`), `ToastService` (`ToastNotificationAdapter`) e `localStorage` (`LocalStorageSessionAdapter`). A ligação `Port -> Adapter` é feita em `infrastructure.providers.ts`.
4. **Interceptors (`infrastructure/http/`)**:
   * `jwtInterceptor`: intercepta toda requisição de saída e coloca o header `Authorization: Bearer <token>`.
   * `problemDetailsInterceptor`: intercepta respostas de erro HTTP (`400`, `401`, `404`, `409`, `0`) e exibe automaticamente um Toast para o usuário (ou redireciona ao `/login` no `401`).

---

## 4. Diagramas do Sistema

### 4.1 Arquitetura Geral Full-Stack (Fluxo de Requisição)

```mermaid
flowchart LR
    subgraph FE["Frontend (Angular 18 - Porta 4200/80)"]
        UI["Pages & Components"] --> STORE["Signal Stores (Use Cases)"]
        STORE --> PORT["Ports (Interfaces Abstratas)"]
        ADAPT["HTTP Adapters"] -. implementa .-> PORT
        ADAPT --> INT1["jwtInterceptor (Add Bearer)"]
        INT1 --> INT2["problemDetailsInterceptor (Trata Erros)"]
    end

    subgraph BE["Backend (.NET 10 - Porta 5114)"]
        INT2 -- "HTTP JSON (REST)" --> MW["ExceptionHandlingMiddleware"]
        MW --> AUTH["JwtBearerAuthenticationHandler"]
        AUTH --> CTRL["Controllers (Sensatez.Api)"]
        CTRL --> SVC["Services + Validators (Application)"]
        SVC --> REPO_IF["IRepository Interfaces"]
        REPO["EF Core Repositories (Infra)"] -. implementa .-> REPO_IF
        REPO --> DB[("PostgreSQL 16 (sensatez_db)")]
    end
```

### 4.2 Modelo Entidade-Relacionamento (Banco de Dados PostgreSQL)

```mermaid
erDiagram
    Users {
        uuid Id PK
        string FullName
        string Email UK
        string PasswordHash
        boolean IsActive
        datetime CreatedAt
    }

    Owners {
        uuid Id PK
        string FullName
        string Document UK
        string Email
        string Phone
        string PixKey
        string BankName
        string BankAgency
        string BankAccount
        string Notes
        boolean IsActive
        datetime CreatedAt
    }

    Tenants {
        uuid Id PK
        string FullName
        string Document UK
        string Email
        string Phone
        string AdditionalInfo
        boolean IsActive
        datetime CreatedAt
    }

    Properties {
        uuid Id PK
        uuid OwnerId FK
        string Code
        string Street
        string Number
        string Complement
        string Neighborhood
        string City
        string State
        string ZipCode
        string Type
        string Status
        decimal SuggestedRentAmount
        decimal DefaultCommissionPercentage
        string Notes
        boolean IsActive
        datetime CreatedAt
    }

    LeaseContracts {
        uuid Id PK
        uuid PropertyId FK
        uuid TenantId FK
        date StartDate
        date EndDate
        int DueDay
        decimal RentAmount
        decimal CommissionPercentage
        decimal SecurityDepositAmount
        decimal PenaltyPercentage
        decimal MonthlyInterestPercentage
        string ReadjustmentIndex
        string Status
        datetime TerminatedAt
        string Notes
        boolean IsActive
        datetime CreatedAt
    }

    RentCharges {
        uuid Id PK
        uuid LeaseContractId FK
        int ReferenceYear
        int ReferenceMonth
        date DueDate
        decimal OriginalAmount
        decimal PenaltyAmount
        decimal InterestAmount
        decimal DiscountAmount
        decimal TotalAmount
        decimal CommissionPercentage
        decimal CommissionAmount
        decimal NetOwnerAmount
        string Status
        datetime PaidAt
        decimal PaidAmount
        string PaymentMethod
        boolean IsTransferredToOwner
        datetime TransferredToOwnerAt
        string Notes
        string ExternalChargeId
        string Barcode
        string PixCopyPaste
        boolean IsActive
        datetime CreatedAt
    }

    Owners ||--o{ Properties : "possui"
    Properties ||--o{ LeaseContracts : "é locado em"
    Tenants ||--o{ LeaseContracts : "assina"
    LeaseContracts ||--o{ RentCharges : "gera parcelas"
```

### 4.3 Fluxo de Autenticação JWT e Tratamento de Erros

```mermaid
sequenceDiagram
    actor User as Usuário
    participant Login as LoginPageComponent
    participant Store as AuthStore
    participant API as AuthController / AuthService
    participant DB as UserRepository (PostgreSQL)
    participant JWT as JwtTokenService
    participant Guard as authGuard

    User->>Login: Preenche e-mail e senha e clica Entrar
    Login->>Store: login({ email, password })
    Store->>API: POST /api/auth/login
    API->>DB: GetByEmailAsync(email)
    DB-->>API: User (com PasswordHash BCrypt)
    API->>API: BCrypt.Verify(password, PasswordHash)
    alt Credenciais inválidas ou usuário inativo
        API-->>Store: 401 Unauthorized (ProblemDetails)
        Note over Store: problemDetailsInterceptor exibe Toast de erro
    else Credenciais válidas
        API->>JWT: GenerateToken(user) [HMAC-SHA256, 12h]
        JWT-->>API: (token, expiresAt)
        API-->>Store: 200 OK LoginResponse
        Store->>Store: setSession() salva no localStorage + signal
        Store->>Login: onSuccess() -> navega para /painel
        Login->>Guard: canActivate() verifica authStore.isAuthenticated()
        Guard-->>User: Libera acesso ao MainShellComponent
    end
```

### 4.4 Ciclo de Vida do Imóvel, Contrato e Cobrança

```mermaid
stateDiagram-v2
    [*] --> ImovelDisponivel: Cadastro do Imóvel (Available)
    ImovelDisponivel --> ImovelManutencao: PATCH /status (Maintenance)
    ImovelManutencao --> ImovelDisponivel: PATCH /status (Available)

    ImovelDisponivel --> ContratoAtivo: POST /contracts (gera N parcelas Pending)
    state ContratoAtivo {
        [*] --> ParcelaPendente: RentCharge (Pending)
        ParcelaPendente --> ParcelaVencida: Hoje > DueDate (Semáforo Vermelho)
        ParcelaPendente --> ParcelaPaga: POST /pay (Paid - Semáforo Verde)
        ParcelaVencida --> ParcelaPaga: POST /pay (calcula multa + juros)
        ParcelaPaga --> RepasseConcluido: POST /transfer-to-owner
        ParcelaPendente --> ParcelaCancelada: Rescisão (DueDate > hoje)
    }

    ContratoAtivo --> ContratoAtivo: POST /readjust (recalcula parcelas futuras Pending)
    ContratoAtivo --> ContratoRescindido: POST /terminate (Imóvel volta a Available)
    ContratoRescindido --> ImovelDisponivel
```

### 4.5 Arquitetura Hexagonal no Frontend (Exemplo de Fluxo no Painel)

```mermaid
flowchart TD
    P["FinancialHubPageComponent"] -->|"chama loadAllHubData()"| S["FinancialHubStore"]
    S -->|"forkJoin paralelo"| P1["ChargePort (abstração)"]
    S -->|"forkJoin paralelo"| P2["DashboardPort (abstração)"]
    S -->|"exibe feedback"| P3["NotificationPort (abstração)"]

    A1["HttpChargeAdapter"] -.->|implementa| P1
    A2["HttpDashboardAdapter"] -.->|implementa| P2
    A3["ToastNotificationAdapter"] -.->|implementa| P3

    A1 -->|"GET /api/charges/calendar e /overdue"| API["Backend API"]
    A2 -->|"GET /api/dashboard/summary e /alerts"| API
    A3 -->|"empurra alerta visual"| TS["ToastService -> ToastContainerComponent"]
```

---

## 5. Regras de Negócio e Cálculos Financeiros

Todas as fórmulas matemáticas do servidor ficam centralizadas na classe estática [`RentCalculator`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/RentCalculator.cs):

1. **Comissão da Imobiliária (`CalculateCommission`)**:
   $$\text{Comissão} = \text{round}\left(\text{ValorBase} \times \frac{\%\text{Comissão}}{100},\ 2\right)$$
   *(Observação: a comissão incide sobre `OriginalAmount`, sem incluir multa ou juros de atraso.)*

2. **Split Financeiro da Parcela (`CalculateSplit`)**:
   - $\text{TotalAmount} = \text{OriginalAmount} + \text{PenaltyAmount} + \text{InterestAmount} - \text{DiscountAmount}$
   - $\text{NetOwnerAmount} = \text{TotalAmount} - \text{CommissionAmount}$

3. **Ajuste de Vencimento em Meses Curtos (`CalculateDueDate`)**:
   - Usa `Math.Min(preferredDueDay, DateTime.DaysInMonth(year, month))`. Exemplo: contrato com vencimento dia 31 terá vencimento dia 28 (ou 29 em ano bissexto) em fevereiro.

4. **Encargos por Atraso — Multa + Juros *Pro Rata Die* (`CalculateOverdueCharges`)**:
   - Se $\text{referenceDate} \le \text{dueDate}$: atraso é `0`, multa e juros `0`.
   - Se atrasado:
     - $\text{DaysOverdue} = \text{referenceDate.DayNumber} - \text{dueDate.DayNumber}$
     - $\text{Penalty} = \text{round}(\text{OriginalAmount} \times \frac{\%\text{Multa}}{100},\ 2)$ *(padrão 2%)*
     - $\text{DailyRate} = \frac{\%\text{JurosMensal} / 30}{100}$ *(padrão 1% a.m. ÷ 30)*
     - $\text{Interest} = \text{round}(\text{OriginalAmount} \times \text{DailyRate} \times \text{DaysOverdue},\ 2)$

5. **Semáforo de Cores do Calendário (`GetCalendarVisualStatus`)**:
   - `Paid` (**Verde**): `Status == ChargeStatus.Paid`
   - `Overdue` (**Vermelho**): `Status != Paid` e `DueDate < today`
   - `DueSoon` (**Amarelo**): `Status != Paid` e `today <= DueDate <= today + 5 dias`
   - `Upcoming` (**Cinza**): `Status != Paid` e `DueDate > today + 5 dias`

---

## 6. Catálogo Completo de Funções — Backend (.NET 10 / C#)

Abaixo estão **todos os métodos e funções declarados** no backend, agrupados por camada e arquivo.

### 6.1 Camada `Sensatez.Api` (Entrada HTTP, Segurança e Pipeline)

#### [`Program.cs`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Program.cs)
Arquivo de inicialização (*top-level statements*).
* **Configuração de Serviços (DI Container)**: registra `SensatezDbContext` com PostgreSQL (`UseNpgsql`), política CORS `"SensatezCorsPolicy"` (`AllowAnyOrigin/Method/Header`), autenticação customizada `"Bearer"` via `JwtBearerAuthenticationHandler`, autorização, controllers, todos os repositórios/serviços (`Scoped`, exceto `IJwtTokenService` que é `Singleton`), todos os validadores FluentValidation (`AddValidatorsFromAssemblyContaining<NotFoundException>()`) e `AddOpenApi()`.
* **Seed no Startup**: cria um escopo, resolve `SensatezDbContext` e `IPasswordHasher` e executa `DatabaseSeeder.SeedAsync(...)`. Se iniciado com o argumento `--seed-only`, encerra logo após o seed.
* **Pipeline HTTP**: registra `ExceptionHandlingMiddleware`, habilita OpenAPI + Scalar (`/scalar/v1`) em desenvolvimento, HTTPS redirection, CORS, Authentication, Authorization e `MapControllers()`.

#### [`ExceptionHandlingMiddleware`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Middlewares/ExceptionHandlingMiddleware.cs)
* **`InvokeAsync(HttpContext context)`**: intercepta toda requisição. Executa `await next(context)` dentro de um `try/catch`; em caso de exceção, mapeia o tipo de exceção para status HTTP (`ValidationException` → 400, `UnauthorizedAccessException` → 401, `NotFoundException` → 404, `BusinessRuleException` / `DbUpdateException` → 409, demais → 500 logando erro), monta um `ProblemDetails` RFC 7807 (adicionando `errors` com `campo` e `mensagem` quando for erro de validação) e escreve a resposta como `application/problem+json`.

#### [`JwtBearerAuthenticationHandler`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Security/JwtBearerAuthenticationHandler.cs)
* **`HandleAuthenticateAsync()`**: lê o cabeçalho `Authorization`. Se ausente ou não começar com `"Bearer "`, retorna `NoResult()`. Extrai o token e chama `jwtTokenService.ValidateToken(token)`. Se `null`, retorna `Fail(...)`; caso contrário cria `AuthenticationTicket` com o `ClaimsPrincipal` e retorna `Success(ticket)`.

#### Controllers (`Sensatez.Api/Controllers/`)

* **[`AuthController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/AuthController.cs)** (`[Route("api/auth")]`):
  * **`Login([FromBody] LoginRequest request)`**: marcado com `[AllowAnonymous]`; recebe e-mail/senha, chama `authService.LoginAsync(request)` e retorna `200 OK` com `LoginResponse` (token JWT e dados do usuário).
* **[`OwnersController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/OwnersController.cs)** (`[Route("api/owners")]`):
  * **`Create([FromBody] CreateOwnerRequest request)`**: chama `ownerService.CreateAsync(request)` e retorna `201 Created` apontando para `GetById`.
  * **`GetAll([FromQuery] string? search = null, [FromQuery] bool onlyActive = true)`**: lista proprietários filtrados por busca textual e status ativo.
  * **`GetById(Guid id)`**: busca detalhes de um proprietário pelo ID.
  * **`Update(Guid id, [FromBody] UpdateOwnerRequest request)`**: atualiza dados cadastrais e bancários do proprietário.
  * **`Deactivate(Guid id)`**: inativa logicamente (`IsActive = false`) um proprietário via `DELETE` e retorna `204 No Content`.
* **[`TenantsController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/TenantsController.cs)** (`[Route("api/tenants")]`):
  * **`Create([FromBody] CreateTenantRequest request)`**: cria um inquilino e retorna `201 Created`.
  * **`GetAll([FromQuery] string? search = null, [FromQuery] bool onlyActive = true)`**: lista inquilinos com filtros opcionais.
  * **`GetById(Guid id)`**: busca um inquilino pelo ID.
  * **`Update(Guid id, [FromBody] UpdateTenantRequest request)`**: atualiza dados do inquilino.
  * **`Deactivate(Guid id)`**: inativa logicamente o inquilino e retorna `204 No Content`.
* **[`PropertiesController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/PropertiesController.cs)** (`[Route("api/properties")]`):
  * **`Create([FromBody] CreatePropertyRequest request)`**: cadastra imóvel vinculado a um proprietário e retorna `201 Created`.
  * **`GetAll([FromQuery] PropertyStatus? status = null, [FromQuery] Guid? ownerId = null, [FromQuery] string? search = null)`**: lista imóveis ativos filtráveis por status, proprietário e endereço/código.
  * **`GetById(Guid id)`**: retorna imóvel pelo ID.
  * **`Update(Guid id, [FromBody] UpdatePropertyRequest request)`**: atualiza endereço, tipo, aluguel sugerido e comissão padrão.
  * **`UpdateStatus(Guid id, [FromBody] UpdatePropertyStatusRequest request)`**: `PATCH` para alternar status manual (ex.: `Available` ↔ `Maintenance`).
* **[`ContractsController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/ContractsController.cs)** (`[Route("api/contracts")]`):
  * **`Create([FromBody] CreateLeaseContractRequest request)`**: cria contrato, gera parcelas mensais e marca imóvel como `Rented`, retornando `201 Created`.
  * **`GetAll([FromQuery] ContractStatus? status = null, [FromQuery] Guid? propertyId = null, [FromQuery] Guid? tenantId = null, [FromQuery] int? expiringWithinDays = null)`**: lista contratos com filtros diversos.
  * **`GetById(Guid id)`**: retorna contrato completo incluindo a lista ordenada de parcelas.
  * **`Terminate(Guid id, [FromBody] TerminateContractRequest? request = null)`**: rescinde o contrato, libera o imóvel e cancela parcelas futuras.
  * **`Readjust(Guid id, [FromBody] ReadjustContractRequest request)`**: aplica reajuste percentual ao aluguel do contrato e recalcula parcelas pendentes futuras.
* **[`ChargesController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/ChargesController.cs)** (`[Route("api/charges")]`):
  * **`GetCalendar([FromQuery] int? year = null, [FromQuery] int? month = null)`**: retorna a agenda de cobranças do mês/ano (padrão: mês/ano UTC atual).
  * **`GetOverdue()`**: retorna todas as cobranças vencidas e não pagas com encargos calculados até hoje.
  * **`GetById(Guid id)`**: retorna o Raio-X detalhado de uma cobrança.
  * **`Pay(Guid id, [FromBody] PayChargeRequest? request = null)`**: registra a baixa/pagamento de uma parcela.
  * **`TransferToOwner(Guid id, [FromBody] TransferToOwnerRequest? request = null)`**: confirma o repasse do valor líquido ao proprietário.
  * **`UpdateNotes(Guid id, [FromBody] UpdateChargeNotesRequest request)`**: atualiza as anotações de cobrança da parcela.
* **[`DashboardController`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Api/Controllers/DashboardController.cs)** (`[Route("api/dashboard")]`):
  * **`GetSummary([FromQuery] int? year = null, [FromQuery] int? month = null)`**: retorna KPIs financeiros do mês e contagem de ocupação da carteira.
  * **`GetOwnerStatement(Guid ownerId, [FromQuery] int? year = null, [FromQuery] int? month = null)`**: gera o extrato financeiro mensal de um proprietário específico.
  * **`GetAlerts()`**: retorna alertas operacionais (vencendo em 5 dias, vencidas, repasses pendentes, contratos vencendo em 45 dias e elegíveis a reajuste anual).

---

### 6.2 Camada `Sensatez.Application` (Serviços, Cálculos, Mappers e Validadores)

#### Serviços de Aplicação (`Services/`)

* **[`AuthService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/AuthService.cs)**:
  * **`LoginAsync(LoginRequest request)`**: valida `request` via `loginValidator`, busca usuário por e-mail, verifica `IsActive` e senha via `passwordHasher.Verify(...)` (se falhar lança `UnauthorizedAccessException`), gera JWT via `jwtTokenService.GenerateToken(user)` e retorna `LoginResponse`.

* **[`OwnerService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/OwnerService.cs)**:
  * **`CreateAsync(CreateOwnerRequest request)`**: valida DTO, verifica unicidade do CPF/CNPJ (`ExistsByDocumentAsync`), converte para entidade, persiste e retorna `OwnerResponse`.
  * **`GetAllAsync(string? search = null, bool onlyActive = true)`**: consulta repositório e mapeia lista para `OwnerResponse`.
  * **`GetByIdAsync(Guid id)`**: busca por ID ou lança `NotFoundException`.
  * **`UpdateAsync(Guid id, UpdateOwnerRequest request)`**: valida DTO, carrega entidade rastreada (`GetByIdForUpdateAsync`), aplica `.Trim()` nos campos editáveis, salva e retorna resposta atualizada.
  * **`DeactivateAsync(Guid id)`**: verifica se o proprietário possui imóveis/contratos ativos (`HasActivePropertiesOrContractsAsync` — se sim, lança `BusinessRuleException`); caso contrário define `IsActive = false` e salva.

* **[`TenantService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/TenantService.cs)**:
  * **`CreateAsync(CreateTenantRequest request)`**: valida DTO, impede CPF/CNPJ duplicado, cria entidade e salva.
  * **`GetAllAsync(string? search = null, bool onlyActive = true)`**: lista inquilinos filtrados e mapeia para `TenantResponse`.
  * **`GetByIdAsync(Guid id)`**: busca inquilino por ID ou lança `NotFoundException`.
  * **`UpdateAsync(Guid id, UpdateTenantRequest request)`**: valida DTO, atualiza nome, e-mail, telefone e informações adicionais e salva.
  * **`DeactivateAsync(Guid id)`**: impede inativação se houver contrato ativo (`HasActiveContractAsync`); caso contrário marca `IsActive = false` e salva.

* **[`PropertyService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/PropertyService.cs)**:
  * **`CreateAsync(CreatePropertyRequest request)`**: valida DTO, garante que o proprietário exista e esteja ativo, cria imóvel, associa `property.Owner = owner` e salva.
  * **`GetAllAsync(PropertyStatus? status = null, Guid? ownerId = null, string? search = null)`**: busca imóveis ativos filtrados e converte para `PropertyResponse`.
  * **`GetByIdAsync(Guid id)`**: busca imóvel por ID ou lança `NotFoundException`.
  * **`UpdateAsync(Guid id, UpdatePropertyRequest request)`**: valida DTO, atualiza endereço (colocando `State` em maiúsculas), tipo, valores e notas, e salva.
  * **`UpdateStatusAsync(Guid id, UpdatePropertyStatusRequest request)`**: bloqueia alteração manual para `Rented` e bloqueia alteração se o imóvel já estiver `Rented` (pois `Rented` só muda via contrato); atualiza status e salva.

* **[`LeaseContractService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/LeaseContractService.cs)**:
  * **`CreateAsync(CreateLeaseContractRequest request)`**: valida DTO; verifica se imóvel existe, está ativo, não está em manutenção e não possui contrato ativo; verifica se inquilino existe e está ativo. Percorre mês a mês de `StartDate` até `EndDate` criando uma `RentCharge` por mês (usando `RentCalculator.CalculateDueDate` e `CalculateSplit`), muda o status do imóvel para `PropertyStatus.Rented`, salva contrato + parcelas e retorna detalhes.
  * **`GetAllAsync(ContractStatus? status = null, Guid? propertyId = null, Guid? tenantId = null, int? expiringWithinDays = null)`**: lista contratos e mapeia para DTO.
  * **`GetByIdAsync(Guid id)`**: busca contrato com detalhes (imóvel, proprietário, inquilino, parcelas) ou lança `NotFoundException`.
  * **`TerminateAsync(Guid id, TerminateContractRequest request)`**: garante que o contrato esteja `Active`, muda status para `Terminated`, grava `TerminatedAt`, anexa motivo em `Notes`, retorna o imóvel para `Available`, cancela todas as parcelas `Pending` com vencimento futuro (`DueDate > today`) e salva.
  * **`ReadjustAsync(Guid id, ReadjustContractRequest request)`**: valida DTO, garante contrato `Active`, calcula novo aluguel (`Math.Round(RentAmount * (1 + pct/100), 2)`), valida que seja `> 0`, registra observação, atualiza `OriginalAmount`, `TotalAmount`, `CommissionAmount` e `NetOwnerAmount` de todas as parcelas `Pending` a partir de `effectiveDate` e salva.

* **[`RentChargeService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/RentChargeService.cs)**:
  * **`GetCalendarMonthAsync(int year, int month)`**: valida mês (1..12), busca cobranças do mês, projeta cada item com `ToCalendarItem(today)` e soma totais previstos, recebidos, vencidos, comissão e líquido do proprietário.
  * **`GetByIdAsync(Guid id)`**: busca cobrança com detalhes ou lança `NotFoundException`, retornando `ToDetailResponse(today)`.
  * **`PayChargeAsync(Guid chargeId, PayChargeRequest request)`**: valida DTO; bloqueia se já estiver `Paid` ou `Cancelled`. Se paga após o vencimento e operador não informou multa/juros manualmente, calcula automaticamente com `RentCalculator.CalculateOverdueCharges`. Recalcula split (`TotalAmount`, `CommissionAmount`, `NetOwnerAmount`), valida total `>= 0`, marca `Status = Paid`, grava `PaidAt`, `PaidAmount`, `PaymentMethod` e anexa `Notes`.
  * **`MarkAsTransferredToOwnerAsync(Guid chargeId, TransferToOwnerRequest request)`**: exige que `Status == Paid` e que `IsTransferredToOwner` seja `false`; marca repasse como feito, grava `TransferredToOwnerAt` e anexa nota `[Repasse]`.
  * **`GetOverdueChargesAsync()`**: busca todas as cobranças pendentes com `DueDate < today`, calcula multa/juros atualizados até hoje, ordena decrescentemente por `DaysOverdue` e devolve `OverdueSummaryResponse`.
  * **`UpdateNotesAsync(Guid chargeId, UpdateChargeNotesRequest request)`**: atualiza o campo `Notes` da cobrança e salva.

* **[`DashboardService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/DashboardService.cs)**:
  * **`GetMonthlySummaryAsync(int year, int month)`**: valida mês (1..12), busca parcelas do mês, busca inadimplência acumulada total (`GetOverdueAsync`), busca todos os imóveis e consolida KPIs financeiros e contagens de ocupação (`MonthlyDashboardResponse`).
  * **`GetOwnerStatementAsync(Guid ownerId, int year, int month)`**: valida mês e existência do proprietário, busca parcelas do proprietário naquele mês/ano, consolida totais brutos, comissão retida, líquido pendente de repasse e líquido já repassado (`OwnerStatementResponse`).
  * **`GetAlertsAsync()`**: agrega 5 listas de alertas operacionais: cobranças vencendo em até 5 dias (`dueSoonCharges`), cobranças vencidas (`overdueCharges`), repasses pendentes ao proprietário (`pendingOwnerTransfers`), contratos terminando nos próximos 45 dias (`expiringContracts`) e contratos ativos exatamente em múltiplos de 12 meses (`MonthsActive >= 12 && MonthsActive % 12 == 0`) elegíveis a reajuste (`readjustmentEligible`).

* **[`RentCalculator`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Services/RentCalculator.cs)** *(classe estática)*:
  * **`CalculateCommission(decimal baseAmount, decimal commissionPercentage)`**: calcula comissão arredondada em 2 casas (`AwayFromZero`).
  * **`CalculateSplit(decimal originalAmount, decimal penaltyAmount, decimal interestAmount, decimal discountAmount, decimal commissionPercentage)`**: retorna tupla `(TotalAmount, CommissionAmount, NetOwnerAmount)`.
  * **`CalculateDueDate(int year, int month, int preferredDueDay)`**: retorna `DateOnly` ajustado ao último dia do mês se `preferredDueDay` ultrapassar `DaysInMonth`.
  * **`CalculateOverdueCharges(decimal originalAmount, DateOnly dueDate, DateOnly referenceDate, decimal penaltyPercentage, decimal monthlyInterestPercentage, decimal discountAmount = 0m)`**: retorna tupla `(DaysOverdue, PenaltyAmount, InterestAmount, UpdatedTotalAmount)`.
  * **`GetCalendarVisualStatus(ChargeStatus status, DateOnly dueDate, DateOnly today)`**: retorna `CalendarVisualStatus` (`Paid`, `Overdue`, `DueSoon` ou `Upcoming`).

#### Mappers (`Mappers/`)

* **[`OwnerMapper`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Mappers/OwnerMapper.cs)**:
  * **`ToEntity(this CreateOwnerRequest request)`**: cria `Owner` aplicando `.Trim()` nos campos de texto.
  * **`ToResponse(this Owner owner)`**: projeta `OwnerResponse` contando `Properties` ativos (`PropertiesCount`).
* **[`TenantMapper`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Mappers/TenantMapper.cs)**:
  * **`ToEntity(this CreateTenantRequest request)`**: cria `Tenant` aplicando `.Trim()`.
  * **`ToResponse(this Tenant tenant)`**: projeta `TenantResponse`.
* **[`PropertyMapper`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Mappers/PropertyMapper.cs)**:
  * **`ToEntity(this CreatePropertyRequest request)`**: cria `Property` normalizando `State` para maiúsculas.
  * **`ToResponse(this Property property)`**: projeta `PropertyResponse` incluindo `FullAddress` formatado e `OwnerName`.
* **[`LeaseContractMapper`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Mappers/LeaseContractMapper.cs)**:
  * **`ToEntity(this CreateLeaseContractRequest request)`**: cria `LeaseContract`.
  * **`ToResponse(this LeaseContract contract)`**: projeta `LeaseContractResponse` com endereço formatado, nomes de proprietário/inquilino e resumo das parcelas ordenadas por `DueDate`.
* **[`RentChargeMapper`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Mappers/RentChargeMapper.cs)**:
  * **`ToCalendarItem(this RentCharge charge, DateOnly today)`**: projeta `CalendarChargeItemResponse` calculando `VisualStatus`, `DaysOverdue`, `UpdatedTotalAmount` e `NetOwnerAmount` atualizados em tempo real se a parcela estiver vencida e pendente.
  * **`ToDetailResponse(this RentCharge charge, DateOnly today)`**: projeta `RentChargeDetailResponse` completo (com `OwnerPixKey`, `TenantPhone`, multa/juros sugeridos e `SuggestedUpdatedTotalAmount`).

#### Validadores (`Validators/`)

* **[`DocumentValidator`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Application/Validators/DocumentValidator.cs)** *(classe estática)*:
  * **`IsValidCpfOrCnpj(string? document)`**: verifica se não é vazio, contém apenas dígitos e delega para `IsValidCpf` (11 dígitos) ou `IsValidCnpj` (14 dígitos).
  * **`IsValidCpf(string cpf)`**: rejeita dígitos repetidos e valida os 2 dígitos verificadores (Módulo 11).
  * **`IsValidCnpj(string cnpj)`**: rejeita dígitos repetidos e valida os 2 dígitos verificadores com pesos `[5..2,9..2]` e `[6..2,9..2]`.
* **Classes `AbstractValidator<T>`** *(regras declaradas nos construtores)*:
  * `LoginRequestValidator`: e-mail válido/obrigatório e senha obrigatória.
  * `CreateOwnerRequestValidator` / `UpdateOwnerRequestValidator`: nome (3..150), CPF/CNPJ válido (no Create), e-mail válido, telefone (10..20) e limites de tamanho de campos bancários/Pix/notas.
  * `CreateTenantRequestValidator` / `UpdateTenantRequestValidator`: nome (3..150), CPF/CNPJ válido (no Create), e-mail válido, telefone (10..20) e `AdditionalInfo` (máx. 1000).
  * `CreatePropertyRequestValidator` / `UpdatePropertyRequestValidator`: endereço completo, `State` com 2 letras (`^[A-Za-z]{2}$`), `ZipCode` com 8 dígitos (`^\d{8}$`), `Type` válido no enum, `SuggestedRentAmount > 0` e comissão `0..100`.
  * `CreateLeaseContractRequestValidator`: `PropertyId` e `TenantId` obrigatórios, `EndDate > StartDate` com duração entre 1 e 120 meses, `DueDay` (1..31), `RentAmount > 0`, percentuais `0..100`, caução `>= 0` e `ReadjustmentIndex` válido.
  * `ReadjustContractRequestValidator`: `ReadjustmentPercentage` entre `>-100` e `<= 200`, `Notes` máx. 1000.
  * `PayChargeRequestValidator`: multa/juros `>= 0` quando informados, desconto `>= 0`, `PaymentMethod` obrigatório (máx. 30).

---

### 6.3 Camada `Sensatez.Infra` (EF Core, Seed, Repositórios e Segurança)

#### Banco de Dados & Seed (`Data/`)

* **[`SensatezDbContext`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Data/SensatezDbContext.cs)**:
  * **`OnModelCreating(ModelBuilder modelBuilder)`**: aplica automaticamente todas as configurações `IEntityTypeConfiguration<T>` do assembly (`ApplyConfigurationsFromAssembly`).
* **Configurações Fluent API (`Data/Configurations/*.cs`)**:
  * **`Configure(EntityTypeBuilder<T> builder)`** em `OwnerConfiguration`, `TenantConfiguration`, `PropertyConfiguration`, `LeaseContractConfiguration`, `RentChargeConfiguration` e `UserConfiguration`: define nomes das tabelas (`Owners`, `Tenants`, `Properties`, `LeaseContracts`, `RentCharges`, `Users`), precisão decimal (`(18,2)` para dinheiro e `(5,2)` para percentuais), conversão de enums para `string`, índices únicos (`Document` em Owners/Tenants, `Email` em Users), índice composto `(ReferenceYear, ReferenceMonth, Status)` em `RentCharges` e chaves estrangeiras com `DeleteBehavior.Restrict`.
* **[`DatabaseSeeder`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Data/DatabaseSeeder.cs)**:
  * **`SeedAsync(SensatezDbContext dbContext, IPasswordHasher passwordHasher, IConfiguration configuration)`**: executa `MigrateAsync()`, cria o usuário admin padrão se `Users` estiver vazia (`admin@sensatez.com.br` / `Admin@2026!`) e, se `Owners` estiver vazia, popula uma massa de demonstração realista (5 proprietários, 7 inquilinos, 9 imóveis e 7 contratos cobrindo todos os cenários do dashboard: pago e repassado, pago aguardando repasse, vencendo em 3 dias, inadimplente há 2 meses, aniversário de 12 meses para reajuste, vencendo em 25 dias e contrato rescindido).
  * **`CreateContractWithSchedule(...)`** *(privada)*: monta um `LeaseContract` e gera todas as suas `RentCharge` mensais conforme o `ChargeScenario` desejado.
  * **`BuildValidCpf(string nineDigits)`** *(privada)*: calcula os dois dígitos verificadores de CPF para gerar documentos válidos no seed.

#### Segurança (`Security/`)

* **[`BCryptPasswordHasher`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Security/BCryptPasswordHasher.cs)**:
  * **`Hash(string password)`**: gera hash BCrypt com salt automático.
  * **`Verify(string password, string passwordHash)`**: compara senha em texto puro com o hash armazenado.
* **[`JwtTokenService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Security/JwtTokenService.cs)**:
  * **`GenerateToken(User user)`**: serializa header (`HS256`/`JWT`) e payload (`sub`, `email`, `name`, `iss`, `aud`, `iat`, `exp`), codifica em Base64Url, assina com HMAC-SHA256 e retorna `(Token, ExpiresAt)`.
  * **`ValidateToken(string token)`**: divide em 3 partes, recalcula a assinatura, compara em tempo constante (`CryptographicOperations.FixedTimeEquals`), decodifica o payload, verifica expiração (`exp`) e reconstrói o `ClaimsPrincipal` com `NameIdentifier`, `Email` e `Name`.
  * **`ComputeSignature(string unsignedToken)`** *(privada)*: gera assinatura HMAC-SHA256 com `Jwt:SecretKey`.
  * **`Base64UrlEncode(byte[] bytes)`** / **`Base64UrlDecode(string input)`** *(privadas estáticas)*: conversão Base64 segura para URL (sem `=`, trocando `+`/`/` por `-`/`_`).

#### Repositórios (`Repository/`)

* **[`OwnerRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/OwnerRepository.cs)**:
  * **`AddAsync(Owner owner)`**: adiciona e salva proprietário.
  * **`GetAllAsync(string? search = null, bool onlyActive = true)`**: consulta com `AsNoTracking()` + `Include(Properties)`, filtra ativos e busca por nome/documento/e-mail ordenando por `FullName`.
  * **`GetByIdAsync(Guid id)`**: consulta somente leitura (`AsNoTracking`) com imóveis incluídos.
  * **`GetByIdForUpdateAsync(Guid id)`**: consulta rastreada pelo EF Core para edição.
  * **`ExistsByDocumentAsync(string document)`**: verifica se já existe proprietário com aquele documento.
  * **`HasActivePropertiesOrContractsAsync(Guid ownerId)`**: verifica se há imóveis ativos ou contratos ativos vinculados ao proprietário.
  * **`SaveChangesAsync()`**: persiste alterações rastreadas.
* **[`TenantRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/TenantRepository.cs)**:
  * **`AddAsync(Tenant tenant)`**: adiciona e salva inquilino.
  * **`GetAllAsync(string? search = null, bool onlyActive = true)`**: consulta com filtro de ativo e busca por nome/documento/e-mail.
  * **`GetByIdAsync(Guid id)`** / **`GetByIdForUpdateAsync(Guid id)`**: leitura sem rastreamento vs. leitura rastreada para atualização.
  * **`ExistsByDocumentAsync(string document)`**: verifica duplicidade de CPF/CNPJ.
  * **`HasActiveContractAsync(Guid tenantId)`**: verifica se o inquilino possui contrato `Active`.
  * **`SaveChangesAsync()`**: persiste alterações.
* **[`PropertyRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/PropertyRepository.cs)**:
  * **`AddAsync(Property property)`**: adiciona e salva imóvel.
  * **`GetAllAsync(PropertyStatus? status = null, Guid? ownerId = null, string? search = null)`**: lista imóveis ativos com `Include(Owner)`, filtros opcionais e ordenação por `CreatedAt` decrescente.
  * **`GetByIdAsync(Guid id)`** / **`GetByIdForUpdateAsync(Guid id)`**: busca com `Include(Owner)` (somente leitura vs. rastreada).
  * **`SaveChangesAsync()`**: persiste alterações.
* **[`LeaseContractRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/LeaseContractRepository.cs)**:
  * **`AddAsync(LeaseContract contract)`**: persiste contrato e sua coleção de parcelas.
  * **`HasActiveContractForPropertyAsync(Guid propertyId)`**: verifica se o imóvel já tem contrato `Active`.
  * **`GetByIdWithDetailsAsync(Guid id)`**: carrega contrato sem rastreamento com `Property -> Owner`, `Tenant` e `Charges` ordenadas por `DueDate`.
  * **`GetByIdForUpdateAsync(Guid id)`**: carrega contrato rastreado com `Property -> Owner`, `Tenant` e `Charges` para rescisão ou reajuste.
  * **`GetAllAsync(...)`**: filtra contratos ativos por `status`, `propertyId`, `tenantId` e `expiringWithinDays`.
  * **`SaveChangesAsync()`**: persiste alterações.
* **[`RentChargeRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/RentChargeRepository.cs)**:
  * **`AddRangeAsync(IEnumerable<RentCharge> charges)`**: insere lote de parcelas.
  * **`GetByMonthAsync(int year, int month)`**: busca parcelas ativas não canceladas do mês/ano com joins de Contrato, Imóvel, Proprietário e Inquilino.
  * **`GetByOwnerAndMonthAsync(Guid ownerId, int year, int month)`**: mesmo filtro restrito a um `ownerId`.
  * **`GetOverdueAsync(DateOnly today)`**: busca parcelas `Pending` com `DueDate < today`.
  * **`GetDueSoonAsync(DateOnly today, DateOnly limitDate)`**: busca parcelas `Pending` entre `today` e `limitDate`.
  * **`GetPendingOwnerTransfersAsync()`**: busca parcelas `Paid` com `!IsTransferredToOwner`.
  * **`GetByIdWithDetailsAsync(Guid id)`** / **`GetByIdForUpdateAsync(Guid id)`**: busca parcela individual com todas as navegações (somente leitura vs. rastreada).
  * **`SaveChangesAsync()`**: persiste alterações.
* **[`UserRepository`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/src/Sensatez.Infra/Repository/UserRepository.cs)**:
  * **`GetByEmailAsync(string email)`**: busca usuário normalizando e-mail (`Trim().ToLower()`).
  * **`AnyAsync()`**: verifica se existem usuários cadastrados.
  * **`AddAsync(User user)`**: insere e salva usuário.

---

## 7. Catálogo Completo de Funções — Frontend (Angular 18 / TypeScript)

### 7.1 Inicialização, Roteamento, Guards e Interceptors

* **[`main.ts`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/main.ts)**: chama `bootstrapApplication(AppComponent, appConfig)` para iniciar a aplicação Angular standalone.
* **[`app.config.ts`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/app.config.ts)**: registra `localePt` (`pt-BR`), `provideZoneChangeDetection`, `provideRouter(routes, withComponentInputBinding())`, `provideHttpClient(withInterceptors([jwtInterceptor, problemDetailsInterceptor]))`, `LOCALE_ID` e `provideInfrastructureAdapters()`.
* **[`provideInfrastructureAdapters()`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/di/infrastructure.providers.ts)**: vincula todas as classes abstratas (`AuthPort`, `OwnerPort`, `TenantPort`, `PropertyPort`, `ContractPort`, `ChargePort`, `DashboardPort`, `SessionStoragePort`, `NotificationPort`) às suas implementações concretas.
* **[`authGuard`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/guards/auth.guard.ts)**: função `CanActivateFn` que consulta `authStore.isAuthenticated()`. Se verdadeiro, libera a rota; se falso, redireciona para `/login`.
* **[`jwtInterceptor`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/http/jwt.interceptor.ts)**: função `HttpInterceptorFn` que lê o token via `SessionStoragePort.getToken()` e, caso exista e não seja a rota `/auth/login`, clona a requisição injetando `Authorization: Bearer <token>`.
* **[`problemDetailsInterceptor`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/http/problem-details.interceptor.ts)**: função `HttpInterceptorFn` que intercepta `HttpErrorResponse` e exibe notificações via `NotificationPort`: limpa sessão e redireciona ao `/login` no `401`; junta mensagens de campo no `400`; exibe detalhe no `404`/`409`; avisa "Servidor offline" no status `0` (API desligada).

### 7.2 Camada `Domain` (Validadores e Ports)

#### [`DocumentValidator`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/domain/validators/document.validator.ts)
* **`clean(value)`** *(static)*: remove tudo que não for dígito numérico (`\D`).
* **`isValidCpf(cpf)`** *(static)*: valida CPF de 11 dígitos (Módulo 11 e dígitos não repetidos).
* **`isValidCnpj(cnpj)`** *(static)*: valida CNPJ de 14 dígitos (pesos oficiais e dígitos não repetidos).
* **`isValidCpfOrCnpj(value)`** *(static)*: decide entre CPF ou CNPJ pelo tamanho limpo.
* **`cpfOrCnpjValidator()`** *(static)*: retorna uma `ValidatorFn` compatível com Angular Reactive Forms que devolve `{ invalidDocument: ... }` quando inválido.

### 7.3 Camada `Application` (Signal Stores / Casos de Uso)

* **[`AuthStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/auth/auth.store.ts)**:
  * `isAuthenticated` *(computed)*: retorna `true` se houver usuário com `token` no signal `_user`.
  * **`login(payload, onSuccess?)`**: ativa `loading`, chama `authPort.login`, salva sessão, exibe toast de boas-vindas e executa `onSuccess`.
  * **`logout(onSuccess?)`**: limpa sessão, exibe toast informativo e chama `onSuccess`.
  * **`setSession(session)`**: grava no `SessionStoragePort` e atualiza o signal `_user`.
  * **`clearSession()`**: limpa `SessionStoragePort` e define `_user` como `null`.

* **[`OwnersStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/owners/owners.store.ts)**:
  * **`loadOwners(filters?)`**: busca proprietários via `ownerPort.getAll` e preenche signal `owners`.
  * **`loadStatement(ownerId, year, month)`**: busca extrato mensal do proprietário via `dashboardPort.getOwnerStatement` e atualiza `currentStatement`.
  * **`createOwner(payload, onSuccess?)`**: cria proprietário, exibe toast, recarrega lista e executa callback.
  * **`updateOwner(id, payload, onSuccess?)`**: atualiza proprietário, exibe toast, recarrega lista e executa callback.
  * **`deactivateOwner(id, onSuccess?)`**: inativa proprietário, exibe toast e recarrega lista.

* **[`TenantsStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/tenants/tenants.store.ts)**:
  * **`loadTenants(filters?)`**: carrega inquilinos no signal `tenants`.
  * **`createTenant(payload, onSuccess?)`**: cria inquilino, notifica e recarrega lista.
  * **`updateTenant(id, payload, onSuccess?)`**: atualiza inquilino, notifica e recarrega lista.
  * **`deactivateTenant(id, onSuccess?)`**: inativa inquilino, notifica e recarrega lista.

* **[`PropertiesStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/properties/properties.store.ts)**:
  * **`loadProperties(filters?)`**: carrega imóveis no signal `properties`.
  * **`createProperty(payload, onSuccess?)`**: cria imóvel, notifica e recarrega lista.
  * **`updateProperty(id, payload, onSuccess?)`**: atualiza imóvel, notifica e recarrega lista.
  * **`toggleMaintenance(property)`**: alterna status entre `Maintenance` e `Available` chamando `propertyPort.updateStatus`.

* **[`ContractsStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/contracts/contracts.store.ts)**:
  * **`loadContracts(filters?)`**: carrega lista de contratos no signal `contracts`.
  * **`loadContractDetail(id)`**: busca contrato detalhado (com parcelas) e preenche `selectedContract`.
  * **`createContract(payload, onSuccess?)`**: cria contrato, mostra quantas parcelas foram geradas e recarrega lista.
  * **`readjustContract(id, payload, onSuccess?)`**: aplica reajuste, atualiza `selectedContract` e recarrega lista.
  * **`terminateContract(id, payload, onSuccess?)`**: rescinde contrato, atualiza `selectedContract` e recarrega lista.

* **[`FinancialHubStore`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/application/use-cases/dashboard-hub/financial-hub.store.ts)**:
  * `filteredCalendarItems` *(computed)*: filtra os itens do mês pelo `semaphoreFilter` (`ALL`, `PAID`, `DUE_SOON`, `OVERDUE`, `UPCOMING`, `PENDING_TRANSFER`) e pela busca textual `searchQuery` (endereço, inquilino ou proprietário).
  * `totalAlertsCount` *(computed)*: soma o total de itens nas 5 categorias de alerta retornadas pela API.
  * **`loadAllHubData()`**: usa `forkJoin` para carregar simultaneamente `calendar`, `summary`, `alerts` e `overdue` da competência selecionada.
  * **`changeCompetence(year, month)`**: atualiza `selectedYear`/`selectedMonth` e chama `loadAllHubData()`.
  * **`previousMonth()`** / **`nextMonth()`**: retrocede ou avança um mês (tratando virada de ano) e recarrega dados.
  * **`goToCurrentMonth()`**: volta à competência da data atual do sistema.
  * **`openChargeDrawer(chargeId)`**: abre a gaveta lateral de Raio-X e busca detalhes da cobrança.
  * **`closeChargeDrawer()`**: fecha a gaveta e limpa `selectedChargeDetail`.
  * **`payCharge(chargeId, payload)`**: registra pagamento, atualiza o detalhe exibido, exibe toast e recarrega todos os dados do Hub.
  * **`transferToOwner(chargeId, payload)`**: registra repasse ao proprietário, atualiza detalhe e recarrega o Hub.
  * **`updateNotes(chargeId, notes)`**: salva notas da cobrança, atualiza detalhe e recarrega o Hub.

### 7.4 Camada `Infrastructure` (Adapters HTTP, Storage, Notificações e Tema)

* **HTTP Adapters** (implementam os Ports chamando `HttpClient` contra `environment.apiUrl`):
  * **[`HttpAuthAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-auth.adapter.ts)**: `login(request)`.
  * **[`HttpOwnerAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-owner.adapter.ts)**: `getAll(params?)`, `getById(id)`, `create(request)`, `update(id, request)`, `deactivate(id)`.
  * **[`HttpTenantAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-tenant.adapter.ts)**: `getAll(params?)`, `getById(id)`, `create(request)`, `update(id, request)`, `deactivate(id)`.
  * **[`HttpPropertyAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-property.adapter.ts)**: `getAll(params?)`, `getById(id)`, `create(request)`, `update(id, request)`, `updateStatus(id, request)`.
  * **[`HttpContractAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-contract.adapter.ts)**: `getAll(params?)`, `getById(id)`, `create(request)`, `terminate(id, request)`, `readjust(id, request)`.
  * **[`HttpChargeAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-charge.adapter.ts)**: `getCalendarMonth(year?, month?)`, `getById(id)`, `pay(id, request)`, `transferToOwner(id, request)`, `getOverdue()`, `updateNotes(id, request)`.
  * **[`HttpDashboardAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/http/http-dashboard.adapter.ts)**: `getMonthlySummary(year?, month?)`, `getOwnerStatement(ownerId, year?, month?)`, `getAlerts()`.
* **[`LocalStorageSessionAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/storage/local-storage-session.adapter.ts)**:
  * **`saveSession(session)`**: salva JSON na chave `'sensatez_auth_session'`.
  * **`getSession()`**: lê e faz parse do JSON; se expirado (`expiresAt <= Date.now()`) ou corrompido, limpa e retorna `null`.
  * **`getToken()`**: retorna apenas `token` da sessão atual.
  * **`clear()`**: remove a chave do `localStorage`.
* **[`ToastNotificationAdapter`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/adapters/notification/toast-notification.adapter.ts)**:
  * **`success`**, **`error`**, **`warning`**, **`info`**: delegam para os métodos equivalentes de `ToastService`.
* **[`ThemeService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/infrastructure/storage/theme.service.ts)**:
  * **`constructor()`**: aplica o tema inicial no `<html>`.
  * **`toggleTheme()`**: alterna `isDark` entre Dark/Light, salva em `localStorage` (`'sensatez_theme_mode'`) e aplica classe CSS.
  * **`resolveInitialTheme()`** *(privada)*: lê `localStorage` (padrão é `true` = Dark Mode).
  * **`applyTheme(dark)`** *(privada)*: adiciona ou remove a classe `'dark'` em `document.documentElement`.

### 7.5 Camada `Presentation` (Serviços de UI, Pipes, Layout, Páginas e Componentes)

#### Serviços & Pipes

* **[`ToastService`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/shared/services/toast.service.ts)**:
  * **`success(message, title?)`**, **`error(message, title?)`**, **`warning(message, title?)`**, **`info(message, title?)`**: criam toasts tipados.
  * **`dismiss(id)`**: remove o toast pelo ID.
  * **`push(toast)`** *(privada)*: gera ID único, adiciona ao signal `_toasts` e agenda remoção automática após `5500ms`.
* **Pipes de Formatação (`presentation/pipes/`)**:
  * **[`CepBrPipe.transform(value)`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pipes/cep-br.pipe.ts)**: formata 8 dígitos em `00000-000`.
  * **[`CpfCnpjPipe.transform(value)`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pipes/cpf-cnpj.pipe.ts)**: formata 11 dígitos em CPF (`000.000.000-00`) ou 14 dígitos em CNPJ (`00.000.000/0000-00`).
  * **[`PhoneBrPipe.transform(value)`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pipes/phone-br.pipe.ts)**: formata 11 dígitos em `(00) 00000-0000` ou 10 dígitos em `(00) 0000-0000`.

#### Layout e Páginas

* **[`MainShellComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/layout/main-shell.component.ts)** *(moldura fixa com menu lateral + topbar)*:
  * **`ngOnInit()`**: se `hubStore.summaryData()` estiver vazio, carrega os dados do Hub (para exibir o contador de alertas e inadimplência já no menu).
  * **`overdueCount()`**: retorna quantidade de cobranças em atraso para o badge do menu.
  * **`isRouteActive(pathPrefix)`**: verifica se a URL atual começa com o prefixo informado.
  * **`onQuickSearch(term)`**: atualiza `hubStore.searchQuery` e redireciona para `/painel` se estiver em outra página.
  * **`navigateToHubTab(tab)`**: seleciona a aba desejada do Hub, fecha o menu mobile e navega para `/painel`.
  * **`closeMobileMenu()`**: fecha o drawer de menu mobile.
  * **`logout()`**: fecha menu mobile, chama `authStore.logout` e redireciona para `/login`.

* **[`LoginPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/login/login.page.ts)**:
  * **`fillAdminCredentials()`**: preenche o formulário com o e-mail e senha do seed admin para facilitar acesso rápido.
  * **`onSubmit()`**: marca campos se inválido ou envia credenciais para `authStore.login(...)`, navegando para `/painel` no sucesso.

* **[`FinancialHubPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/financial-hub/financial-hub.page.ts)**:
  * Computeds: `monthName`, `receivedPercentage`, `occupancyRate`, `hubTabs`, `semaphoreTabs`, `overdueStripItems`, `calendarGridCells` (monta matriz de dias do mês com células vazias antes do dia 1), `activeCalendarDay`, `selectedDayCharges`.
  * **`ngOnInit()`**: chama `hubStore.loadAllHubData()`.
  * **`selectCalendarDay(dayNumber)`**: seleciona o dia clicado na grade mensal.
  * **`onHubTabChange(tabId)`**: altera a aba principal do Hub (`AGENDA`, `CALENDAR_GRID`, `OVERDUE`, `EXECUTIVE`).
  * **`onSemaphoreFilterChange(filterId)`**: altera o filtro do semáforo na aba Agenda.

* **[`ChargeXrayDrawerComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/financial-hub/drawers/charge-xray-drawer.component.ts)**:
  * **`constructor()`**: registra um `effect()` que observa `hubStore.selectedChargeDetail()` e preenche automaticamente `quickNotes` e `payForm` sempre que uma cobrança é aberta.
  * **`buildWhatsAppMessage(detail)`**: monta texto pronto de cobrança em português com referência, endereço, vencimento e valor atualizado.
  * **`submitPayment(chargeId)`**: lê `payForm` e aciona `hubStore.payCharge(...)`.
  * **`submitTransfer(chargeId)`**: aciona `hubStore.transferToOwner(...)` com data atual e `transferNotes`.
  * **`saveNotes(chargeId)`**: aciona `hubStore.updateNotes(...)` com `quickNotes`.

* **[`PropertiesPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/properties/properties.page.ts)**:
  * Computeds: `filteredProperties`, `statusTabs`, `summaryStripItems`.
  * **`ngOnInit()`**: carrega imóveis e proprietários ativos; lê query param `ownerId` caso o usuário tenha vindo da tela de Proprietários.
  * **`onTabChange(tab)`** / **`onOwnerFilterChange(ownerId)`** / **`clearFilters()`**: controlam os filtros locais.
  * **`openCreateModal()`**: limpa o formulário, pré-seleciona proprietário e gera código automático (`IMO-00X`).
  * **`openEditModal(prop)`**: carrega dados do imóvel no formulário.
  * **`saveProperty()`**: valida `propertyForm` e chama `createProperty` ou `updateProperty` na `PropertiesStore`.
  * **`goToCreateContract(prop)`**: navega para `/contratos?newPropertyId=<id>` para locar o imóvel diretamente.
  * **`exportCsv()`**: gera e baixa arquivo `carteira-imoveis-sensatez.csv` a partir da lista filtrada.

* **[`ContractsPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/contracts/contracts.page.ts)**:
  * Computeds: `availableProperties`, `filteredContracts`, `contractTabs`, `summaryStripItems`.
  * **`ngOnInit()`**: carrega contratos, imóveis e inquilinos ativos; calcula duração inicial de 12 meses; escuta query params `newPropertyId` (abre modal de novo contrato) e `readjustContractId` (abre drawer com caixa de reajuste).
  * **`toggleExpiring45d(checked)`**: recarrega contratos filtrando vencimentos nos próximos 45 dias.
  * **`openNewContractModal(preselectedPropertyId?)`**: prepara o modal de criação e aplica valores sugeridos se houver imóvel pré-selecionado.
  * **`onPropertySelected()`**: preenche automaticamente `rentAmount`, `commissionPercentage` e `securityDepositAmount` (3× o aluguel) com base no imóvel escolhido.
  * **`applyDurationMonths(months)`**: calcula `endDate` somando N meses menos 1 dia a `startDate`.
  * **`submitNewContract()`**: envia criação para `contractsStore.createContract` e atualiza a lista de imóveis.
  * **`openContractDetailDrawer(id)`**: abre o drawer lateral e busca detalhes completos com cronograma de parcelas.
  * **`confirmReadjust(id)`**: envia reajuste anual para `contractsStore.readjustContract`.
  * **`confirmTerminate(id)`**: envia rescisão para `contractsStore.terminateContract` e atualiza imóveis.

* **[`OwnersPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/owners/owners.page.ts)**:
  * Computeds: `filteredOwners`, `ownerTabs`, `summaryStripItems`.
  * **`ngOnInit()`**: carrega todos os proprietários (`onlyActive: false`).
  * **`onTabChange(tab)`**: alterna entre abas `ACTIVE` e `ALL`.
  * **`openCreateModal()`** / **`openEditModal(owner)`**: abrem o modal em modo criação ou edição.
  * **`saveOwner()`**: limpa máscaras de telefone/documento e chama `createOwner` ou `updateOwner`.
  * **`goToOwnerProperties(ownerId)`**: navega para `/imoveis?ownerId=<id>`.
  * **`openStatementModal(owner)`**: abre o modal de extrato do proprietário e carrega a competência selecionada.
  * **`reloadStatement()`**: recarrega o extrato para `statementYear`/`statementMonth`.
  * **`printStatement()`**: aciona `window.print()` (integrado com `styles/_print.scss`).

* **[`TenantsPageComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/pages/tenants/tenants.page.ts)**:
  * Computeds: `filteredTenants`, `tenantTabs`.
  * **`ngOnInit()`**: carrega todos os inquilinos (`onlyActive: false`).
  * **`openCreateModal()`** / **`openEditModal(tenant)`**: preparam formulário de criação ou edição.
  * **`saveTenant()`**: valida formulário, limpa máscaras e chama `createTenant` ou `updateTenant`.
  * **`openHistoryDrawer(tenant)`**: abre drawer lateral e carrega contratos vinculados àquele `tenantId`.

#### Componentes Reutilizáveis (`presentation/shared/components/`)

* **[`PixCopyButtonComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/shared/components/pix-copy-button/pix-copy-button.component.ts)**:
  * **`copy(event)`**: interrompe propagação do clique, copia `pixKey()` para a área de transferência (`navigator.clipboard`), marca `copied = true` por 2 segundos e exibe toast informativo.
* **[`WhatsappButtonComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/shared/components/whatsapp-button/whatsapp-button.component.ts)**:
  * **`openWhatsApp(event)`**: limpa dígitos do telefone, prefixa `+55` se necessário, codifica `message()` na query string e abre `https://wa.me/...` em nova aba.
* **[`StatusBadgeComponent`](file:///c:/Users/isaac/Documents/02-Projetos/Sensatez/sensatez-ui/src/app/presentation/shared/components/status-badge/status-badge.component.ts)**:
  * `meta` *(computed)*: consulta os dicionários em `domain-enums.ts` (`PROPERTY_STATUS_META`, `CONTRACT_STATUS_META`, `CALENDAR_VISUAL_STATUS_META`, etc.) para devolver label, cor do ponto e classes CSS do badge.
* **Componentes Puramente Declarativos (Inputs/Outputs via Signals)**: `ChargeAgendaCardComponent`, `KpiMetricCardComponent`, `PillTabsComponent`, `StatusSummaryStripComponent`, `ToastContainerComponent`, `UnderlineTabsComponent`.

---

## 8. Banco de Dados, Startup e Pontos de Atenção Atuais

### Como Rodar Localmente

1. **Subir o Banco PostgreSQL + pgAdmin**:
   ```bash
   docker compose up -d
   ```
2. **Rodar a API (.NET 10)** — aplica migrations + seed automático ao iniciar:
   ```bash
   dotnet run --project src/Sensatez.Api/Sensatez.Api.csproj
   ```
   - Documentação interativa Scalar (em Development): `http://localhost:5114/scalar/v1`
   - Login padrão do seed: `admin@sensatez.com.br` / `Admin@2026!`
3. **Rodar o Frontend (Angular 18)**:
   ```bash
   cd sensatez-ui
   npm install
   npm start
   ```
   - Aplicação acessível em: `http://localhost:4200`

### Pontos de Atenção Importantes e Segurança

1. **Autorização nos Controllers do Backend**:
   - Todas as rotas de negócio (`OwnersController`, `TenantsController`, `PropertiesController`, `ContractsController`, `ChargesController`, `DashboardController`) estão protegidas com `[Authorize]`.
   - Há uma política global `FallbackPolicy` em `Program.cs` (`RequireAuthenticatedUser()`), garantindo que novas rotas criadas exijam autenticação por padrão.
   - O endpoint `POST /api/auth/login` é o único com `[AllowAnonymous]` e possui `[EnableRateLimiting("login")]` (máximo de 5 requisições por minuto por IP para evitar ataques de força bruta).
2. **Perfis de Usuário (Roles / RBAC)**:
   - **Atualmente o sistema NÃO possui diferenciação de perfis (ex.: Administrador vs. Operador/Usuário Comum)**.
   - Qualquer usuário autenticado no sistema tem permissão total para criar, editar, listar e dar baixa em cobranças. Caso deseje restringir ações no futuro (ex.: apenas Admin pode rescindir contratos ou inativar proprietários), será necessário adicionar um campo `Role` na entidade `User` e claims de Role no token JWT.
3. **Acesso de Produção no Frontend (`environment.ts`)**:
   - Tanto `environment.ts` quanto `environment.development.ts` apontam para `http://localhost:5114/api`. Ao publicar em servidor real, ajuste `environment.ts` com a URL pública de produção da API (ou use o proxy reverso do Nginx).
4. **Variáveis de Ambiente em Produção**:
   - No deploy, configure as variáveis de ambiente `Jwt__SecretKey` (mínimo de 32 bytes aleatórios) e `ConnectionStrings__DefaultConnection` no servidor, sem versionar senhas no Git.

