# 📋 Especificação Técnica & Refinamento de Requisitos — Sensatez (MVP)

> **Origem:** Refinamento técnico do documento bruto enviado pelo cliente (`Sistema de Gestão de Locações Imobiliárias`).  
> **Objetivo deste documento:** Traduzir a visão de negócio do cliente em **entidades de domínio, regras de negócio exatas, contratos de API e arquitetura de banco de dados**, delimitando um **MVP enxuto e funcional para Produção (Fase 1)** dentro da arquitetura `.NET 10 Clean Architecture` do projeto **Sensatez**.

---

## 1. 🔍 Diagnóstico e Refinamentos Arquiteturais sobre o Pedido do Cliente

No documento original do cliente, algumas informações estavam agrupadas como se fossem uma coisa só (como ocorre em planilhas de Excel). Para que o sistema funcione em produção sem perda de histórico, fizemos **3 ajustes estruturais importantes**:

1. **Desacoplamento entre `Imóvel` e `Contrato de Locação`:**
   - *Como o cliente descreveu:* Colocou "Inquilino atual", "Início/Fim do contrato", "Dia de vencimento" e "Caução" dentro do cadastro do Imóvel.
   - *Como modelamos no sistema:* Separamos **Imóvel (`Property`)** de **Contrato (`LeaseContract`)**. Um imóvel é um bem físico permanente vinculado a um Proprietário; já o contrato é temporário e vincula `Imóvel + Inquilino` por um período. Assim, quando um inquilino sai e outro entra, o histórico de contratos e pagamentos antigos permanece intacto.
2. **Geração Automática das Cobranças Mensais (`RentCharge`):**
   - Ao cadastrar e ativar um contrato (ex: 12 ou 30 meses), o sistema já gera as parcelas mensais (`RentCharge`) da vigência. Isso permite que o **Calendário Financeiro** mostre imediatamente tanto o mês atual quanto os meses passados e futuros, sem depender de rotinas manuais todo dia 1º.
3. **Status Visual Calculado Dinamicamente (Semáforo do Calendário):**
   - O banco de dados armazena o estado real da cobrança (`Pending`, `Paid`, `Cancelled`), enquanto o status visual pedido pelo cliente (**Verde, Amarelo, Vermelho, Cinza**) é calculado em tempo real com base na data de hoje (`DateTime.UtcNow.Date`) comparada ao `DueDate` (Vencimento). Assim, uma cobrança vira "Vermelha (Atrasada)" exatamente à meia-noite após o vencimento sem precisar de *cron job* para alterar coluna no banco.

---

## 2. 🗂️ Modelagem de Domínio (`Sensatez.Domain`)

### 2.1. Diagrama de Entidades (ER)

