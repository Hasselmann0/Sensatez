# 🏛️ Especificação Técnica Completa, Design System & Roadmap — Sensatez Frontend MVP (Angular + Clean Architecture + CQRS)

> **Objetivo deste documento:** Servir como **Especificação Mestre Definitiva (Single Source of Truth)** para o Agente Desenvolvedor construir o **Frontend em Angular (v18/19+ Standalone + Signals)** do sistema **Sensatez Administração Imobiliária**.  
> Este documento consolida **100% das informações do [GUIA_FRONTEND_MVP.md](GUIA_FRONTEND_MVP.md)**, as **diretrizes arquiteturais de Clean Architecture + CQRS**, a **tradução e adaptação imobiliária dos 3 prints de referência enviados pelo cliente** e o **Roadmap passo a passo de implementação**.

---

## 📌 1. Diretrizes Mandatórias do Cliente (Regras de Ouro do Projeto)

O Agente Desenvolvedor **DEVE** seguir rigorosamente estas premissas definidas pelo cliente:

1. **Framework & Arquitetura:**
   - **Angular (v18+ / v19+)** utilizando **Standalone Components**, **Signals** para reatividade fina, **Reactive Forms** e **TailwindCSS** (ou SCSS modular com Design Tokens).
   - **Clean Architecture Estrita** dividida em 4 camadas (`domain`, `application`, `infrastructure`, `presentation`).
   - **Padrão CQRS (Command Query Responsibility Segregation)** na camada `application`: separação absoluta entre operações de leitura (**Queries**, que nunca mutam estado e alimentam *Signals* de leitura) e operações de escrita (**Commands**, que validam intenções de negócio, acionam a API, exibem *Toasts* e invalidam/atualizam o estado relevante).
2. **Tradução Integral para Português (PT-BR) & Adaptação para Temática Imobiliária:**
   - Alguns prints de referência estão em inglês e voltados para gestão genérica de tarefas/cobranças. **Todos os textos, labels, placeholders, badges, colunas e mensagens devem ser traduzidos para Português do Brasil (PT-BR)** e adaptados ao domínio de **Administração de Locações Imobiliárias** (Aluguéis, Imóveis, Proprietários, Inquilinos, Contratos, Caução, Reajuste IGP-M/IPCA, Repasse via Pix, Comissão da Imobiliária e Inadimplência).
3. **Consolidação das Telas 2, 3 e 4 dentro da Tela Principal (Baseada no Anexo 2):**
   - A **Tela Principal (`/painel` ou `/calendario`)** segue a estrutura visual do **Anexo 2** (Sidebar à esquerda + Abas em *pills* no topo + Faixa de KPI Cards + Coluna central de agenda/cards + Coluna direita de alertas rápidos).
   - **As Telas 2 (Calendário Financeiro Mensal), 3 (Dashboard Executivo & Central de Alertas) e 4 (Painel de Inadimplência & Cobrança) convivem integradas dentro desta Tela Principal**, alternáveis de forma instantânea pelas abas superiores (*pills*) e atalhos da Sidebar, sem recarregar o layout!
4. **Padrão Visual de Gestão e Carteira de Imóveis (Baseado no Anexo 3 — `tela_gestao`):**
   - O **Anexo 3** é a referência direta para a **Tela 6 (Carteira de Imóveis — `/imoveis`)** e define o **template padrão reutilizável** para as demais telas de listagem e gestão: **Tela 5 (Contratos — `/contratos`)**, **Tela 7 (Proprietários & Repasses — `/proprietarios`)**, **Tela 8 (Inquilinos — `/inquilinos`)** e a visão tabular de **Inadimplência (Tela 4)**.
5. **Reutilização Máxima & Código Limpo (Clean Code / DRY / SOLID):**
   - Nunca duplicar marcação HTML/CSS de tabelas, faixas de resumo financeiro, badges de status, abas ou modais. Criar componentes genéricos fortemente tipados em `presentation/shared/components/` e reutilizá-los em todas as telas.
6. **Suporte a Tema Escuro (Dark Mode Premium) & Tema Claro (Light Mode Executivo):**
   - Os **Anexos 1 e 2** apresentam estética **Dark Mode Premium** (tons de grafite escuro `#0E0E11` / `#16161A` com detalhes em dourado/bronze `#D4A872` e badges vibrantes), enquanto o **Anexo 3** apresenta estética **Light Mode Limpa** (fundo claro `#F8FAFC` / `#FFFFFF` com botões em tom marrom/bronze escuro `#5C3A21`).
   - O sistema deve implementar variáveis CSS (Design Tokens) suportando **Dark Mode e Light Mode** (com botão de alternância Sol/Lua já visível no canto superior direito do **Anexo 1** e na Topbar/Sidebar), além de garantir estilo de impressão limpo (`@media print`) para o **Extrato Mensal do Proprietário**.

---

## 🖼️ 2. Análise Visual dos Prints de Referência, Tradução (EN → PT-BR) e Adaptação Imobiliária

As imagens originais de referência encontram-se salvas no repositório em:
- [docs/prints/anexo1_tela_login.jpg](docs/prints/anexo1_tela_login.jpg) — **Referência da Tela 1 (Login)**
- [docs/prints/anexo2_tela_principal_hub.jpg](docs/prints/anexo2_tela_principal_hub.jpg) — **Referência da Tela Principal (Unificando Telas 2, 3 e 4)**
- [docs/prints/anexo3_tela_gestao_imoveis.jpg](docs/prints/anexo3_tela_gestao_imoveis.jpg) — **Referência da Tela 6 (Carteira de Imóveis) e Telas de Gestão (5, 7 e 8)**

---

### 🔐 2.1. Anexo 1 — Tela de Login (`/login`)

![Referência Anexo 1 - Tela de Login](docs/prints/anexo1_tela_login.jpg)

#### Diretrizes Visuais e Estrutura do Anexo 1:
- **Layout Split-Screen / Card Vertical Destacado:**
  - **Fundo / Lado Esquerdo:** Imagem arquitetônica escura e sofisticada remetendo ao mercado imobiliário de alto padrão (edifícios contemporâneos / plantas arquitetônicas em baixo contraste escuro com iluminação âmbar/dourada sutil).
  - **Card de Autenticação (Lado Direito / Centralizado em telas menores):**
    - Superfície escura (`#121215`) com borda fina translúcida dourada (`1px solid rgba(212, 168, 114, 0.22)`), cantos arredondados (`border-radius: 20px`) e sombra profunda.
    - **Canto Superior Direito do Card:** Botão circular com ícone de Sol/Lua (`ThemeToggleComponent`) para alternar entre tema escuro e claro.
    - **Identidade Visual no Topo:** Ícone geométrico minimalista em linhas douradas (`#D4A872`) representando um edifício/cubo arquitetônico + marca **Sensatez Administração Imobiliária**.
    - **Botão Principal:** Gradiente metálico dourado/bronze (`linear-gradient(90deg, #D9B07E 0%, #B8874D 100%)`) com texto escuro em negrito e seta à direita (`→`).

#### Tabela de Tradução e Adaptação Imobiliária (Anexo 1):

| Elemento Original no Print (Inglês) | Tradução e Adaptação no Sensatez (PT-BR) | Comportamento Técnico no MVP |
| :--- | :--- | :--- |
| Ícone de Cubo Dourado | Logo Geométrico **Sensatez Imobiliária** | SVG vetorial em tom dourado/bronze (`#D4A872`) |
| `"Welcome back"` | **`"Bem-vindo de volta"`** (Subtítulo: *"Acesse o painel de gestão de locações e repasses"*) | Título principal do card (`h1`) |
| `"Email address"` / `"you@example.com"` | **`"E-mail corporativo"`** / Placeholder: **`"admin@sensatez.com.br"`** | `FormControl` com `Validators.required` e `Validators.email` + ícone de envelope |
| `"Password"` / `"Enter your password"` | **`"Senha de acesso"`** / Placeholder: **`"Digite sua senha"`** | `FormControl` com `Validators.required` + ícone de cadeado + botão olho (mostrar/ocultar senha) |
| `"Forgot password?"` | **`"Esqueceu a senha?"`** | Exibe tooltip/modal informativo: *"Solicite a redefinição ao administrador do sistema."* |
| `"Login →"` | **`"Entrar no Sistema →"`** | Dispara `LoginCommand` (`POST /api/auth/login`), exibe spinner durante o envio |
| `"or continue with Google / GitHub"` / `"Don't have an account? Sign up"` | **Rodapé Corporativo Sensatez:** *"🔒 Ambiente seguro — Acesso exclusivo para operadores autorizados."* *(Mais botão opcional "Preencher Credenciais Demo" em ambiente de desenvolvimento)* | No MVP o acesso é corporativo fechado via JWT (`admin@sensatez.com.br` / `Admin@2026!`), sem login social aberto |

---

### 🧭 2.2. Anexo 2 — Tela Principal Consolidada (`/painel` — Unificando Telas 2, 3 e 4)

![Referência Anexo 2 - Tela Principal Consolidada](docs/prints/anexo2_tela_principal_hub.jpg)

#### Como as Telas 2, 3 e 4 se Unificam na Estrutura do Anexo 2:
Conforme determinação do cliente, **a Tela Principal adota a arquitetura estrutural do Anexo 2** e concentra dentro dela as **Telas 2 (Calendário Financeiro), 3 (Dashboard Executivo & Central de Alertas) e 4 (Painel de Inadimplência)** através das **Abas Superiores em formato Pill (`Overview | Team | Projects | Insights` no print)**:

```mermaid
flowchart TD
    subgraph Hub["🏠 TELA PRINCIPAL (/painel) — Estrutura do Anexo 2"]
        TopHeader["Cabeçalho: 'Central Financeira & Operacional' + Seletor de Mês/Ano (< Novembro 2026 >)"]
        PillTabs["Abas Superiores (Pills): [1. Agenda & Calendário (Tela 2)] | [2. Grade Mensal (Tela 2)] | [3. Inadimplência & Cobrança (Tela 4)] | [4. Indicadores & Ocupação (Tela 3)]"]
        KpiRow["Faixa Superior de 4/5 KPI Cards (Estilo Anexo 2: Valor Grande + Badge % + Mini-Gráfico)"]
        
        subgraph MainGrid["Corpo Principal em 2 Colunas Assimétricas (70% / 30%)"]
            LeftCol["Coluna Principal (70% - Estilo 'My day' do Anexo 2):\n• Filtros do Semáforo (Todos, Pagos, Vence em 5d, Atrasados, Repasse Pendente)\n• Lista de Cards Largos de Aluguéis do Mês (ou Grade / Tabela de Inadimplência conforme aba ativa)"]
            RightCol["Coluna Direita (30% - Estilo 'Team capacity / Recent mentions' do Anexo 2):\n• Bloco 1: Repasses Pendentes aos Proprietários & Vencendo em 5 Dias\n• Bloco 2: Alertas de Contratos (Vencendo em 45d & Aniversário de Reajuste Anual)"]
        end
    end
    TopHeader --> PillTabs --> KpiRow --> MainGrid
```

#### Tabela de Tradução e Adaptação Imobiliária (Anexo 2):