```mermaid
erDiagram
    OWNER ||--o{ PROPERTY : "possui"
    PROPERTY ||--o{ LEASE_CONTRACT : "possui histórico de"
    TENANT ||--o{ LEASE_CONTRACT : "aluga via"
    LEASE_CONTRACT ||--|{ RENT_CHARGE : "gera parcelas"
    RENT_CHARGE ||--o{ COLLECTION_NOTE : "registra cobranças"

    OWNER {
        Guid Id PK
        string FullName
        string Document "CPF ou CNPJ (Único)"
        string Email
        string Phone
        string PixKey
        string BankName
        string BankAgency
        string BankAccount
        string Notes
        bool IsActive
        DateTime CreatedAt
    }

    TENANT {
        Guid Id PK
        string FullName
        string Document "CPF ou CNPJ (Único)"
        string Email
        string Phone
        string AdditionalInfo
        bool IsActive
        DateTime CreatedAt
    }

    PROPERTY {
        Guid Id PK
        Guid OwnerId FK
        string Code "Código interno opcional (ex: IMO-001)"
        string Street
        string Number
        string Complement
        string Neighborhood
        string City
        string State
        string ZipCode
        PropertyType Type "House, Apartment, Commercial, Land, Other"
        PropertyStatus Status "Available, Rented, Maintenance"
        decimal SuggestedRentAmount
        decimal DefaultCommissionPercentage "Ex: 10.00 (%)"
        string Notes
        bool IsActive
        DateTime CreatedAt
    }

    LEASE_CONTRACT {
        Guid Id PK
        Guid PropertyId FK
        Guid TenantId FK
        DateOnly StartDate
        DateOnly EndDate
        int DueDay "Dia de vencimento (1 a 31)"
        decimal RentAmount "Valor mensal do aluguel"
        decimal CommissionPercentage "% da imobiliária neste contrato"
        decimal SecurityDepositAmount "Valor da caução (0 se não houver)"
        decimal PenaltyPercentage "Multa por atraso (ex: 2.00%)"
        decimal MonthlyInterestPercentage "Juros ao mês (ex: 1.00%)"
        ReadjustmentIndex ReadjustmentIndex "IGPM, IPCA, INPC, Fixed"
        ContractStatus Status "Active, Terminated, Expired"
        string Notes
        bool IsActive
        DateTime CreatedAt
    }

    RENT_CHARGE {
        Guid Id PK
        Guid LeaseContractId FK
        int ReferenceYear "Ex: 2026"
        int ReferenceMonth "Ex: 11"
        DateOnly DueDate "Data exata de vencimento"
        decimal OriginalAmount "Valor base do aluguel"
        decimal PenaltyAmount "Valor de multa aplicada"
        decimal InterestAmount "Valor de juros aplicados"
        decimal DiscountAmount "Descontos concedidos"
        decimal TotalAmount "Original + Multa + Juros - Desconto"
        decimal CommissionPercentage "% comissão congelado na parcela"
        decimal CommissionAmount "Valor da comissão da imobiliária"
        decimal NetOwnerAmount "Valor líquido do proprietário"
        ChargeStatus Status "Pending, Paid, Cancelled"
        DateTime PaidAt "Data/hora do recebimento"
        decimal PaidAmount "Valor efetivamente pago"
        string PaymentMethod "Manual, Pix, Boleto, Transfer"
        bool IsTransferredToOwner "Se já foi repassado ao proprietário"
        DateTime TransferredToOwnerAt "Data do repasse"
        string Notes "Observações de pagamento/inadimplência"
        string ExternalChargeId "Futuro: ID no Banco Inter"
        string Barcode "Futuro: Linha digitável"
        string PixCopyPaste "Futuro: Pix Copia e Cola"
        bool IsActive
        DateTime CreatedAt
    }
```

---

### 2.2. Enumerações de Domínio (`Sensatez.Domain/Enums`)

| Enum | Valores | Descrição |
| :--- | :--- | :--- |
| **`PropertyType`** | `House`, `Apartment`, `CommercialRoom`, `Warehouse`, `Land`, `Other` | Tipo do imóvel cadastrado. |
| **`PropertyStatus`** | `Available`, `Rented`, `Maintenance` | Situação atual do imóvel. |
| **`ContractStatus`** | `Active`, `Expired`, `Terminated` | Situação do contrato de locação. |
| **`ReadjustmentIndex`** | `IGPM`, `IPCA`, `INPC`, `Fixed` | Índice usado para reajuste anual. |
| **`ChargeStatus`** | `Pending`, `Paid`, `Cancelled` | Estado persistido da cobrança no banco. |
| **`CalendarVisualStatus`** | `Paid` (🟢 Verde), `DueSoon` (🟡 Amarelo), `Overdue` (🔴 Vermelho), `Upcoming` (⚪ Cinza) | Status calculado para o Calendário Financeiro. |

---

## 3. ⚙️ Regras de Negócio & Fórmulas Financeiras (Assinatura do MVP)

### RN01 — Cálculo Automático de Comissão e Líquido do Proprietário
Sempre que uma parcela (`RentCharge`) é gerada ou recalculada:
- **Fórmula base:**
  $$\text{ValorTotal} = \text{OriginalAmount} + \text{PenaltyAmount} + \text{InterestAmount} - \text{DiscountAmount}$$
  $$\text{CommissionAmount} = \text{Round}\left(\text{OriginalAmount} \times \frac{\text{CommissionPercentage}}{100}, 2\right)$$
  $$\text{NetOwnerAmount} = \text{ValorTotal} - \text{CommissionAmount}$$