| Área no Print | Texto / Componente Original (Inglês) | Tradução e Adaptação para Imobiliária Sensatez (PT-BR) | Fonte de Dados na API (.NET 10) |
| :--- | :--- | :--- | :--- |
| **Sidebar (Topo)** | `"Search... ⌘F"` | **`"Buscar imóvel, inquilino, contrato... (Ctrl+K)"`** | Filtro rápido global / navegação |
| **Sidebar (Grupo 1)** | `"Focus"` / `"Dashboard"` / `"Tasks"` / `"Schedule"` | **`"Painel Principal"`** (Ativo) / **`"Calendário Mensal"`** / **`"Contratos de Locação"`** / **`"Carteira de Imóveis"`** | Rotas principais do Angular Router |
| **Sidebar (Grupo 2)** | `"Inbox (6)"` / `"Analytics"` / `"More"` | **`"Inadimplência"`** *(com badge vermelha mostrando `overdueChargesCount`)* / **`"Proprietários & Repasses"`** / **`"Inquilinos"`** | Badge alimentada por `GET /api/dashboard/alerts` |
| **Sidebar (Rodapé)** | `"My team"` + Avatares com barrinhas coloridas | **`"Ocupação da Carteira"`** (Mini-resumo: 🔵 Locados, 🟢 Disponíveis, 🟠 Manutenção) + **Card do Usuário Logado (`fullName` + Botão Sair)** | `GET /api/dashboard/summary` + `AuthStore` |
| **Título da Tela** | `"Dashboard"` | **`"Central Financeira & Operacional"`** + Seletor `< Novembro 2026 >` à direita | Competência selecionada (`year`, `month`) |
| **Abas (Pills)** | `"Overview"` \| `"Team"` \| `"Projects"` \| `"Insights"` | **`"Agenda do Mês"`** (Tela 2 Lista) \| **`"Grade do Calendário"`** (Tela 2 Grade) \| **`"Inadimplência"`** (Tela 4) \| **`"Visão Executiva"`** (Tela 3 Gráficos) | Comuta a visão ativa dentro da Tela Principal |
| **KPI Card 1** | `"Tasks completed"` (`158` / `+3.2%` + barra) | **`"Receita Recebida no Mês"`** (`R$ 18.000,00` de `R$ 25.000,00` previstos + badge `% recebido` + mini-gráfico de barras) | `totalReceivedRent` / `totalExpectedRent` |
| **KPI Card 2** | `"Completion rate"` (`89%` / `+6.5%` + linha) | **`"Comissão da Imobiliária"`** (`R$ 1.800,00` realizada de `R$ 2.500,00` prevista + sparkline) | `realizedCommission` / `expectedCommission` |
| **KPI Card 3** | `"Pending reviews"` (`7` + avatares) | **`"Repasses Pendentes (Pix)"`** (`R$ 4.500,00` aguardando transferência aos proprietários + contagem de repasses) | `netOwnerPendingTransfer` + `pendingOwnerTransfers.length` |
| **KPI Card 4** | `"Overdue"` (`2`) | **`"Total em Atraso"`** (`R$ 2.558,33` no mês / `R$ 5.145,00` acumulado + badge vermelha com qtd de parcelas vencidas) | `totalOverdueRentInMonth` / `totalAccumulatedOverdueRent` |
| **Coluna Central** | `"My day"` + botão `"View all"` | **`"Aluguéis da Competência"`** + Filtros do Semáforo (`Todos`, `🟢 Pagos`, `🟡 Vence em 5d`, `🔴 Atrasados`, `⚪ A Vencer`, `🤝 Repasse Pendente`) | `GET /api/charges/calendar?year=Y&month=M` |
| **Cards da Lista Central** | Card com badge `"In 2h 16m"`, título da task, tags `"High"`, `"In Progress"`, `"LumenForge"` | **Card de Cobrança de Aluguel (`<app-charge-agenda-card>`):**<br>• Pill superior: `🕒 Vencimento: 10/11/2026` (ou `🔴 10 dias em atraso`) + Valor `R$ 2.500,00` à direita<br>• Título: **Endereço do Imóvel (`propertyAddress`)** — Inquilino: **`tenantName`**<br>• Tags inferiores: Badge do Semáforo (`🟢 Pago` / `🟡 Vence em Breve` / `🔴 Atrasado` / `⚪ A Vencer`) + Badge de Repasse (`🤝 Repasse Pendente` ou `✅ Repassado`) + Tag `👤 Prop: Carlos Eduardo (Líq: R$ 2.250,00)` | Item de `CalendarMonthResponse.items`. Clicar abre o **Drawer de Raio-X da Cobrança (`GET /api/charges/{id}`)** |
| **Coluna Direita (Topo)** | `"Team capacity"` (Lista com avatares e bolinha verde) | **`"Repasses Pendentes & Vencimentos"`** (`pendingOwnerTransfers` + `dueSoonCharges`): Lista de proprietários aguardando Pix de aluguel já pago pelo inquilino (com botão rápido `"Repassar"`), seguido dos aluguéis vencendo em até 5 dias | `GET /api/dashboard/alerts` (`pendingOwnerTransfers`, `dueSoonCharges`) |
| **Coluna Direita (Base)** | `"Recent mentions"` (Lista de mensagens com `@nome`) | **`"Alertas de Contratos (Renovação & Reajuste)"`** (`expiringContracts` + `readjustmentEligibleContracts`): Contratos vencendo em 45 dias e contratos em mês de aniversário (12/24/36m) com botão rápido **`"Reajustar"`** ou **`"Ver Contrato"`** | `GET /api/dashboard/alerts` (`expiringContracts`, `readjustmentEligibleContracts`) |

---

### 🏠 2.3. Anexo 3 (`tela_gestao`) — Tela 6: Carteira de Imóveis (`/imoveis`) e Padrão para Telas 5, 7 e 8

![Referência Anexo 3 - Tela de Gestão e Carteira de Imóveis](docs/prints/anexo3_tela_gestao_imoveis.jpg)

#### Diretrizes Visuais e Estrutura do Anexo 3:
O **Anexo 3** (que no print ilustra uma tela de *"Gestão de cobranças"*) foi escolhido pelo cliente como o **molde exato para a Tela 6 (Carteira de Imóveis — `/imoveis`)** e como **arquitetura de componente reutilizável (`<app-management-page-layout>`)** para todas as telas cadastrais/operacionais em tabela (**Contratos**, **Proprietários**, **Inquilinos** e **Inadimplência**).

Veja como cada elemento visual do **Anexo 3** é adaptado para a **Tela 6 — Carteira de Imóveis (`/imoveis`)**:

| Elemento Visual no Anexo 3 | Adaptação na Tela 6: Carteira de Imóveis (`/imoveis`) | Reutilização nas Telas 5 (Contratos), 7 (Proprietários) e 8 (Inquilinos) |
| :--- | :--- | :--- |
| **Título Superior Esquerdo:** `"Gestão de cobranças"` | **`"Carteira de Imóveis"`** | • Tela 5: **`"Gestão de Contratos de Locação"`**<br>• Tela 7: **`"Proprietários & Repasses"`**<br>• Tela 8: **`"Cadastro de Inquilinos"`** |
| **Botão Primário Canto Superior Direito:** `"Nova cobrança"` (marrom/bronze) | **`"+ Novo Imóvel"`** (abre modal de cadastro `POST /api/properties`) | • Tela 5: **`"+ Novo Contrato"`**<br>• Tela 7: **`"+ Novo Proprietário"`**<br>• Tela 8: **`"+ Novo Inquilino"`** |
| **Abas com Sublinhado (`Underline Tabs`):** `"Todas \| Simples \| Parceladas \| Recorrentes"` | **`"Todos"`** \| **`"Disponíveis"`** \| **`"Alugados"`** \| **`"Em Manutenção"`** (filtra por `PropertyStatus`) | • Tela 5: **`"Todos"`** \| **`"Vigentes"`** \| **`"Vencendo em 45 dias"`** \| **`"Encerrados"`**<br>• Tela 7 e 8: **`"Ativos"`** \| **`"Todos (Incluindo Inativos)"`** |
| **Subtítulo Descritivo:** `"Acompanhe o andamento de todos os tipos de cobranças."` | **`"Gerencie os imóveis administrados, disponibilidade, valores sugeridos e vínculo com proprietários."`** | Subtítulo contextualizado para cada módulo |
| **Barra de Busca + Pills de Filtro à Direita:** `"🔍 Pesquisar"` + `"Filtros ▽"` + `"Emissão: Últimos 30 dias"` + `"Arquivadas: Não"` | • Input: **`"🔍 Pesquisar por código (IMO-001), rua, bairro ou cidade..."`** (`search`)<br>• Pills direitas: **`"Filtros ▽"`**, **`"Proprietário: Todos"`** (`ownerId`), **`"Tipo: Todos"`** (`PropertyType`) | Busca reativa com `debounceTime(300)` + Pills de filtro rápido |
| **Faixa Horizontal de Indicadores com Bolinhas Coloridas (`Status Strip`):** `"🟢 Recebido R$ 7.482,82 \| 🔵 A receber R$ 5.200,00 \| 🟡 Atrasado..."` | **Faixa de Resumo da Carteira (calculada sobre os imóveis):**<br>• ⚪ **Total na Carteira:** `X imóveis`<br>• 🟢 **Disponíveis:** `X imóveis` (`R$ Y` potencial)<br>• 🔵 **Alugados:** `X imóveis` (`R$ Y` locados)<br>• 🟠 **Em Manutenção:** `X imóveis`<br>• 🏢 **Comissão Média:** `10,0%` | • Na Tela 5 (Contratos): Vigentes, Vencendo em 45d, Receita Contratada, Cauções.<br>• Na Tela 4 (Inadimplência): Original Vencido, Total Corrigido c/ Multa+Juros, Parcelas Vencidas, Contratos Inadimplentes. |
| **Barra Auxiliar:** Botão `"Exportar relatório ↓"` + Contador à direita `"Total de recebidos no mês: 3 boletos"` | • Botão **`"Exportar carteira (CSV/PDF) ↓"`** + Alternador **Tabela / Cards**<br>• Contador à direita: **`"Total listado: X imóveis"`** | Na Tela 7 (Proprietários): Botão **`"Extrato Mensal de Repasse 📄"`** |
| **Tabela de Dados (`DataTable`):**<br>Colunas no print: `Cliente (Nome + CPF)`, `Cód. de controle`, `Cobrança`, `Emissão`, `Vencimento`, `Valor`, `Status (Badge + data)`, `Ações (⋮)` | **Colunas da Tabela de Imóveis:**<br>1. **Imóvel / Endereço:** Ícone do tipo de imóvel à esquerda + **`fullAddress`** em negrito + Subtexto cinza: `Cód: IMO-001 • Complemento`<br>2. **Proprietário:** **`ownerName`** (clicável para filtrar/ver proprietário)<br>3. **Tipo:** Badge sutil (`Casa`, `Apartamento`, `Sala Comercial`, `Galpão`, `Terreno`)<br>4. **Comissão Padrão:** `10,00%`<br>5. **Aluguel Sugerido:** **`R$ 2.500,00`** em negrito<br>6. **Status:** Badge preenchida igual ao print:<br>   - 🟢 `Disponível` (verde)<br>   - 🔵 `Alugado` (azul)<br>   - 🟠 `Em Manutenção` (laranja)<br>7. **Ações (`⋮` Menu Dropdown + Botão Rápido):**<br>   - **`📝 Criar Contrato (Alugar)`** *(se `Available`)*<br>   - **`🔧 Colocar/Tirar de Manutenção`** (`PATCH /api/properties/{id}/status`)<br>   - **`✏️ Editar Imóvel`** (`PUT /api/properties/{id}`) | Mesma estrutura visual de tabela com ícone à esquerda, linha dupla (título em negrito + documento/detalhe cinza embaixo), badges de status e menu `⋮` de ações! |

---

## 🏗️ 3. Arquitetura Limpa (Clean Architecture) + Padrão CQRS no Angular

O projeto Angular deve ser criado na pasta `sensatez-ui/` (Opção 1 — Monorepo dentro da pasta `Sensatez/`) com separação rigorosa em **4 camadas concêntricas**, garantindo que regras de negócio e contratos não dependam de componentes visuais e que **toda leitura passe por uma `Query`** e **toda escrita passe por um `Command`**.

### 3.1. Diagrama da Arquitetura Limpa + Fluxo CQRS no Frontend

```mermaid
flowchart LR
    subgraph Presentation["🎨 4. Presentation Layer (UI)"]
        Page["Smart Pages & Dumb Components\n(Signals + Reactive Forms)"]
    end

    subgraph Application["⚙️ 3. Application Layer (CQRS)"]
        QBus["QueryBus"]
        CBus["CommandBus"]
        QHandler["Query Handlers\n(Leitura + Mapeamento ViewModel)"]
        CHandler["Command Handlers\n(Escrita + Toast + Refresh State)"]
        Store["Signal Stores / State\n(Readonly Signals)"]
    end

    subgraph Domain["💎 1. Domain Layer (Core Puro)"]
        Entities["Entities & Enums\n(Owner, Property, Contract, Charge)"]
        Ports["Repository Interfaces (Ports)\n(IChargeRepository, IPropertyRepository...)"]
        Validators["Domain Validators\n(CPF/CNPJ Módulo 11, CEP)"]
    end

    subgraph Infrastructure["🔌 2. Infrastructure Layer (Adapters)"]
        HttpRepos["HTTP Repositories\n(HttpChargeRepository...)"]
        Interceptors["Interceptors\n(JWT Auth + RFC 7807 ProblemDetails)"]
        Api[("Backend API .NET 10\nhttp://localhost:5114")]
    end

    Page -->|"dispatch(Query)"| QBus --> QHandler
    Page -->|"dispatch(Command)"| CBus --> CHandler
    Page -.->|"lê Signals reativos"| Store
    QHandler --> Ports
    CHandler --> Ports
    CHandler -->|"atualiza/invalida"| Store
    QHandler -->|"popula"| Store
    HttpRepos -.->|"implementa"| Ports
    HttpRepos --> Interceptors --> Api
```

### 3.2. Estrutura Completa de Diretórios do Projeto Angular

```text
frontend/
├── src/
│   ├── environments/
│   │   ├── environment.ts                 # apiUrl: 'http://localhost:5114/api'
│   │   └── environment.development.ts
│   ├── styles/
│   │   ├── _tokens.scss                   # Variáveis CSS (Dark Mode Anexos 1/2 & Light Mode Anexo 3)
│   │   ├── _print.scss                    # Estilos @media print para Extrato do Proprietário
│   │   └── styles.scss                    # TailwindCSS + Reset + Tipografia Inter/Plus Jakarta Sans
│   └── app/
│       ├── domain/                        # 💎 CAMADA 1: DOMÍNIO PURO (Zero imports de @angular/common/http)
│       │   ├── enums/
│       │   │   ├── property-type.enum.ts
│       │   │   ├── property-status.enum.ts
│       │   │   ├── contract-status.enum.ts
│       │   │   ├── readjustment-index.enum.ts
│       │   │   ├── charge-status.enum.ts
│       │   │   └── calendar-visual-status.enum.ts
│       │   ├── models/
│       │   │   ├── auth.model.ts
│       │   │   ├── owner.model.ts
│       │   │   ├── tenant.model.ts
│       │   │   ├── property.model.ts
│       │   │   ├── lease-contract.model.ts
│       │   │   ├── rent-charge.model.ts
│       │   │   ├── dashboard.model.ts
│       │   │   └── problem-details.model.ts
│       │   ├── validators/
│       │   │   ├── document.validator.ts  # Validação CPF (11) e CNPJ (14) Módulo 11
│       │   │   └── zipcode.validator.ts   # Validação CEP 8 dígitos
│       │   └── repositories/              # Contratos Abstratos (InjectionTokens / Abstract Classes)
│       │       ├── auth.repository.ts
│       │       ├── owner.repository.ts
│       │       ├── tenant.repository.ts
│       │       ├── property.repository.ts
│       │       ├── contract.repository.ts
│       │       ├── charge.repository.ts
│       │       └── dashboard.repository.ts
│       │
│       ├── application/                   # ⚙️ CAMADA 2: APLICAÇÃO & CQRS (Commands, Queries, Handlers, Stores)
│       │   ├── cqrs/
│       │   │   ├── command.interface.ts   # Interface ICommand<TResult> e ICommandHandler<TCommand, TResult>
│       │   │   ├── query.interface.ts     # Interface IQuery<TResult> e IQueryHandler<TQuery, TResult>
│       │   │   ├── command-bus.service.ts # Dispatcher central de Commands
│       │   │   └── query-bus.service.ts   # Dispatcher central de Queries
│       │   ├── use-cases/
│       │   │   ├── auth/
│       │   │   │   ├── commands/login.command.ts
│       │   │   │   ├── commands/logout.command.ts
│       │   │   │   └── auth.store.ts      # Signal Store do usuário autenticado
│       │   │   ├── dashboard-hub/         # Estado unificado da Tela Principal (Telas 2, 3 e 4)
│       │   │   │   ├── queries/get-calendar-month.query.ts
│       │   │   │   ├── queries/get-monthly-summary.query.ts
│       │   │   │   ├── queries/get-operational-alerts.query.ts
│       │   │   │   ├── queries/get-overdue-charges.query.ts
│       │   │   │   ├── queries/get-charge-detail.query.ts
│       │   │   │   ├── commands/pay-charge.command.ts
│       │   │   │   ├── commands/transfer-to-owner.command.ts
│       │   │   │   ├── commands/update-charge-notes.command.ts
│       │   │   │   └── financial-hub.store.ts
│       │   │   ├── properties/            # Módulo Carteira de Imóveis (Tela 6)
│       │   │   │   ├── queries/get-properties.query.ts
│       │   │   │   ├── queries/get-property-by-id.query.ts
│       │   │   │   ├── commands/create-property.command.ts
│       │   │   │   ├── commands/update-property.command.ts
│       │   │   │   ├── commands/update-property-status.command.ts
│       │   │   │   └── properties.store.ts
│       │   │   ├── contracts/             # Módulo Contratos de Locação (Tela 5)
│       │   │   │   ├── queries/get-contracts.query.ts
│       │   │   │   ├── queries/get-contract-by-id.query.ts
│       │   │   │   ├── commands/create-contract.command.ts
│       │   │   │   ├── commands/readjust-contract.command.ts
│       │   │   │   ├── commands/terminate-contract.command.ts
│       │   │   │   └── contracts.store.ts
│       │   │   ├── owners/                # Módulo Proprietários & Extrato (Tela 7)
│       │   │   │   ├── queries/get-owners.query.ts
│       │   │   │   ├── queries/get-owner-statement.query.ts
│       │   │   │   ├── commands/create-owner.command.ts
│       │   │   │   ├── commands/update-owner.command.ts
│       │   │   │   ├── commands/deactivate-owner.command.ts
│       │   │   │   └── owners.store.ts
│       │   │   └── tenants/               # Módulo Inquilinos (Tela 8)
│       │   │       ├── queries/get-tenants.query.ts
│       │   │       ├── commands/create-tenant.command.ts
│       │   │       ├── commands/update-tenant.command.ts
│       │   │       ├── commands/deactivate-tenant.command.ts
│       │   │       └── tenants.store.ts
│       │
│       ├── infrastructure/                # 🔌 CAMADA 3: INFRAESTRUTURA (HTTP Adapters, Interceptors, Storage)
│       │   ├── http/
│       │   │   ├── jwt.interceptor.ts
│       │   │   └── problem-details.interceptor.ts
│       │   ├── storage/
│       │   │   ├── token-storage.service.ts
│       │   │   └── theme.service.ts       # Controle Dark Mode (Anexos 1/2) & Light Mode (Anexo 3)
│       │   ├── repositories/
│       │   │   ├── http-auth.repository.ts
│       │   │   ├── http-owner.repository.ts
│       │   │   ├── http-tenant.repository.ts
│       │   │   ├── http-property.repository.ts
│       │   │   ├── http-contract.repository.ts
│       │   │   ├── http-charge.repository.ts
│       │   │   └── http-dashboard.repository.ts
│       │   └── di/
│       │       └── infrastructure.providers.ts # Registra bindings { provide: OwnerRepository, useClass: HttpOwnerRepository }
│       │
│       └── presentation/                  # 🎨 CAMADA 4: APRESENTAÇÃO (Componentes Reutilizáveis, Layout e Telas)
│           ├── guards/
│           │   └── auth.guard.ts
│           ├── pipes/
│           │   ├── cpf-cnpj.pipe.ts       # Formata 123.456.789-09 ou 12.345.678/0001-99
│           │   ├── phone.pipe.ts          # Formata (11) 99999-8888
│           │   └── cep.pipe.ts            # Formata 01420-000
│           ├── shared/
│           │   └── components/            # 🧩 Design System Reutilizável (Extraído dos 3 Prints)
│           │       ├── kpi-metric-card/           # Card de métrica do Anexo 2
│           │       ├── status-summary-strip/      # Faixa de bolinhas coloridas e valores do Anexo 3
│           │       ├── underline-tabs/            # Abas com sublinhado do Anexo 3
│           │       ├── pill-tabs/                 # Abas em formato pílula do Anexo 2
│           │       ├── status-badge/              # Badges semânticas (Verde, Azul, Amarelo, Vermelho, Laranja)
│           │       ├── data-table/                # Tabela reutilizável estilo Anexo 3
│           │       ├── charge-agenda-card/        # Card horizontal de cobrança estilo "My day" do Anexo 2
│           │       ├── side-drawer/               # Drawer deslizante lateral para Raio-X e Detalhes
│           │       ├── modal-shell/               # Wrapper padrão para Modais de formulário/confirmação
│           │       ├── toast-container/           # Exibição global de mensagens e erros RFC 7807
│           │       ├── pix-copy-button/           # Botão reutilizável para copiar chave Pix com feedback
│           │       └── whatsapp-button/           # Botão reutilizável que gera link wa.me/55... com mensagem
│           ├── layout/
│           │   ├── main-shell.component.ts        # Sidebar (Anexo 2) + Topbar + Sino de Alertas + RouterOutlet
│           │   ├── sidebar.component.ts
│           │   └── alerts-popover.component.ts
│           └── pages/
│               ├── login/                         # 🔐 Tela 1: Login (Anexo 1)
│               ├── financial-hub/                 # 📅📊🚨 Tela Principal Unificada (Telas 2, 3 e 4 - Anexo 2)
│               │   ├── financial-hub.page.ts
│               │   ├── views/
│               │   │   ├── agenda-overview-view/  # Aba 1: Agenda do Mês + Alertas Laterais
│               │   │   ├── calendar-grid-view/    # Aba 2: Grade Mensal de Calendário
│               │   │   ├── overdue-panel-view/    # Aba 3: Painel de Inadimplência (Tela 4)
│               │   │   └── executive-kpis-view/   # Aba 4: Dashboard Executivo & Ocupação (Tela 3)
│               │   └── drawers/
│               │       └── charge-xray-drawer/    # Drawer de Raio-X do Aluguel, Baixa e Repasse Pix
│               ├── properties/                    # 🏠 Tela 6: Carteira de Imóveis (Anexo 3)
│               ├── contracts/                     # 📝 Tela 5: Gestão de Contratos (Anexo 3 + Parcelas)
│               ├── owners/                        # 👤 Tela 7: Proprietários & Extrato Mensal (Anexo 3 + Print PDF)
│               └── tenants/                       # 👥 Tela 8: Inquilinos (Anexo 3 + Histórico)
```

---

## 🧩 4. Catálogo de Componentes Reutilizáveis (Clean Code & DRY)

Para preservar o código limpo e evitar duplicação entre as telas, os seguintes componentes puros (*Dumb/Presentational Components* com `ChangeDetectionStrategy.OnPush` e `input()`/`output()` signals) devem ser construídos em `src/app/presentation/shared/components/`:

1. **`<app-kpi-metric-card>` (Inspirado no topo do Anexo 2):**
   - **Inputs:** `title: string`, `mainValue: string`, `subValue?: string`, `badgeText?: string`, `badgeVariant?: 'success' | 'warning' | 'danger' | 'neutral'`, `chartType?: 'bars' | 'sparkline' | 'none'`, `progressPercentage?: number`.
   - **Onde é usado:** Na faixa superior da Tela Principal (`/painel`) para exibir Receita do Mês, Comissão da Imobiliária, Repasses Pendentes, Inadimplência e Taxa de Ocupação.