- *Observação configurável:* Por padrão, a comissão incide sobre o valor base do aluguel (`OriginalAmount`), e eventuais acréscimos de multa/juros somam ao repasse líquido (ou podem ser parametrizados caso a imobiliária retenha percentual sobre encargos).

### RN02 — Semáforo de Cores do Calendário Financeiro
Para qualquer cobrança exibida no calendário, a cor/status visual segue a regra determinística baseada na data atual (`Today`):
- 🟢 **`Paid` (Verde):** `Status == ChargeStatus.Paid`.
- 🔴 **`Overdue` (Vermelho):** `Status == ChargeStatus.Pending` **e** `DueDate < Today`.
- 🟡 **`DueSoon` (Amarelo):** `Status == ChargeStatus.Pending` **e** `DueDate >= Today` **e** `DueDate <= Today.AddDays(5)` *(vence hoje ou nos próximos 5 dias)*.
- ⚪ **`Upcoming` (Cinza):** `Status == ChargeStatus.Pending` **e** `DueDate > Today.AddDays(5)`.

### RN03 — Cálculo de Atraso, Multa e Juros (Controle de Inadimplência)
Quando `Status == Pending` e `Today > DueDate`:
- **`DaysOverdue` (Dias em atraso):** `(Today - DueDate).Days`.
- **Multa moratória (`PenaltyAmount`):** Aplicada uma única vez a partir do 1º dia de atraso:
  $$\text{PenaltyAmount} = \text{Round}\left(\text{OriginalAmount} \times \frac{\text{PenaltyPercentage}}{100}, 2\right)$$
- **Juros de mora (`InterestAmount`):** Calculados *pro rata die* (proporcional aos dias de atraso):
  $$\text{TaxaDiaria} = \frac{\text{MonthlyInterestPercentage}}{30}$$
  $$\text{InterestAmount} = \text{Round}\left(\text{OriginalAmount} \times \frac{\text{TaxaDiaria}}{100} \times \text{DaysOverdue}, 2\right)$$
- Na hora de registrar o pagamento manual, o operador vê o valor atualizado sugerido, mas pode editar `PenaltyAmount`, `InterestAmount` ou `DiscountAmount` caso tenha feito um acordo com o inquilino.

### RN04 — Integridade de Locação e Vigência
1. **Exclusividade de Locação Ativa:** Um imóvel (`Property`) **não pode** possuir mais de um `LeaseContract` com status `Active` simultaneamente (dispara `BusinessRuleException` -> HTTP 409).
2. **Sincronização de Status do Imóvel:**
   - Ao criar um contrato `Active`, o imóvel vinculado muda automaticamente seu `PropertyStatus` para `Rented`.
   - Ao encerrar/rescindir o contrato (`Terminated` / `Expired`), o imóvel volta automaticamente para `Available` e as parcelas futuras ainda `Pending` com vencimento posterior à rescisão são marcadas como `Cancelled`.
3. **Datas de Vencimento em Meses Curtos:** Se o contrato tiver `DueDay = 30` ou `31`, em fevereiro a parcela é gerada automaticamente com vencimento no dia `28` (ou `29` em ano bissexto), usando `DateTime.DaysInMonth(year, month)`.

### RN05 — Unicidade de Documentos (CPF/CNPJ)
- Não é permitido cadastrar dois Proprietários com o mesmo CPF/CNPJ ativo, nem dois Inquilinos com o mesmo CPF/CNPJ ativo (`BusinessRuleException` -> HTTP 409).
- Uma mesma pessoa física/jurídica pode existir na tabela de Proprietários e na de Inquilinos caso seja ambos.

---

## 4. 🌐 Contratos de API do MVP (`Sensatez.Api`)

Abaixo estão os endpoints essenciais para colocar o MVP em produção:

### 4.1. Proprietários (`/api/owners`)
- `POST /api/owners` — Cadastra proprietário (Nome, CPF/CNPJ, Telefone, E-mail, Chave Pix/Dados bancários).
- `GET /api/owners` — Lista proprietários (com filtro por nome/documento e quantidade de imóveis).
- `GET /api/owners/{id}` — Detalhes do proprietário + lista de seus imóveis vinculados.
- `PUT /api/owners/{id}` — Atualiza dados cadastrais e bancários.
- `DELETE /api/owners/{id}` — Inativa proprietário (bloqueado se tiver imóveis com contrato ativo).

### 4.2. Inquilinos (`/api/tenants`)
- `POST /api/tenants` — Cadastra inquilino (Nome, CPF/CNPJ, Telefone, E-mail, Info complementar).
- `GET /api/tenants` — Lista inquilinos (com filtro de busca).
- `GET /api/tenants/{id}` — Detalhes do inquilino + contratos ativos/históricos.
- `PUT /api/tenants/{id}` — Atualiza dados do inquilino.
- `DELETE /api/tenants/{id}` — Inativa inquilino (bloqueado se tiver contrato ativo).

### 4.3. Imóveis (`/api/properties`)
- `POST /api/properties` — Cadastra imóvel vinculado a um `OwnerId`.
- `GET /api/properties` — Lista imóveis com filtros (`status`, `ownerId`, `search`).
- `GET /api/properties/{id}` — Detalhes completos do imóvel, proprietário, contrato vigente e inquilino atual.
- `PUT /api/properties/{id}` — Atualiza dados do imóvel.
- `PATCH /api/properties/{id}/status` — Altera disponibilidade (`Available` / `Maintenance`).

### 4.4. Contratos de Locação (`/api/contracts`)
- `POST /api/contracts` — Cria o contrato de locação, muda o imóvel para `Rented` e **gera automaticamente as parcelas mensais (`RentCharges`)** do período.
- `GET /api/contracts` — Lista contratos com filtros (`status`, `propertyId`, `tenantId`, `expiringWithinDays`).
- `GET /api/contracts/{id}` — Detalhes do contrato + lista de todas as parcelas geradas.
- `POST /api/contracts/{id}/terminate` — Encerra contrato antecipadamente e cancela cobranças futuras em aberto.
- `POST /api/contracts/{id}/readjust` — Aplica percentual de reajuste nas parcelas futuras em aberto, recalculando aluguel, comissão e líquido do proprietário.

### 4.5. Calendário Financeiro, Cobranças & Inadimplência (`/api/charges`)
- `GET /api/charges/calendar?year=2026&month=11` — **Endpoint principal da Tela Inicial**:
  - Retorna todas as cobranças do mês/ano solicitado já enriquecidas com:
    - Endereço resumido do imóvel, Nome do Inquilino, Nome do Proprietário
    - Valor do aluguel, Valor da comissão, Valor líquido do proprietário
    - Data de vencimento, Status visual (`Paid` / `DueSoon` / `Overdue` / `Upcoming`) e dias em atraso
    - Totais consolidados do mês no cabeçalho da resposta.
- `GET /api/charges/{id}` — Abre os detalhes completos do card clicado no calendário.
- `POST /api/charges/{id}/pay` — **Baixa Manual de Pagamento** (informa data do pagamento, valor pago, eventuais multas/juros/descontos e observação).
- `POST /api/charges/{id}/transfer-to-owner` — Registra que o repasse líquido já foi transferido ao proprietário.
- `GET /api/charges/overdue` — **Painel de Inadimplência**:
  - Retorna todas as cobranças vencidas e não pagas, ordenadas por maior tempo de atraso, com cálculo atualizado de multa + juros, total geral em aberto e histórico de observações de cobrança.
- `PATCH /api/charges/{id}/notes` — Adiciona observação/histórico de cobrança em um aluguel atrasado.

### 4.6. Relatórios Financeiros & Alertas (`/api/dashboard`)
- `GET /api/dashboard/summary?year=2026&month=11` — Retorna os indicadores (KPIs) financeiros do mês:
  - Total previsto no mês
  - Total efetivamente recebido
  - Total de comissões da imobiliária (previsto vs realizado)
  - Total líquido dos proprietários (pendente de repasse vs já repassado)
  - Total inadimplente no mês e acumulado geral
- `GET /api/dashboard/alerts` — Central de alertas ativos:
  - Aluguéis vencendo nos próximos 5 dias
  - Aluguéis em atraso
  - Contratos próximos do término (ex: próximos 30/60 dias)
  - Contratos que completaram 12 meses (elegíveis a reajuste anual)

---