2. **`<app-status-summary-strip>` (Inspirado na faixa de bolinhas coloridas do Anexo 3):**
   - **Inputs:** `items: Array<{ label: string; value: string | number; dotColor: 'emerald' | 'blue' | 'amber' | 'red' | 'gray' | 'bronze'; tooltip?: string }>`.
   - **Onde é usado:**
     - **Tela 6 (Imóveis):** Total na Carteira | Disponíveis | Alugados | Em Manutenção | Potencial Mensal.
     - **Tela 5 (Contratos):** Vigentes | Vencendo em 45 dias | Rescindidos/Vencidos | Receita Contratada.
     - **Tela 4 (Aba Inadimplência):** Original Vencido | Corrigido c/ Multa+Juros | Parcelas em Atraso | Contratos Inadimplentes.
     - **Tela 7 (Extrato do Proprietário):** Bruto Recebido | Comissão Retida | Líquido Pendente | Líquido Já Repassado.

3. **`<app-underline-tabs>` (Inspirado nas abas do Anexo 3) & `<app-pill-tabs>` (Inspirado nas abas do Anexo 2):**
   - **Inputs:** `tabs: Array<{ id: string; label: string; count?: number; badgeColor?: string }>`, `activeTabId: string`.
   - **Outputs:** `tabChange: EventEmitter<string>`.
   - **Onde são usados:** `<app-pill-tabs>` no topo da Tela Principal (alternando entre Agenda, Grade de Calendário, Inadimplência e Indicadores) e nos filtros do Semáforo; `<app-underline-tabs>` no topo das telas de Imóveis, Contratos, Proprietários e Inquilinos.

4. **`<app-charge-agenda-card>` (Inspirado nos cards largos de *"My day"* do Anexo 2):**
   - **Inputs:** `charge: CalendarChargeItemResponse`.
   - **Outputs:** `selectCharge`, `quickPay`, `quickTransfer`, `openWhatsApp`.
   - **Renderização:** Exibe pill superior com vencimento/atraso (`daysOverdue`), endereço do imóvel + nome do inquilino em destaque, valor atualizado (`updatedTotalAmount`) à direita, e as 3 tags inferiores coloridas (Semáforo `visualStatus`, Status de Repasse `isTransferredToOwner` e Nome/Líquido do Proprietário).

5. **`<app-status-badge>` (Mapeador Automático de Enums):**
   - **Inputs:** `type: 'propertyStatus' | 'propertyType' | 'contractStatus' | 'chargeStatus' | 'visualStatus'`, `value: number`, `subtext?: string`.
   - **Renderização:** Converte automaticamente o inteiro do Enum do backend para o label em Português e aplica a cor exata definida no Dicionário de Enumerações (Seção 5.3), com suporte opcional ao subtexto de data embaixo da badge (exatamente como o `"Recebido por pix / 01/11/2026"` na tabela do **Anexo 3**!).

6. **`<app-pix-copy-button>` & `<app-whatsapp-button>`:**
   - `<app-pix-copy-button [pixKey]="owner.pixKey">`: Copia a chave Pix para a área de transferência (`navigator.clipboard.writeText`), muda o ícone para `"✓ Copiado!"` por 2 segundos e dispara um toast sutil.
   - `<app-whatsapp-button [phone]="tenant.phone" [message]="preformattedMessage">`: Limpa caracteres não numéricos e abre `https://wa.me/55{phone}?text={encodeURIComponent(message)}` em nova aba.

---

## 🔌 5. Configurações Globais de Conexão, Erros RFC 7807 e Dicionário de Enums

### 5.1. URL Base e Autenticação JWT
- **Base URL (Desenvolvimento):** `http://localhost:5114` (ou `https://localhost:7122`)
- **Documentação OpenAPI / Scalar:** `http://localhost:5114/scalar/v1`
- **CORS:** Já habilitado na API (`SensatezCorsPolicy` permitindo qualquer origem, método e header).
- **Autenticação JWT Bearer:**
  - Header padrão injetado pelo `jwt.interceptor.ts`: `Authorization: Bearer <token>`
  - Usuário Admin criado automaticamente no banco (Seed):
    - **E-mail:** `admin@sensatez.com.br`
    - **Senha:** `Admin@2026!`

---

### 5.2. Tratamento Global de Erros no Frontend (Padrão RFC 7807 `ProblemDetails`)
Toda exceção lançada pelo backend (`ExceptionHandlingMiddleware`) retorna um JSON padronizado com `Content-Type: application/problem+json`. O `problem-details.interceptor.ts` do Angular deve tratar todos os erros de maneira centralizada:

| HTTP Status | Tipo de Exceção no Backend | Quando ocorre | Exemplo de Payload Retornado | Tratamento no Interceptor / Form Angular |
| :---: | :--- | :--- | :--- | :--- |
| **`400`** | `ValidationException` (FluentValidation) | Campos inválidos no formulário (ex: CPF inválido, e-mail mal formatado, valor <= 0). | `{ "status": 400, "title": "Dados inválidos", "detail": "...", "errors": [{ "campo": "Document", "mensagem": "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido..." }] }` | Percorrer `error.error.errors` (`{ campo, mensagem }`), localizar o `FormControl` correspondente (convertendo PascalCase `Document` para camelCase `document`) e aplicar `control.setErrors({ serverError: mensagem })` + exibir resumo no Toast. |
| **`401`** | `UnauthorizedAccessException` | Credenciais incorretas no login ou token JWT expirado/ausente. | `{ "status": 401, "title": "Não autorizado", "detail": "E-mail ou senha inválidos." }` | Limpar `TokenStorageService`, exibir `detail` em Toast vermelho e redirecionar para `/login`. |
| **`404`** | `NotFoundException` | ID de proprietário, inquilino, imóvel, contrato ou cobrança não existe. | `{ "status": 404, "title": "Recurso não encontrado", "detail": "Imóvel não encontrado." }` | Exibir `error.error.detail` diretamente em Toast de aviso/erro. |
| **`409`** | `BusinessRuleException` / `DbUpdateException` | Violação de regra de negócio (ex: CPF duplicado, imóvel já locado, tentar repassar aluguel não pago). | `{ "status": 409, "title": "Regra de negócio violada", "detail": "Este imóvel já possui um contrato de locação ativo." }` | Exibir `error.error.detail` em destaque num Toast de alerta (`warning`/`danger`) ao operador. |

---

### 5.3. Dicionário de Enumerações (Para Badges, Selects e Cores no Frontend)

Nos JSONs de Request/Response da API, os Enums trafegam pelo seu **valor numérico (`int`)**:

| Enum | Valor Int | Nome Técnico | Label em Português (PT-BR) | Classes Tailwind / Cor da Badge na UI |
| :--- | :---: | :--- | :--- | :--- |
| **`PropertyType`** | `1` | `House` | Casa | `bg-sky-500/15 text-sky-400 border-sky-500/30` (Azul claro) |
| | `2` | `Apartment` | Apartamento | `bg-indigo-500/15 text-indigo-400 border-indigo-500/30` (Índigo) |
| | `3` | `CommercialRoom` | Sala Comercial | `bg-purple-500/15 text-purple-400 border-purple-500/30` (Roxo) |
| | `4` | `Warehouse` | Galpão | `bg-amber-500/15 text-amber-400 border-amber-500/30` (Âmbar) |
| | `5` | `Land` | Terreno | `bg-emerald-500/15 text-emerald-400 border-emerald-500/30` (Esmeralda) |
| | `6` | `Other` | Outro | `bg-zinc-500/15 text-zinc-400 border-zinc-500/30` (Cinza) |
| **`PropertyStatus`** | `1` | `Available` | Disponível | 🟢 Verde (`bg-emerald-500/20 text-emerald-400` / Light: `bg-emerald-600 text-white`) |
| | `2` | `Rented` | Alugado | 🔵 Azul (`bg-blue-500/20 text-blue-400` / Light: `bg-blue-600 text-white`) |
| | `3` | `Maintenance` | Em Manutenção | 🟠 Laranja (`bg-amber-500/20 text-amber-400` / Light: `bg-amber-600 text-white`) |
| **`ContractStatus`** | `1` | `Active` | Vigente / Ativo | 🟢 Verde |
| | `2` | `Expired` | Vencido / Expirado | 🟡 Amarelo |
| | `3` | `Terminated` | Rescindido / Encerrado | 🔴 Vermelho / Cinza |
| **`ReadjustmentIndex`** | `1` | `IGPM` | IGP-M | Neutro |
| | `2` | `IPCA` | IPCA | Neutro |
| | `3` | `INPC` | INPC | Neutro |
| | `4` | `Fixed` | Fixo / Sem Índice | Neutro |
| **`ChargeStatus`** | `1` | `Pending` | Em Aberto | Amarelo / Azul (`A receber`) |
| | `2` | `Paid` | Pago / Recebido | 🟢 Verde (`Recebido`) |
| | `3` | `Cancelled` | Cancelado | Cinza Riscado |
| **`CalendarVisualStatus`** | `1` | `Paid` | Pago | 🟢 **Verde** (`#10B981` - Aluguel quitado) |
| | `2` | `DueSoon` | Vence em Breve | 🟡 **Amarelo** (`#F59E0B` - Vence hoje ou em até 5 dias) |
| | `3` | `Overdue` | Atrasado | 🔴 **Vermelho** (`#EF4444` - Vencido e não pago) |
| | `4` | `Upcoming` | A Vencer | ⚪ **Cinza** (`#6B7280` - Vence em mais de 5 dias) |

---

## 🖥️ 6. Especificação Detalhada das Telas do Frontend MVP

Abaixo está o detalhamento funcional e técnico de todas as telas, integrando os **3 Prints de Referência** com **100% dos 30 endpoints do Backend**:

```mermaid
flowchart LR
    Login["🔐 1. Tela de Login\n(/login — Anexo 1)"] --> Shell["🧭 Main Shell Layout\n(Sidebar + Sino de Alertas — Anexo 2)"]
    
    subgraph HubPrincipal["🏠 TELA PRINCIPAL CONSOLIDADA (/painel — Anexo 2)"]
        Tab1["📅 Aba 1: Agenda & Calendário\n(Tela 2 - Lista de Cards)"]
        Tab2["🗓️ Aba 2: Grade Mensal\n(Tela 2 - Visão Calendário)"]
        Tab3["🚨 Aba 3: Inadimplência & Cobrança\n(Tela 4 Integrada)"]
        Tab4["📊 Aba 4: Indicadores & Ocupação\n(Tela 3 Detalhada)"]
        DrawerCharge["⚡ Drawer Lateral: Raio-X da Cobrança,\nBaixa de Pagamento & Repasse Pix"]
    end

    Shell --> HubPrincipal
    Shell --> Cont["📝 Tela 5: Contratos\n(/contratos — Padrão Anexo 3)"]
    Shell --> Prop["🏠 Tela 6: Carteira de Imóveis\n(/imoveis — Anexo 3)"]
    Shell --> Own["👤 Tela 7: Proprietários & Extrato PDF\n(/proprietarios — Padrão Anexo 3)"]
    Shell --> Ten["👥 Tela 8: Inquilinos\n(/inquilinos — Padrão Anexo 3)"]
```

---

### 🔐 6.1. Tela 1: Login (`/login` — Baseada no Anexo 1)
- **CQRS:**
  - `Command`: `LoginCommand(email, password)` → `POST /api/auth/login`
- **Elementos de UI & Comportamento:**
  - Card escuro sofisticado com detalhes em dourado/bronze (`#D4A872`), logo geométrico **Sensatez**, título **"Bem-vindo de volta"** e botão de alternância de tema (Claro/Escuro) no canto superior direito.
  - Formulário reativo com `email` e `password` (com toggle de visualização de senha).
  - Ao autenticar com sucesso, o `LoginCommandHandler` armazena `token`, `fullName`, `email` e `expiresAt` via `TokenStorageService`, atualiza o `AuthStore` e navega para `/painel`.

---

### 🏠 6.2. Tela Principal Consolidada (`/painel` — Baseada no Anexo 2, unificando Telas 2, 3 e 4)

Esta é a tela central de trabalho diário do operador da imobiliária. Ela carrega em paralelo os dados da competência atual (`year`, `month`) e os alertas globais:
- **CQRS Queries disparadas ao abrir `/painel`:**
  1. `GetCalendarMonthQuery(year, month)` → `GET /api/charges/calendar?year={year}&month={month}`
  2. `GetMonthlySummaryQuery(year, month)` → `GET /api/dashboard/summary?year={year}&month={month}`
  3. `GetOperationalAlertsQuery()` → `GET /api/dashboard/alerts`
  4. `GetOverdueChargesQuery()` → `GET /api/charges/overdue` (carregado sob demanda ou em background para alimentar o badge e a Aba 3)
- **CQRS Commands disponíveis na Tela Principal (via Drawer ou Ações Rápidas):**
  1. `PayChargeCommand(chargeId, payload)` → `POST /api/charges/{id}/pay`
  2. `TransferToOwnerCommand(chargeId, payload)` → `POST /api/charges/{id}/transfer-to-owner`
  3. `UpdateChargeNotesCommand(chargeId, notes)` → `PATCH /api/charges/{id}/notes`

#### Estrutura Fixa no Topo da Tela Principal (Visível em todas as abas internas):
1. **Header + Seletor de Competência:**
   - Título **"Central Financeira & Operacional"** à esquerda.
   - Seletor de Mês/Ano à direita: `< Mês Anterior` | **`Novembro 2026`** | `Próximo Mês >` + botão `Hoje`. Alterar o mês despacha novamente `GetCalendarMonthQuery` e `GetMonthlySummaryQuery`.
2. **Abas Superiores em formato Pill (`<app-pill-tabs>` estilo Anexo 2):**
   - `1. Agenda do Mês` *(Padrão - Visão em Cards estilo "My day" do Anexo 2)*
   - `2. Grade de Calendário` *(Visão de Calendário Mensal de 7 colunas Dom-Sáb)*
   - `3. Inadimplência & Cobrança` *(Tela 4 integrada, com badge vermelha indicando `overdueChargesCount`)*
   - `4. Indicadores & Ocupação` *(Tela 3 detalhada com comparativos de caixa e gráfico de ocupação)*
3. **Faixa de 5 KPI Cards no Topo (`<app-kpi-metric-card>` estilo Anexo 2):**
   - **Card 1 — Recebido vs Previsto no Mês:** Exibe `totalPaid` (`R$ 18.000,00`) e subtexto *"de `totalExpected` (`R$ 25.000,00`) previstos"*, com badge verde percentual e mini-gráfico de barras.
   - **Card 2 — Comissão da Imobiliária:** Exibe `realizedCommission` (`R$ 1.800,00`) e subtexto *"de `expectedCommission` (`R$ 2.500,00`) prevista"*, com sparkline.
   - **Card 3 — Líquido dos Proprietários (Repasses):** Exibe `netOwnerPendingTransfer` (`R$ 4.500,00` pendente de Pix) e subtexto *"Já repassado: `netOwnerTransferred`"*.
   - **Card 4 — Inadimplência (Atrasados):** Exibe `totalOverdue` no mês (`R$ 2.558,33`) e subtexto *"Acumulado geral: `totalAccumulatedOverdueRent`"*, com destaque vermelho.
   - **Card 5 — Carteira de Imóveis:** Exibe taxa de ocupação (`rentedProperties / totalProperties`, ex: `10/12 Locados`) e pílulas `🟢 1 Disp.` / `🟠 1 Manut.`.

#### Detalhamento das 4 Visões Internas da Tela Principal:

##### 📅 Aba 1: Agenda do Mês + Alertas Laterais (Layout de 2 Colunas do Anexo 2)
- **Coluna Esquerda (70% da largura — Lista de Cobranças do Mês):**
  - **Filtros Rápidos por Semáforo (`<app-pill-tabs>`):**
    - `Todos` | 🟢 `Pagos (visualStatus=1)` | 🟡 `Vencendo em até 5 dias (visualStatus=2)` | 🔴 `Atrasados (visualStatus=3)` | ⚪ `A Vencer (visualStatus=4)` | 🤝 `Repasse Pendente (status=2 && !isTransferredToOwner)`.
  - **Lista de Cards `<app-charge-agenda-card>`:**
    - Cada card exibe a borda/indicador na cor do `visualStatus`, data de vencimento (`dueDate`), dias em atraso (`daysOverdue`), endereço do imóvel (`propertyAddress`), nome do inquilino (`tenantName`), nome do proprietário (`ownerName`), valor atualizado (`updatedTotalAmount`), valor líquido do proprietário (`netOwnerAmount`) e badge se já foi repassado (`isTransferredToOwner`).
    - Clicar em qualquer card abre o **Drawer Lateral de Raio-X da Cobrança (`<app-charge-xray-drawer>`)**.
- **Coluna Direita (30% da largura — Central de Alertas Operacionais estilo *"Team capacity / Recent mentions"* do Anexo 2):**
  - Alimentada por `GET /api/dashboard/alerts`:
  - **Painel Superior Direito — `🤝 Repasses Pendentes & Vencimentos Próximos`:**
    - Lista `pendingOwnerTransfers` (aluguéis que o inquilino já pagou, mas o proprietário ainda não recebeu), com botão rápido **`"Repassar Pix"`** que abre direto o Drawer daquela cobrança.
    - Lista `dueSoonCharges` (aluguéis que vencem hoje ou em até 5 dias), com botão rápido de lembrete via WhatsApp.
  - **Painel Inferior Direito — `📈 Alertas de Contratos (Renovação & Reajuste Anual)`:**
    - Lista `readjustmentEligibleContracts` (contratos que completaram 12, 24, 36 meses), com botão **`"Aplicar Reajuste"`** que abre o modal de reajuste do contrato (`POST /api/contracts/{id}/readjust`).
    - Lista `expiringContracts` (contratos que chegam ao fim nos próximos 45 dias, exibindo `daysUntilEnd`).

##### 🗓️ Aba 2: Grade de Calendário Mensal (Tela 2 — Modo Grade)
- Exibe o calendário tradicional de 7 colunas (`Dom` a `Sáb`) para o mês/ano selecionado.
- Dentro da célula de cada dia (`dueDate`), renderiza mini-cards coloridos pelo `visualStatus` (🟢 Verde, 🟡 Amarelo, 🔴 Vermelho, ⚪ Cinza) mostrando `tenantName` + `R$ updatedTotalAmount` + ícone de Pix se repasse pendente.
- Clicar no mini-card abre o mesmo **Drawer Lateral de Raio-X da Cobrança**.

##### 🚨 Aba 3: Painel de Inadimplência & Cobrança Ativa (Tela 4 Integrada)
- Alimentada por `GET /api/charges/overdue` (`OverdueSummaryResponse`).
- **Topo da Aba:** Faixa `<app-status-summary-strip>` com os 4 indicadores exclusivos de inadimplência:
  1. **Total Original Vencido:** `totalOriginalOverdueAmount`
  2. **Total Corrigido (c/ Multa + Juros Hoje):** `totalUpdatedOverdueAmount`
  3. **Parcelas em Atraso:** `overdueChargesCount`
  4. **Contratos Inadimplentes:** `overdueContractsCount`
- **Tabela de Cobrança Ativa (estilo Anexo 3, ordenada automaticamente pelo maior atraso `daysOverdue DESC`):**
  - Colunas:
    - **Atraso:** Badge vermelha pulsante `🔴 X dias em atraso` + Vencimento (`dueDate`) e Competência (`MM/YYYY`).
    - **Inquilino & Imóvel:** `tenantName` em negrito + `propertyAddress` abaixo.
    - **Proprietário:** `ownerName`.
    - **Valor Original:** `originalAmount`.
    - **Encargos (Multa + Juros):** `+ R$ (penaltyAmount + interestAmount)`.
    - **Valor Atualizado Hoje:** **`updatedTotalAmount`** em destaque vermelho/negrito.
    - **Última Anotação:** `notes` (ou *"Sem anotações de cobrança"*).
    - **Ações Rápidas na Linha:**
      - 💬 **Botão WhatsApp (`<app-whatsapp-button>`):** Abre conversa com `tenantPhone` já com mensagem pré-formatada: *"Olá {tenantName}, tudo bem? Identificamos em aberto o aluguel ref. {referenceMonth}/{referenceYear} do imóvel {propertyAddress}, vencido em {dueDate}, no valor atualizado de {updatedTotalAmount}. Podemos ajudar com o envio da chave Pix ou segunda via?"*
      - 📝 **Anotar Cobrança:** Abre popover/modal rápido (`PATCH /api/charges/{id}/notes`) para registrar promessa de pagamento.
      - ✅ **Registrar Acordo / Dar Baixa:** Abre o Drawer/Modal de pagamento (`POST /api/charges/{id}/pay`).

##### 📊 Aba 4: Indicadores Executivos & Ocupação da Carteira (Tela 3 Detalhada)
- Alimentada por `GET /api/dashboard/summary` e `GET /api/dashboard/alerts`:
  - **Gráfico de Barras / Progresso de Caixa Mensal:** Comparativo visual entre `totalExpectedRent` vs `totalReceivedRent` vs `totalPendingRent`.
  - **Gráfico Donut de Ocupação da Carteira:** Total de imóveis (`totalProperties`) dividido em 🔵 Locados (`rentedProperties`), 🟢 Disponíveis (`availableProperties`) e 🟠 Em Manutenção (`maintenanceProperties`).
  - **Visão Consolidada das 5 Categorias de Alertas** em abas/colunas expandidas para conferência gerencial.

##### ⚡ Drawer Lateral: Raio-X Completo do Aluguel, Baixa e Repasse (`<app-charge-xray-drawer>`)
- Aberto ao clicar em qualquer cobrança na Agenda, Grade de Calendário, Inadimplência ou Alertas.
- Dispara `GetChargeDetailQuery(chargeId)` → `GET /api/charges/{id}` (`RentChargeDetailResponse`).
- **Conteúdo do Drawer:**
  1. **Cabeçalho:** Badge do Semáforo (`visualStatus`) + Competência `MM/YYYY` + Endereço do Imóvel (`propertyAddress`).
  2. **Bloco de Partes Envolvidas:**
     - **Inquilino:** `tenantName` + Telefone `tenantPhone` + botão **`"Chamar no WhatsApp"`**.
     - **Proprietário:** `ownerName` + Chave Pix `ownerPixKey` + botão **`"Copiar Chave Pix"` (`<app-pix-copy-button>`)**.
  3. **Decomposição Financeira Detalhada (Card Contábil):**
     - Valor Base Original: `originalAmount`
     - (+) Multa por Atraso: `penaltyAmount`
     - (+) Juros de Mora (*pro rata die*): `interestAmount`
     - (-) Desconto Concedido: `discountAmount`
     - **(=) Total Atualizado a Pagar:** **`suggestedUpdatedTotalAmount`** (ou `paidAmount` se já pago)
     - *Divisão (Split Imobiliário):*
       - 🏢 **Comissão da Imobiliária (`commissionPercentage%`):** `commissionAmount`
       - 🤝 **Valor Líquido do Proprietário:** **`netOwnerAmount`**
  4. **Ação 1 — Formulário "Registrar Pagamento (Dar Baixa)"** *(visível se `status === 1 (Pending)`)*:
     - Inputs pré-preenchidos com `paidAt` (data de hoje), `penaltyAmount`, `interestAmount` e `discountAmount = 0` (permitindo edição manual para acordos), select de `paymentMethod` (`Pix`, `Boleto`, `Transferência`, `Dinheiro`) e campo `notes`.
     - Botão **"Confirmar Recebimento"** → despacha `PayChargeCommand` (`POST /api/charges/{id}/pay`), atualizando instantaneamente o calendário, KPIs e alertas!
  5. **Ação 2 — Bloco "Confirmar Repasse ao Proprietário"** *(visível se `status === 2 (Paid) && !isTransferredToOwner`)*:
     - Card em destaque: *"Aluguel já pago pelo inquilino! Valor líquido a transferir: **R$ {netOwnerAmount}** para Chave Pix: **{ownerPixKey}**"*.
     - Inputs: `transferredAt` (data/hora atual) e `notes` (ex: *"Comprovante Pix enviado"*).
     - Botão **"Confirmar Repasse Realizado"** → despacha `TransferToOwnerCommand` (`POST /api/charges/{id}/transfer-to-owner`).
  6. **Ação 3 — Histórico / Anotações de Cobrança:**
     - Textarea vinculada a `notes` com botão **"Salvar Anotação"** → despacha `UpdateChargeNotesCommand` (`PATCH /api/charges/{id}/notes`).