## 5. 🗺️ Roadmap de Implementação por Fases

### 🚀 Fase 1 — MVP Core em Produção (Foco Imediato)
- [x] **1.1. Domínio & Banco de Dados:**
  - Criar Entidades (`Owner`, `Tenant`, `Property`, `LeaseContract`, `RentCharge`) e Enums em `Sensatez.Domain`.
  - Criar Configurations (Fluent API) em `Sensatez.Infra` e gerar a Migration inicial (`InitialCreate`).
- [x] **1.2. Cadastros Base (CRUD + Validações):**
  - Implementar Services, Repositories, Mappers, Validators e Controllers para `Owners`, `Tenants` e `Properties`.
- [x] **1.3. Motor de Contratos e Geração de Parcelas:**
  - Implementar criação de `LeaseContract` com geração automática de `RentCharges` e cálculo automático de comissão e repasse líquido.
- [x] **1.4. Calendário Financeiro, Baixa de Pagamentos e Inadimplência:**
  - Implementar consulta mensal/semanal do calendário com semáforo de cores, baixa manual de pagamento, marcação de repasse ao proprietário e listagem de inadimplentes com cálculo de multa/juros.
- [x] **1.5. Resumo Financeiro e Alertas:**
  - Implementar endpoints de Dashboard/Relatórios mensais e alertas de vencimento/reajuste.
- [x] **1.6. Autenticação (Segurança para Produção):**
  - Implementar login com JWT Bearer (`User` administrador) para proteger os endpoints em produção.

---

### 🏦 Fase 2 — Integração Bancária (Banco Inter API v2/v3)
- [ ] Configuração de Certificado Digital (`.pfx` / mTLS) e credenciais OAuth2 (`ClientId`, `ClientSecret`) da conta PJ do Banco Inter.
- [ ] Emissão de Boleto Híbrido (Código de Barras + QR Code Pix integrado) a partir de um `RentCharge`.
- [ ] Download do PDF oficial do boleto direto pelo sistema e cópia de linha digitável / Pix Copia e Cola.
- [ ] **Webhook / Polling de Conciliação Automática:** Receber notificação do Banco Inter quando o boleto/Pix for pago, dando baixa automática na parcela (`Status = Paid`) e atualizando o Calendário Financeiro para **Verde** sem intervenção humana.

---

### 💬 Fase 3 — Notificações, Anexos e Portais
- [ ] Upload de arquivos/documentos (PDF de contratos assinados, laudo de vistoria, documentos do imóvel) via S3 / Cloudflare R2 / Storage local.
- [ ] Exportação de relatórios financeiros e extrato de repasse do proprietário em PDF e Excel (`.xlsx`).
- [ ] Integração com WhatsApp (Evolution API / Z-API / WhatsApp Cloud API) e E-mail para envio automático de lembretes de vencimento e boletos.
- [ ] Portal de consulta para Proprietários (extrato de repasses) e Inquilinos (2ª via de boleto).

---

## 6. ❓ Pontos em Aberto para Validar / Incrementar

> Você pode editar diretamente este arquivo ou me responder para ajustarmos antes de codificar:

1. **Multa e Juros de atraso na Comissão:** Quando um inquilino paga com atraso (ex: R\$ 1.500,00 de aluguel + R\$ 45,00 de multa/juros = R\$ 1.545,00), a comissão de 10% da imobiliária incide apenas sobre o valor base do aluguel (R\$ 150,00) ou sobre o total pago com encargos (R\$ 154,50)? *(No documento acima, deixamos incidindo sobre o valor base por padrão, mas é fácil ajustar).*
2. **Quem recebe o boleto na conta bancária (Fase 2 - Banco Inter):** Todos os aluguéis caem primeiro na conta do Banco Inter da **Imobiliária** (que retém sua comissão e depois faz o Pix do valor líquido para o proprietário)? *(Esse é o fluxo padrão de administração imobiliária e casa perfeitamente com o controle de repasse `IsTransferredToOwner` que modelamos).*
3. **Frontend do MVP:** Além desta Web API em `.NET 10`, você pretende consumir esses endpoints com qual tecnologia de Frontend (React / Next.js, Angular, Vue, Blazor)?