---

### 🏠 6.3. Tela 6: Carteira de Imóveis (`/imoveis` — Baseada fielmente no Anexo 3 `tela_gestao`)
- **CQRS:**
  - `Query`: `GetPropertiesQuery(status?, ownerId?, search?)` → `GET /api/properties`
  - `Commands`:
    - `CreatePropertyCommand` → `POST /api/properties`
    - `UpdatePropertyCommand` → `PUT /api/properties/{id}`
    - `UpdatePropertyStatusCommand` → `PATCH /api/properties/{id}/status`
- **Estrutura Visual (Seguindo exatamente o Anexo 3):**
  1. **Cabeçalho:** Título `"Carteira de Imóveis"` à esquerda + Botão **`"+ Novo Imóvel"`** (cor bronze/marrom ou dourado conforme tema) à direita.
  2. **Abas Superiores com Sublinhado (`<app-underline-tabs>`):**
     - `Todos` | `Disponíveis (1)` | `Alugados (2)` | `Em Manutenção (3)`.
  3. **Barra de Pesquisa e Filtros em Pills:**
     - Input `"🔍 Pesquisar por código (IMO-001), rua, bairro ou cidade..."`.
     - Pills de filtro à direita: Select de Proprietário (`ownerId`, que já vem selecionado se o usuário clicou em *"X imóveis"* na tela de Proprietários!) e Select de Tipo de Imóvel.
  4. **Faixa de Resumo com Bolinhas Coloridas (`<app-status-summary-strip>`):**
     - `⚪ Total: X imóveis` | `🟢 Disponíveis: X (R$ Y sugerido)` | `🔵 Alugados: X (R$ Y/mês)` | `🟠 Em Manutenção: X` | `🏢 Comissão Padrão Média: X%`.
  5. **Tabela de Imóveis (`<app-data-table>` estilo Anexo 3):**
     - Colunas: **Imóvel / Endereço** (ícone do tipo à esquerda + `fullAddress` em negrito + `code` e `neighborhood/city` em cinza abaixo), **Proprietário** (`ownerName`), **Tipo** (`PropertyType`), **Comissão Padrão** (`defaultCommissionPercentage%`), **Valor Sugerido** (`suggestedRentAmount`), **Status** (Badge colorida `Disponível`, `Alugado`, `Em Manutenção`) e **Ações (`⋮`)**:
       - **Botão Rápido `"Alugar / Criar Contrato"`** (nos imóveis `Available`): abre o modal de Novo Contrato já com `propertyId`, `rentAmount = suggestedRentAmount` e `commissionPercentage = defaultCommissionPercentage` preenchidos!
       - **Botão `"Colocar / Tirar de Manutenção"`** (`PATCH /api/properties/{id}/status`): alterna entre `Available (1)` e `Maintenance (3)` nos imóveis que não estão alugados.
       - **Botão `"Editar Imóvel"`**: abre modal de edição (`PUT /api/properties/{id}`).

---

### 📝 6.4. Tela 5: Gestão de Contratos de Locação (`/contratos` — Reutilizando o Padrão do Anexo 3)
- **CQRS:**
  - `Queries`:
    - `GetContractsQuery(status?, propertyId?, tenantId?, expiringWithinDays?)` → `GET /api/contracts`
    - `GetContractByIdQuery(id)` → `GET /api/contracts/{id}`
  - `Commands`:
    - `CreateContractCommand` → `POST /api/contracts`
    - `ReadjustContractCommand` → `POST /api/contracts/{id}/readjust`
    - `TerminateContractCommand` → `POST /api/contracts/{id}/terminate`
- **Estrutura Visual:**
  1. **Layout Padrão Anexo 3:**
     - Título `"Gestão de Contratos de Locação"` + Botão **`"+ Novo Contrato"`**.
     - Abas (`<app-underline-tabs>`): `Todos` | `Vigentes (Ativos)` | `Vencendo em 45 dias (expiringWithinDays=45)` | `Encerrados / Rescindidos`.
     - Barra de filtros: Busca por imóvel/inquilino, Select de Imóvel (`propertyId`) e Select de Inquilino (`tenantId`).
     - Faixa de Resumo (`<app-status-summary-strip>`): `🟢 Contratos Vigentes` | `💰 Receita Mensal Contratada` | `🛡️ Total em Cauções` | `⏳ Vencendo em 45d` | `🔴 Rescindidos`.
     - Tabela de Contratos: **Imóvel & Código**, **Inquilino**, **Proprietário**, **Vigência (`startDate` a `endDate`)**, **Dia Venc.** (`Dia X`), **Aluguel Atual (`rentAmount`)**, **Índice (`IGP-M/IPCA...`)**, **Status (`Active/Expired/Terminated`)** e **Ações (`⋮`)**.
  2. **Modal "Novo Contrato de Locação" (`POST /api/contracts`):**
     - Select de **Imóvel Disponível** (`GET /api/properties?status=1`).
       - *Automação obrigatória de UX:* Ao escolher o imóvel, preenche automaticamente `rentAmount` com `suggestedRentAmount` e `commissionPercentage` com `defaultCommissionPercentage`.
     - Select de **Inquilino Ativo** (`GET /api/tenants?onlyActive=true`).
     - Campos: `startDate`, `endDate` (com botões rápidos de atalho: **`+12 meses`**, **`+24 meses`**, **`+30 meses`**), `dueDay` (1 a 31), `rentAmount`, `commissionPercentage`, `securityDepositAmount` (Caução), `penaltyPercentage` (padrão `2.00%`), `monthlyInterestPercentage` (padrão `1.00%`), `readjustmentIndex` (`1=IGP-M`, `2=IPCA`, `3=INPC`, `4=Fixo`) e `notes`.
     - Alerta informativo no rodapé do modal: *"✨ Ao salvar, o imóvel mudará automaticamente para **Alugado** e todas as parcelas mensais da vigência serão geradas no Calendário Financeiro."*
  3. **Drawer Lateral de Detalhes do Contrato + Cronograma de Parcelas (`GET /api/contracts/{id}`):**
     - Exibe resumo completo do contrato + 2 botões de ação no topo (se `Active`):
       - **📈 Botão "Reajustar Aluguel" (`POST /api/contracts/{id}/readjust`):** Abre modal solicitando `readjustmentPercentage` (ex: `4.50%`), `effectiveFromDate` e `notes`. Mostra preview do novo valor do aluguel antes de confirmar!
       - **🛑 Botão "Rescindir / Encerrar Contrato" (`POST /api/contracts/{id}/terminate`):** Abre modal de confirmação solicitando `reason` (motivo da entrega das chaves/rescisão). Ao confirmar, libera o imóvel para `Disponível` e cancela as parcelas futuras pendentes.
     - **Tabela de Parcelas do Contrato (`charges`):** Lista todas as parcelas geradas (`1/12`, `2/12`...), mostrando Competência, Vencimento, Aluguel, Comissão, Líquido do Proprietário e Status (`Pending`, `Paid`, `Cancelled`).

---

### 👤 6.5. Tela 7: Proprietários & Extrato Mensal de Repasse (`/proprietarios` — Padrão Anexo 3 + Relatório PDF)
- **CQRS:**
  - `Queries`:
    - `GetOwnersQuery(search?, onlyActive?)` → `GET /api/owners`
    - `GetOwnerStatementQuery(ownerId, year, month)` → `GET /api/dashboard/owner-statement/{ownerId}?year={year}&month={month}`
  - `Commands`:
    - `CreateOwnerCommand` → `POST /api/owners`
    - `UpdateOwnerCommand` → `PUT /api/owners/{id}`
    - `DeactivateOwnerCommand` → `DELETE /api/owners/{id}`
- **Estrutura Visual:**
  1. **Layout Padrão Anexo 3:**
     - Título `"Proprietários & Repasses"` + Botão **`"+ Novo Proprietário"`**.
     - Abas: `Proprietários Ativos` | `Todos (Incluindo Inativos)`.
     - Busca instantânea por Nome, CPF/CNPJ ou E-mail.
     - Tabela de Proprietários:
       - **Proprietário:** `fullName` em negrito + `document` formatado (CPF/CNPJ) abaixo.
       - **Contato:** `email` + `phone` com botão WhatsApp.
       - **Dados Bancários & Pix:** `bankName` (`Ag: bankAgency / Cc: bankAccount`) + `<app-pix-copy-button [pixKey]="owner.pixKey">`.
       - **Carteira:** Badge clicável **`"🏠 {propertiesCount} imóveis"`** (clicar navega para `/imoveis?ownerId={owner.id}`).
       - **Ações:** Botão em destaque **`"📄 Extrato do Mês"`**, `"Editar"` e `"Inativar"` (tratando erro `409 Conflict` caso possua imóveis/contratos ativos).
  2. **Modal de Cadastro / Edição de Proprietário:**
     - Validação matemática de CPF/CNPJ (`DocumentValidator` Módulo 11) + campos de contato, Banco, Agência, Conta, Chave Pix e Observações. (No modo edição, o campo CPF/CNPJ fica `readonly`/desabilitado conforme regra contábil do backend).
  3. **🌟 Modal / Visualização "Extrato Mensal de Repasse do Proprietário" (`GET /api/dashboard/owner-statement/{ownerId}`):**
     - Possui seletor de Mês/Ano no topo e botão **`"🖨️ Imprimir / Salvar PDF"`** (`window.print()`).
     - Layout de **Demonstrativo Contábil Limpo**:
       - Cabeçalho com logo **Sensatez**, dados do Proprietário (`ownerName`, `ownerDocument`) e conta de destino (`ownerBankName`, `ownerBankAgency`, `ownerBankAccount`, `ownerPixKey`).
       - **Faixa com os 4 Totais do Proprietário no Mês:**
         1. `Total Bruto Previsto / Recebido`: `totalGrossExpected` / `totalGrossReceived`
         2. `(-) Comissão Retida pela Imobiliária`: `totalCommissionRetained`
         3. `(=) Líquido Pendente de Repasse`: `totalNetPendingTransfer`
         4. `(=) Líquido Já Repassado`: `totalNetTransferred`
       - **Tabela Discriminada por Imóvel (`items`):** Endereço do Imóvel, Inquilino, Data de Vencimento, Aluguel Bruto (`grossRentAmount`), Comissão (`commissionPercentage%` / `R$ commissionAmount`), **Valor Líquido (`netOwnerAmount`)**, Data de Pagamento do Inquilino (`paidAt`) e Status do Repasse (`✅ Repassado em DD/MM` ou `⏳ Pendente de Repasse`).

---

### 👥 6.6. Tela 8: Inquilinos (`/inquilinos` — Padrão Anexo 3 + Histórico de Contratos)
- **CQRS:**
  - `Queries`:
    - `GetTenantsQuery(search?, onlyActive?)` → `GET /api/tenants`
    - `GetContractsQuery(tenantId)` → `GET /api/contracts?tenantId={id}`
  - `Commands`:
    - `CreateTenantCommand` → `POST /api/tenants`
    - `UpdateTenantCommand` → `PUT /api/tenants/{id}`
    - `DeactivateTenantCommand` → `DELETE /api/tenants/{id}`
- **Estrutura Visual:**
  - Layout Padrão Anexo 3: Título `"Cadastro de Inquilinos"`, botão **`"+ Novo Inquilino"`**, abas `Ativos` | `Todos`, barra de busca por Nome, CPF/CNPJ ou E-mail.
  - Tabela de Inquilinos: **Nome + CPF/CNPJ formatado**, **E-mail**, **Telefone (com botão WhatsApp)**, **Informações Complementares (`additionalInfo`)**, **Status (`Ativo`/`Inativo`)** e **Ações (`⋮`)**:
    - **`📋 Ver Histórico de Contratos`**: Abre Drawer lateral listando todos os contratos ativos e passados daquele inquilino (`GET /api/contracts?tenantId={id}`).
    - **`✏️ Editar Inquilino`**: Modal com validação de CPF/CNPJ.
    - **`🚫 Inativar Inquilino`**: Chama `DELETE /api/tenants/{id}` (se o inquilino tiver contrato ativo, o interceptor RFC 7807 exibe automaticamente a mensagem de bloqueio `409 Conflict` do backend).

---

## 📚 7. Catálogo Completo de Contratos da API (26/30 Endpoints & Interfaces TypeScript)

Abaixo estão todos os endpoints implementados no Backend `.NET 10` e seus contratos exatos de Request/Response que devem ser tipados em `src/app/domain/models/`:

### 7.1. Módulo 1: Autenticação (`/api/auth`)
- **`POST /api/auth/login`**
  - **Request (`LoginRequest`):** `{ email: string; password: string; }`
  - **Response `200 OK` (`LoginResponse`):**
    ```typescript
    export interface LoginResponse {
      token: string;
      expiresAt: string;
      fullName: string;
      email: string;
    }
    ```

### 7.2. Módulo 2: Proprietários (`/api/owners`)
- **`POST /api/owners`** (`CreateOwnerRequest`) → Retorna `201 Created` (`OwnerResponse`)
- **`GET /api/owners?search={string}&onlyActive={bool}`** → Retorna `200 OK` (`OwnerResponse[]`)
- **`GET /api/owners/{id}`** → Retorna `200 OK` (`OwnerResponse`)
- **`PUT /api/owners/{id}`** (`UpdateOwnerRequest` — igual ao Create, sem `document`) → Retorna `200 OK` (`OwnerResponse`)
- **`DELETE /api/owners/{id}`** → Retorna `204 No Content` (ou `409 Conflict` se possuir imóveis/contratos ativos)
  ```typescript
  export interface OwnerResponse {
    id: string;
    fullName: string;
    document: string;
    email: string;
    phone: string;
    pixKey: string | null;
    bankName: string | null;
    bankAgency: string | null;
    bankAccount: string | null;
    notes: string | null;
    propertiesCount: number;
    isActive: boolean;
    createdAt: string;
  }
  ```

### 7.3. Módulo 3: Inquilinos (`/api/tenants`)
- **`POST /api/tenants`** (`CreateTenantRequest`) → Retorna `201 Created` (`TenantResponse`)
- **`GET /api/tenants?search={string}&onlyActive={bool}`** → Retorna `200 OK` (`TenantResponse[]`)
- **`GET /api/tenants/{id}`** → Retorna `200 OK` (`TenantResponse`)
- **`PUT /api/tenants/{id}`** (`UpdateTenantRequest` — sem `document`) → Retorna `200 OK` (`TenantResponse`)
- **`DELETE /api/tenants/{id}`** → Retorna `204 No Content` (ou `409 Conflict` se possuir contrato ativo)
  ```typescript
  export interface TenantResponse {
    id: string;
    fullName: string;
    document: string;
    email: string;
    phone: string;
    additionalInfo: string | null;
    isActive: boolean;
    createdAt: string;
  }
  ```

### 7.4. Módulo 4: Imóveis (`/api/properties`)
- **`POST /api/properties`** (`CreatePropertyRequest`) → Retorna `201 Created` (`PropertyResponse`)
- **`GET /api/properties?status={PropertyStatus}&ownerId={Guid}&search={string}`** → Retorna `200 OK` (`PropertyResponse[]`)
- **`GET /api/properties/{id}`** → Retorna `200 OK` (`PropertyResponse`)
- **`PUT /api/properties/{id}`** (`UpdatePropertyRequest` — sem `ownerId`) → Retorna `200 OK` (`PropertyResponse`)
- **`PATCH /api/properties/{id}/status`** (`{ status: PropertyStatus }`) → Retorna `200 OK` (`PropertyResponse`)
  ```typescript
  export interface PropertyResponse {
    id: string;
    ownerId: string;
    ownerName: string;
    code: string;
    street: string;
    number: string;
    complement: string | null;
    neighborhood: string;
    city: string;
    state: string;
    zipCode: string;
    fullAddress: string;
    type: number; // PropertyType (1..6)
    status: number; // PropertyStatus (1=Available, 2=Rented, 3=Maintenance)
    suggestedRentAmount: number;
    defaultCommissionPercentage: number;
    notes: string | null;
    isActive: boolean;
    createdAt: string;
  }
  ```

### 7.5. Módulo 5: Contratos de Locação (`/api/contracts`)
- **`POST /api/contracts`** (`CreateLeaseContractRequest`) → Retorna `201 Created` (`LeaseContractResponse` já com todas as parcelas `charges` geradas)
- **`GET /api/contracts?status={ContractStatus}&propertyId={Guid}&tenantId={Guid}&expiringWithinDays={int}`** → Retorna `200 OK` (`LeaseContractResponse[]`)
- **`GET /api/contracts/{id}`** → Retorna `200 OK` (`LeaseContractResponse`)
- **`POST /api/contracts/{id}/terminate`** (`TerminateContractRequest`) → Retorna `200 OK` (`LeaseContractResponse`)
- **`POST /api/contracts/{id}/readjust`** (`ReadjustContractRequest`) → Retorna `200 OK` (`LeaseContractResponse`)
  ```typescript
  export interface CreateLeaseContractRequest {
    propertyId: string;
    tenantId: string;
    startDate: string; // 'YYYY-MM-DD'
    endDate: string;   // 'YYYY-MM-DD'
    dueDay: number;    // 1..31
    rentAmount: number;
    commissionPercentage: number;
    securityDepositAmount: number;
    penaltyPercentage: number;
    monthlyInterestPercentage: number;
    readjustmentIndex: number; // ReadjustmentIndex (1=IGPM, 2=IPCA, 3=INPC, 4=Fixed)
    notes?: string | null;
  }

  export interface TerminateContractRequest {
    reason: string;
  }

  export interface ReadjustContractRequest {
    readjustmentPercentage: number;
    effectiveFromDate?: string | null; // 'YYYY-MM-DD'
    notes?: string | null;
  }

  export interface ContractChargeSummaryItem {
    id: string;
    referenceYear: number;
    referenceMonth: number;
    dueDate: string;
    originalAmount: number;
    totalAmount: number;
    commissionAmount: number;
    netOwnerAmount: number;
    status: number; // ChargeStatus (1=Pending, 2=Paid, 3=Cancelled)
    paidAt: string | null;
    isTransferredToOwner: boolean;
  }

  export interface LeaseContractResponse {
    id: string;
    propertyId: string;
    propertyCode: string;
    propertyAddress: string;
    ownerId: string;
    ownerName: string;
    tenantId: string;
    tenantName: string;
    startDate: string;
    endDate: string;
    dueDay: number;
    rentAmount: number;
    commissionPercentage: number;
    securityDepositAmount: number;
    penaltyPercentage: number;
    monthlyInterestPercentage: number;
    readjustmentIndex: number;
    status: number; // ContractStatus (1=Active, 2=Expired, 3=Terminated)
    terminatedAt?: string | null;
    notes: string | null;
    isActive: boolean;
    createdAt: string;
    charges?: ContractChargeSummaryItem[];
  }
  ```

### 7.6. Módulo 6: Calendário Financeiro, Pagamentos, Repasses & Inadimplência (`/api/charges`)
- **`GET /api/charges/calendar?year={int}&month={int}`** → Retorna `200 OK` (`CalendarMonthResponse`)
- **`GET /api/charges/{id}`** → Retorna `200 OK` (`RentChargeDetailResponse`)
- **`POST /api/charges/{id}/pay`** (`PayChargeRequest`) → Retorna `200 OK` (`RentChargeDetailResponse`)
- **`POST /api/charges/{id}/transfer-to-owner`** (`TransferToOwnerRequest`) → Retorna `200 OK` (`RentChargeDetailResponse`)
- **`GET /api/charges/overdue`** → Retorna `200 OK` (`OverdueSummaryResponse`)
- **`PATCH /api/charges/{id}/notes`** (`UpdateChargeNotesRequest`) → Retorna `200 OK` (`RentChargeDetailResponse`)
  ```typescript
  export interface CalendarMonthResponse {
    year: number;
    month: number;
    totalExpected: number;
    totalPaid: number;
    totalOverdue: number;
    totalCommissionExpected: number;
    totalNetOwnerExpected: number;
    totalChargesCount: number;
    items: CalendarChargeItemResponse[];
  }

  export interface CalendarChargeItemResponse {
    chargeId: string;
    leaseContractId: string;
    propertyId: string;
    propertyAddress: string;
    tenantName: string;
    ownerName: string;
    dueDate: string;
    originalAmount: number;
    updatedTotalAmount: number;
    commissionPercentage: number;
    commissionAmount: number;
    netOwnerAmount: number;
    status: number;       // ChargeStatus (1=Pending, 2=Paid, 3=Cancelled)
    visualStatus: number; // CalendarVisualStatus (1=Paid, 2=DueSoon, 3=Overdue, 4=Upcoming)
    daysOverdue: number;
    isTransferredToOwner: boolean;
  }

  export interface RentChargeDetailResponse {
    id: string;
    leaseContractId: string;
    propertyId: string;
    propertyAddress: string;
    ownerId: string;
    ownerName: string;
    ownerPixKey: string | null;
    tenantId: string;
    tenantName: string;
    tenantPhone: string;
    referenceYear: number;
    referenceMonth: number;
    dueDate: string;
    originalAmount: number;
    penaltyAmount: number;
    interestAmount: number;
    discountAmount: number;
    totalAmount: number;
    suggestedUpdatedTotalAmount: number;
    commissionPercentage: number;
    commissionAmount: number;
    netOwnerAmount: number;
    status: number;
    visualStatus: number;
    daysOverdue: number;
    paidAt: string | null;
    paidAmount: number | null;
    paymentMethod: string | null;
    isTransferredToOwner: boolean;
    transferredToOwnerAt: string | null;
    notes: string | null;
    createdAt: string;
  }

  export interface PayChargeRequest {
    paidAt: string;
    penaltyAmount?: number | null;
    interestAmount?: number | null;
    discountAmount?: number | null;
    paymentMethod: string;
    notes?: string | null;
  }

  export interface TransferToOwnerRequest {
    transferredAt: string;
    notes?: string | null;
  }

  export interface UpdateChargeNotesRequest {
    notes: string;
  }

  export interface OverdueChargeItemResponse {
    chargeId: string;
    leaseContractId: string;
    propertyId: string;
    propertyAddress: string;
    tenantId: string;
    tenantName: string;
    tenantPhone: string;
    ownerName: string;
    referenceYear: number;
    referenceMonth: number;
    dueDate: string;
    daysOverdue: number;
    originalAmount: number;
    penaltyAmount: number;
    interestAmount: number;
    updatedTotalAmount: number;
    notes: string | null;
  }

  export interface OverdueSummaryResponse {
    totalOriginalOverdueAmount: number;
    totalUpdatedOverdueAmount: number;
    overdueChargesCount: number;
    overdueContractsCount: number;
    items: OverdueChargeItemResponse[];
  }
  ```

### 7.7. Módulo 7: Dashboard Executivo, Extrato do Proprietário & Alertas (`/api/dashboard`)
- **`GET /api/dashboard/summary?year={int}&month={int}`** → Retorna `200 OK` (`MonthlyDashboardResponse`)
- **`GET /api/dashboard/owner-statement/{ownerId}?year={int}&month={int}`** → Retorna `200 OK` (`OwnerStatementResponse`)
- **`GET /api/dashboard/alerts`** → Retorna `200 OK` (`OperationalAlertsResponse`)
  ```typescript
  export interface MonthlyDashboardResponse {
    year: number;
    month: number;
    totalExpectedRent: number;
    totalReceivedRent: number;
    totalPendingRent: number;
    totalOverdueRentInMonth: number;
    totalAccumulatedOverdueRent: number;
    expectedCommission: number;
    realizedCommission: number;
    netOwnerPendingTransfer: number;
    netOwnerTransferred: number;
    totalProperties: number;
    rentedProperties: number;
    availableProperties: number;
    maintenanceProperties: number;
  }

  export interface OwnerStatementItemResponse {
    chargeId: string;
    propertyId: string;
    propertyAddress: string;
    tenantName: string;
    dueDate: string;
    grossRentAmount: number;
    commissionPercentage: number;
    commissionAmount: number;
    netOwnerAmount: number;
    status: number;
    paidAt: string | null;
    isTransferredToOwner: boolean;
    transferredToOwnerAt: string | null;
  }

  export interface OwnerStatementResponse {
    ownerId: string;
    ownerName: string;
    ownerDocument: string;
    ownerPixKey: string | null;
    ownerBankName: string | null;
    ownerBankAgency: string | null;
    ownerBankAccount: string | null;
    year: number;
    month: number;
    totalGrossExpected: number;
    totalGrossReceived: number;
    totalCommissionRetained: number;
    totalNetPendingTransfer: number;
    totalNetTransferred: number;
    items: OwnerStatementItemResponse[];
  }

  export interface ChargeAlertItemResponse {
    chargeId: string;
    leaseContractId: string;
    propertyAddress: string;
    tenantName: string;
    tenantPhone: string;
    ownerName: string;
    ownerPixKey: string | null;
    dueDate: string;
    amount: number;
    netOwnerAmount: number;
    daysDifference: number;
  }

  export interface ContractAlertItemResponse {
    contractId: string;
    propertyAddress: string;
    tenantName: string;
    ownerName: string;
    startDate: string;
    endDate: string;
    currentRentAmount: number;
    readjustmentIndex: number;
    daysUntilEnd: number;
    monthsActive: number;
  }

  export interface OperationalAlertsResponse {
    dueSoonCharges: ChargeAlertItemResponse[];
    overdueCharges: ChargeAlertItemResponse[];
    pendingOwnerTransfers: ChargeAlertItemResponse[];
    expiringContracts: ContractAlertItemResponse[];
    readjustmentEligibleContracts: ContractAlertItemResponse[];
  }
  ```

---

## 💻 8. Blueprints de Código Base (CQRS, Interceptor RFC 7807 e Validador Módulo 11)

Para garantir padronização arquitetural absoluta, o Agente Desenvolvedor deve utilizar estes blocos base na implementação:

### 8.1. Contratos Base CQRS (`src/app/application/cqrs/`)
```typescript
// command.interface.ts
import { Observable } from 'rxjs';

export interface ICommand<TResult = void> {
  readonly __commandBrand?: TResult;
}

export interface ICommandHandler<TCommand extends ICommand<TResult>, TResult = void> {
  execute(command: TCommand): Observable<TResult>;
}

// query.interface.ts
import { Observable } from 'rxjs';

export interface IQuery<TResult> {
  readonly __queryBrand?: TResult;
}

export interface IQueryHandler<TQuery extends IQuery<TResult>, TResult> {
  execute(query: TQuery): Observable<TResult>;
}
```

### 8.2. Interceptor Global RFC 7807 `ProblemDetails` (`src/app/infrastructure/http/problem-details.interceptor.ts`)
```typescript
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../../presentation/shared/services/toast.service';
import { TokenStorageService } from '../storage/token-storage.service';

export interface ProblemDetailsPayload {
  status?: number;
  title?: string;
  detail?: string;
  errors?: Array<{ campo: string; mensagem: string }>;
}

export const problemDetailsInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const router = inject(Router);
  const tokenStorage = inject(TokenStorageService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const problem = err.error as ProblemDetailsPayload | undefined;

      if (err.status === 401) {
        tokenStorage.clear();
        toast.error(problem?.detail || 'Sessão expirada ou credenciais inválidas.');
        router.navigate(['/login']);
      } else if (err.status === 400 && problem?.errors?.length) {
        const firstMsg = problem.errors.map(e => `${e.mensagem}`).join(' | ');
        toast.warning(firstMsg, problem.title || 'Dados inválidos');
      } else if (err.status === 404 || err.status === 409) {
        toast.error(problem?.detail || 'Operação não permitida pela regra de negócio.', problem?.title);
      } else {
        toast.error(problem?.detail || 'Ocorreu um erro inesperado de comunicação com a API.');
      }

      return throwError(() => err);
    })
  );
};
```

### 8.3. Fluxo de Navegação Inteligente (Atalhos Cruzados Obrigatórios)
1. **Do Proprietário → para Imóveis:** Na lista de Proprietários (`/proprietarios`), clicar no badge `"X imóveis"` navega para `/imoveis?ownerId={id}` já aplicando o filtro daquele proprietário.
2. **Do Proprietário → para Extrato PDF:** Na lista de Proprietários, clicar em `"Extrato do Mês"` abre o demonstrativo contábil (`GET /api/dashboard/owner-statement/{ownerId}`) pronto para impressão.
3. **Do Imóvel Disponível → para Novo Contrato:** Na lista de Imóveis (`/imoveis`), um imóvel `Available` possui a ação `"Alugar / Criar Contrato"`, que abre o modal de contrato já preenchendo `propertyId`, `rentAmount = suggestedRentAmount` e `commissionPercentage = defaultCommissionPercentage`.
4. **Da Tela Principal (Alerta de Reajuste) → para Reajuste do Contrato:** No bloco lateral direito de alertas (`readjustmentEligibleContracts`), clicar em `"Reajustar"` abre o modal de reajuste (`POST /api/contracts/{id}/readjust`).
5. **Da Tela Principal (Alerta de Repasse Pendente) → para Repasse ao Proprietário:** No bloco lateral direito (`pendingOwnerTransfers`), clicar em `"Repassar Pix"` abre o Drawer de Raio-X da cobrança (`GET /api/charges/{id}`) já destacando a chave Pix do proprietário e o botão de confirmação (`POST /api/charges/{id}/transfer-to-owner`).

---

## 🗺️ 9. Roadmap Tático Passo a Passo para o Agente Desenvolvedor (`TASK-FE-01` a `TASK-FE-14`)

> **Regra de Execução:** O Agente Desenvolvedor deve executar as tarefas abaixo na ordem exata de dependências. Ao final de cada Task, `ng build` deve compilar com **zero erros**.

| Sprint | Task | Escopo de Implementação | Status |
| :---: | :---: | :--- | :---: |
| **Sprint 1: Fundação, Clean Arch & CQRS** | **`TASK-FE-01`** | Criar projeto Angular Standalone (`sensatez-ui/`) + TailwindCSS + configurar Design Tokens (`_tokens.scss` com variáveis Dark Mode dos Anexos 1/2 e Light Mode do Anexo 3 + `_print.scss`). | ✅ Concluído |
| | **`TASK-FE-02`** | **Camada `domain`**: Criar todos os 6 Enums (com dicionário PT-BR e cores), Interfaces/Models dos 7 módulos, `DocumentValidator` (CPF/CNPJ Módulo 11) e as 7 interfaces abstratas de `Repository`. | ✅ Concluído |
| | **`TASK-FE-03`** | **Camada `application/cqrs`**: Implementar `ICommand`, `IQuery`, `CommandBus` e `QueryBus` no Angular DI. | ✅ Concluído |
| | **`TASK-FE-04`** | **Camada `infrastructure`**: Implementar `TokenStorageService`, `ThemeService`, `jwt.interceptor.ts`, `problem-details.interceptor.ts` (RFC 7807) e os 7 `Http*Repository` conectando em `http://localhost:5114/api`. | ✅ Concluído |
| **Sprint 2: Design System Reutilizável & Shell** | **`TASK-FE-05`** | **Componentes Shared (`presentation/shared/components`)**: Criar `<app-status-badge>`, `<app-kpi-metric-card>`, `<app-status-summary-strip>`, `<app-underline-tabs>`, `<app-pill-tabs>`, `<app-toast-container>`, `<app-pix-copy-button>`, `<app-whatsapp-button>` e Pipes (`cpfCnpj`, `phoneBr`, `cepBr`). | ✅ Concluído |
| | **`TASK-FE-06`** | **Tela 1 — Login (`/login` — Anexo 1)**: Implementar `LoginCommand`, `AuthStore`, `auth.guard.ts` e a página de Login fiel ao Anexo 1 traduzida para PT-BR com botão de tema Sol/Lua. | ✅ Concluído |
| | **`TASK-FE-07`** | **Main Layout Shell (`presentation/layout` — Anexo 2)**: Implementar Sidebar colapsável com busca, badge vermelha de inadimplência, mini-card de ocupação da carteira no rodapé, perfil do operador e sino de alertas no topo. | ✅ Concluído |
| **Sprint 3: Tela Principal Consolidada (Telas 2, 3 e 4)** | **`TASK-FE-08`** | **CQRS & Store da Tela Principal (`financial-hub`)**: Implementar Queries (`GetCalendarMonthQuery`, `GetMonthlySummaryQuery`, `GetOperationalAlertsQuery`, `GetOverdueChargesQuery`, `GetChargeDetailQuery`), Commands (`PayChargeCommand`, `TransferToOwnerCommand`, `UpdateChargeNotesCommand`) e `FinancialHubStore` com Signals. | ✅ Concluído |
| | **`TASK-FE-09`** | **Tela Principal — Abas 1 e 2 (`/painel` — Anexo 2)**: Implementar Header de competência, faixa de 5 KPI Cards, Coluna Central com `<app-charge-agenda-card>` + filtros do semáforo (Aba 1), Grade Mensal de Calendário (Aba 2) e Coluna Direita com os 2 blocos de Alertas Operacionais (`pendingOwnerTransfers`, `dueSoonCharges`, `expiringContracts`, `readjustmentEligibleContracts`). | ✅ Concluído |
| | **`TASK-FE-10`** | **Tela Principal — Aba 3 (Inadimplência — Tela 4) & Aba 4 (Executiva — Tela 3) + Drawer de Raio-X**: Implementar a visão de Inadimplência integrada, gráficos de ocupação e o `<app-charge-xray-drawer>` permitindo Dar Baixa no pagamento, Confirmar Repasse via Pix e anotar cobrança. | ✅ Concluído |
| **Sprint 4: Telas de Gestão (Padrão Anexo 3)** | **`TASK-FE-11`** | **Tela 6 — Carteira de Imóveis (`/imoveis` — Anexo 3)**: Implementar Commands/Queries de Imóveis e a página fiel ao Anexo 3 (`UnderlineTabs`, `StatusSummaryStrip`, filtros em pills, tabela com ícone/endereço/status e modais de Criar/Editar/Alternar Manutenção e atalho "Alugar Imóvel"). | ✅ Concluído |
| | **`TASK-FE-12`** | **Tela 5 — Gestão de Contratos (`/contratos` — Padrão Anexo 3)**: Implementar Commands/Queries de Contratos, listagem estilo Anexo 3, Modal de Novo Contrato (com autopreenchimento de aluguel/comissão ao escolher imóvel e botões `+12m / +24m / +30m`) e Drawer de Detalhes com tabela de parcelas, Modal de Reajuste Anual e Modal de Rescisão. | ✅ Concluído |
| | **`TASK-FE-13`** | **Tela 7 — Proprietários & Extrato Mensal (`/proprietarios` — Padrão Anexo 3)**: Implementar Commands/Queries de Proprietários, tabela com cópia de Pix e badge `"X imóveis"`, modal de cadastro (com CPF/CNPJ Módulo 11) e o **Modal/Relatório de Extrato Mensal de Repasse (`GET /api/dashboard/owner-statement/{ownerId}`)** pronto para impressão/PDF. | ✅ Concluído |
| | **`TASK-FE-14`** | **Tela 8 — Inquilinos (`/inquilinos` — Padrão Anexo 3) & Atalhos Cruzados de UX**: Implementar Commands/Queries de Inquilinos, Drawer de Histórico de Contratos do Inquilino e validar todos os 5 atalhos cruzados entre telas (Proprietário → Imóveis, Proprietário → Extrato, Imóvel → Novo Contrato, Alerta → Reajuste, Alerta → Repasse Pix). | ✅ Concluído |
