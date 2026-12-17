# 🎨 Guia Completo de Funcionalidades, Endpoints e Especificação de Telas — Sensatez (Frontend MVP)

> **Objetivo deste documento:** Servir como **documento-mestre de referência (Prompt Context / Spec)** para projetar e gerar o **Frontend do MVP Sensatez**.  
> Aqui estão documentadas **todas as funções existentes no Backend (.NET 10)**, seus **contratos exatos de API (Requests, Responses, Query Params, Regras de Negócio)** e **tudo o que pode ser criado em cada tela** para aproveitar 100% da inteligência já pronta na API.

---

## 1. 🔌 Configurações Globais de Conexão & Padronização

### 1.1. URL Base e Autenticação
- **Base URL (Desenvolvimento):** `http://localhost:5114` (ou `https://localhost:7122`)
- **Documentação OpenAPI / Scalar:** `http://localhost:5114/scalar/v1`
- **CORS:** Já habilitado na API (`SensatezCorsPolicy` permitindo qualquer origem, método e header).
- **Autenticação JWT Bearer:**
  - Header padrão para rotas autenticadas: `Authorization: Bearer <token>`
  - Usuário Admin criado automaticamente no banco (Seed):
    - **E-mail:** `admin@sensatez.com.br`
    - **Senha:** `Admin@2026!`

---

### 1.2. Tratamento Global de Erros no Frontend (Padrão RFC 7807 `ProblemDetails`)
Toda exceção lançada pelo backend (`ExceptionHandlingMiddleware`) retorna um JSON padronizado com `Content-Type: application/problem+json`. O cliente HTTP do Frontend (Axios / Fetch interceptor) pode tratar todos os erros com um único componente de Toast / Form Error:

| HTTP Status | Tipo de Exceção no Backend | Quando ocorre | Exemplo de Payload Retornado |
| :---: | :--- | :--- | :--- |
| **`400`** | `ValidationException` (FluentValidation) | Campos inválidos no formulário (ex: CPF inválido, e-mail mal formatado, valor <= 0). | `{ "status": 400, "title": "Dados inválidos", "detail": "...", "errors": [{ "campo": "Document", "mensagem": "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido..." }] }` |
| **`401`** | `UnauthorizedAccessException` | Credenciais incorretas no login ou token JWT expirado/ausente. | `{ "status": 401, "title": "Não autorizado", "detail": "E-mail ou senha inválidos." }` |
| **`404`** | `NotFoundException` | ID de proprietário, inquilino, imóvel, contrato ou cobrança não existe. | `{ "status": 404, "title": "Recurso não encontrado", "detail": "Imóvel não encontrado." }` |
| **`409`** | `BusinessRuleException` / `DbUpdateException` | Violação de regra de negócio (ex: CPF duplicado, imóvel já locado, tentar repassar aluguel não pago). | `{ "status": 409, "title": "Regra de negócio violada", "detail": "Este imóvel já possui um contrato de locação ativo." }` |

> 💡 **Dica de Ouro para o Frontend:** Quando `status === 400`, percorra o array `response.data.errors` (`{ campo, mensagem }`) para marcar os inputs correspondentes em vermelho no formulário (`React Hook Form` / `Formik` / `VeeValidate`). Quando `status === 409` ou `404`, exiba `response.data.detail` diretamente em um Toast de alerta ao usuário!

---

### 1.3. Dicionário de Enumerações (Para Badges, Selects e Cores no Frontend)

> **Atenção:** Nos JSONs de Request/Response da API, os Enums podem ser trafegados pelo seu valor numérico ou mapeados no Frontend conforme a tabela abaixo:

| Enum | Valor Int | Nome Técnico | Label Sugerido (PT-BR) | Cor / Badge Sugerida na UI |
| :--- | :---: | :--- | :--- | :--- |
| **`PropertyType`** | `1` | `House` | Casa | Azul claro |
| | `2` | `Apartment` | Apartamento | Índigo |
| | `3` | `CommercialRoom` | Sala Comercial | Roxo |
| | `4` | `Warehouse` | Galpão | Âmbar |
| | `5` | `Land` | Terreno | Esmeralda |
| | `6` | `Other` | Outro | Cinza |
| **`PropertyStatus`** | `1` | `Available` | Disponível | 🟢 Verde (`bg-emerald-100 text-emerald-800`) |
| | `2` | `Rented` | Alugado | 🔵 Azul (`bg-blue-100 text-blue-800`) |
| | `3` | `Maintenance` | Em Manutenção | 🟠 Laranja (`bg-amber-100 text-amber-800`) |
| **`ContractStatus`** | `1` | `Active` | Vigente / Ativo | 🟢 Verde |
| | `2` | `Expired` | Vencido / Expirado | 🟡 Amarelo |
| | `3` | `Terminated` | Rescindido / Encerrado | 🔴 Vermelho / Cinza |
| **`ReadjustmentIndex`** | `1` | `IGPM` | IGP-M | Neutro |
| | `2` | `IPCA` | IPCA | Neutro |
| | `3` | `INPC` | INPC | Neutro |
| | `4` | `Fixed` | Fixo / Sem Índice | Neutro |
| **`ChargeStatus`** | `1` | `Pending` | Em Aberto | Amarelo / Cinza |
| | `2` | `Paid` | Pago | 🟢 Verde |
| | `3` | `Cancelled` | Cancelado | Cinza Riscado |
| **`CalendarVisualStatus`** | `1` | `Paid` | Pago | 🟢 **Verde** (`#10B981` - Aluguel quitado) |
| | `2` | `DueSoon` | Vence em Breve | 🟡 **Amarelo** (`#F59E0B` - Vence hoje ou em até 5 dias) |
| | `3` | `Overdue` | Atrasado | 🔴 **Vermelho** (`#EF4444` - Vencido e não pago) |
| | `4` | `Upcoming` | A Vencer | ⚪ **Cinza** (`#6B7280` - Vence em mais de 5 dias) |

---

## 2. 📚 Catálogo Completo de Funcionalidades e Endpoints da API

Abaixo estão listados todos os **7 módulos** e os **26 endpoints** implementados no projeto, com a explicação exata do que cada função faz nos bastidores e os contratos JSON de entrada e saída.

---

### 🔐 Módulo 1: Autenticação (`AuthController` — `/api/auth`)

#### 1. `POST /api/auth/login`
- **Função no Backend (`AuthService.LoginAsync`):** Valida formato de e-mail/senha, busca usuário ativo por e-mail, verifica hash de senha via `BCrypt` e assina um token JWT HS256 válido por 12 horas.
- **Request Body (`LoginRequest`):**
  ```json
  {
    "email": "admin@sensatez.com.br",
    "password": "Admin@2026!"
  }
  ```
- **Response `200 OK` (`LoginResponse`):**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresAt": "2026-11-06T15:00:00Z",
    "fullName": "Administrador Sensatez",
    "email": "admin@sensatez.com.br"
  }
  ```

---

### 👤 Módulo 2: Proprietários (`OwnersController` — `/api/owners`)

#### 2. `POST /api/owners`
- **Função no Backend (`OwnerService.CreateAsync`):** Valida CPF (11 dígitos) ou CNPJ (14 dígitos) com cálculo matemático Módulo 11 (`DocumentValidator`), impede documento duplicado (`409 Conflict`) e cadastra o proprietário com seus dados bancários e chave Pix para futuros repasses.
- **Request Body (`CreateOwnerRequest`):**
  ```json
  {
    "fullName": "Carlos Eduardo Ferreira",
    "document": "12345678909",
    "email": "carlos@email.com",
    "phone": "11999998888",
    "pixKey": "12345678909",
    "bankName": "Banco Inter",
    "bankAgency": "0001",
    "bankAccount": "1234567-8",
    "notes": "Prefere receber repasse todo dia 15 via Pix."
  }
  ```
- **Response `201 Created` (`OwnerResponse`):**
  ```json
  {
    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "fullName": "Carlos Eduardo Ferreira",
    "document": "12345678909",
    "email": "carlos@email.com",
    "phone": "11999998888",
    "pixKey": "12345678909",
    "bankName": "Banco Inter",
    "bankAgency": "0001",
    "bankAccount": "1234567-8",
    "notes": "Prefere receber repasse todo dia 15 via Pix.",
    "propertiesCount": 0,
    "isActive": true,
    "createdAt": "2026-11-06T03:00:00Z"
  }
  ```

#### 3. `GET /api/owners`
- **Função no Backend (`OwnerService.GetAllAsync`):** Lista proprietários ordenados por nome, já contabilizando a quantidade de imóveis ativos vinculados (`propertiesCount`).
- **Query Params Opcionais:**
  - `search` (`string`): Filtra simultaneamente por Nome, CPF/CNPJ ou E-mail.
  - `onlyActive` (`bool`, padrão `true`): Se `false`, traz também proprietários inativados.
- **Response `200 OK`:** `OwnerResponse[]`

#### 4. `GET /api/owners/{id}`
- **Função no Backend (`OwnerService.GetByIdAsync`):** Retorna os dados completos de um proprietário específico.
- **Response `200 OK`:** `OwnerResponse`

#### 5. `PUT /api/owners/{id}`
- **Função no Backend (`OwnerService.UpdateAsync`):** Atualiza dados cadastrais, contato, chave Pix e conta bancária do proprietário (o CPF/CNPJ é imutável por segurança contábil).
- **Request Body (`UpdateOwnerRequest`):**
  ```json
  {
    "fullName": "Carlos Eduardo Ferreira",
    "email": "novoemail@email.com",
    "phone": "11988887777",
    "pixKey": "carlos@email.com",
    "bankName": "Itaú",
    "bankAgency": "1234",
    "bankAccount": "99887-1",
    "notes": "Chave Pix alterada para e-mail."
  }
  ```
- **Response `200 OK`:** `OwnerResponse`

#### 6. `DELETE /api/owners/{id}`
- **Função no Backend (`OwnerService.DeactivateAsync`):** Realiza a inativação lógica (`IsActive = false`). **Regra de proteção:** Bloqueia com `409 Conflict` se o proprietário possuir imóveis ativos ou contratos vigentes vinculados.
- **Response:** `204 No Content`

---

### 👥 Módulo 3: Inquilinos (`TenantsController` — `/api/tenants`)

#### 7. `POST /api/tenants`
- **Função no Backend (`TenantService.CreateAsync`):** Valida CPF/CNPJ via Módulo 11, verifica unicidade do documento (`409 Conflict`) e cria o inquilino.
- **Request Body (`CreateTenantRequest`):**
  ```json
  {
    "fullName": "Mariana Souza Lima",
    "document": "98765432100",
    "email": "mariana@email.com",
    "phone": "11977776666",
    "additionalInfo": "Renda comprovada, trabalha Home Office."
  }
  ```
- **Response `201 Created` (`TenantResponse`):**
  ```json
  {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "fullName": "Mariana Souza Lima",
    "document": "98765432100",
    "email": "mariana@email.com",
    "phone": "11977776666",
    "additionalInfo": "Renda comprovada, trabalha Home Office.",
    "isActive": true,
    "createdAt": "2026-11-06T03:05:00Z"
  }
  ```

#### 8. `GET /api/tenants`
- **Função no Backend (`TenantService.GetAllAsync`):** Lista inquilinos ordenados alfabeticamente.
- **Query Params Opcionais:**
  - `search` (`string`): Filtra por Nome, CPF/CNPJ ou E-mail.
  - `onlyActive` (`bool`, padrão `true`).
- **Response `200 OK`:** `TenantResponse[]`

#### 9. `GET /api/tenants/{id}`
- **Função no Backend (`TenantService.GetByIdAsync`):** Busca detalhes de um inquilino.
- **Response `200 OK`:** `TenantResponse`

#### 10. `PUT /api/tenants/{id}`
- **Função no Backend (`TenantService.UpdateAsync`):** Atualiza nome, e-mail, telefone e informações adicionais do inquilino.
- **Request Body (`UpdateTenantRequest`):** `{ "fullName": "...", "email": "...", "phone": "...", "additionalInfo": "..." }`
- **Response `200 OK`:** `TenantResponse`

#### 11. `DELETE /api/tenants/{id}`
- **Função no Backend (`TenantService.DeactivateAsync`):** Inativa o inquilino (`IsActive = false`). **Regra de proteção:** Bloqueia com `409 Conflict` se o inquilino tiver contrato de locação ativo (`Active`).
- **Response:** `204 No Content`

---

### 🏠 Módulo 4: Imóveis (`PropertiesController` — `/api/properties`)

#### 12. `POST /api/properties`
- **Função no Backend (`PropertyService.CreateAsync`):** Verifica se o proprietário existe e está ativo, valida CEP (8 dígitos), UF (2 letras), valor sugerido de aluguel (> 0) e cria o imóvel com status inicial `Available` (`1`).
- **Request Body (`CreatePropertyRequest`):**
  ```json
  {
    "ownerId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "code": "IMO-001",
    "street": "Rua das Palmeiras",
    "number": "450",
    "complement": "Apto 82 - Bloco B",
    "neighborhood": "Jardim Paulista",
    "city": "São Paulo",
    "state": "SP",
    "zipCode": "01420000",
    "type": 2,
    "suggestedRentAmount": 2500.00,
    "defaultCommissionPercentage": 10.00,
    "notes": "2 vagas de garagem, aceita pet de pequeno porte."
  }
  ```
- **Response `201 Created` (`PropertyResponse`):**
  ```json
  {
    "id": "8a1b2c3d-1111-2222-3333-444455556666",
    "ownerId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "ownerName": "Carlos Eduardo Ferreira",
    "code": "IMO-001",
    "street": "Rua das Palmeiras",
    "number": "450",
    "complement": "Apto 82 - Bloco B",
    "neighborhood": "Jardim Paulista",
    "city": "São Paulo",
    "state": "SP",
    "zipCode": "01420000",
    "fullAddress": "Rua das Palmeiras, 450 - Jardim Paulista, São Paulo/SP",
    "type": 2,
    "status": 1,
    "suggestedRentAmount": 2500.00,
    "defaultCommissionPercentage": 10.00,
    "notes": "2 vagas de garagem, aceita pet de pequeno porte.",
    "isActive": true,
    "createdAt": "2026-11-06T03:10:00Z"
  }
  ```

#### 13. `GET /api/properties`
- **Função no Backend (`PropertyService.GetAllAsync`):** Lista todos os imóveis ativos já trazendo `ownerName` e `fullAddress` prontos para exibição em tabelas ou cards.
- **Query Params Opcionais:**
  - `status` (`PropertyStatus`: `1=Available`, `2=Rented`, `3=Maintenance`)
  - `ownerId` (`Guid`): Filtra imóveis de um proprietário específico
  - `search` (`string`): Filtra por Código (`IMO-001`), Rua, Bairro ou Cidade
- **Response `200 OK`:** `PropertyResponse[]`

#### 14. `GET /api/properties/{id}`
- **Função no Backend (`PropertyService.GetByIdAsync`):** Retorna os detalhes completos de um imóvel.
- **Response `200 OK`:** `PropertyResponse`

#### 15. `PUT /api/properties/{id}`
- **Função no Backend (`PropertyService.UpdateAsync`):** Atualiza endereço, código interno, tipo, aluguel sugerido, comissão padrão e observações do imóvel.
- **Request Body (`UpdatePropertyRequest`):** Mesmo formato do `CreatePropertyRequest` (sem `ownerId`).
- **Response `200 OK`:** `PropertyResponse`

#### 16. `PATCH /api/properties/{id}/status`
- **Função no Backend (`PropertyService.UpdateStatusAsync`):** Permite alternar manualmente um imóvel livre entre `Available` (`1`) e `Maintenance` (`3`). **Regra de proteção:** Bloqueia com `409 Conflict` se tentar alterar manualmente para `Rented` (`2`) ou se tentar tirar de `Rented` sem rescindir o contrato.
- **Request Body (`UpdatePropertyStatusRequest`):** `{ "status": 3 }`
- **Response `200 OK`:** `PropertyResponse`

---

### 📝 Módulo 5: Contratos de Locação & Motor Gerador de Parcelas (`ContractsController` — `/api/contracts`)

#### 17. `POST /api/contracts`
- **Função no Backend (`LeaseContractService.CreateAsync`):**
  1. Verifica se o imóvel existe, está ativo e não está em manutenção.
  2. Garante exclusividade: bloqueia (`409 Conflict`) se o imóvel já tiver um contrato `Active`.
  3. Verifica se o inquilino existe e está ativo.
  4. Muda automaticamente o status do imóvel para `Rented` (`2`).
  5. **Gera automaticamente todas as parcelas mensais (`RentCharge`)** do mês de `startDate` até `endDate`, ajustando dias 30/31 em fevereiro (`CalculateDueDate`) e já calculando para cada parcela a comissão da imobiliária (`CommissionAmount`) e o valor líquido do proprietário (`NetOwnerAmount`).
- **Request Body (`CreateLeaseContractRequest`):**
  ```json
  {
    "propertyId": "8a1b2c3d-1111-2222-3333-444455556666",
    "tenantId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "startDate": "2026-11-01",
    "endDate": "2027-10-31",
    "dueDay": 10,
    "rentAmount": 2500.00,
    "commissionPercentage": 10.00,
    "securityDepositAmount": 7500.00,
    "penaltyPercentage": 2.00,
    "monthlyInterestPercentage": 1.00,
    "readjustmentIndex": 1,
    "notes": "Caução de 3 aluguéis depositada."
  }
  ```
- **Response `201 Created` (`LeaseContractResponse`):** Retorna os dados completos do contrato + array `charges` com todas as 12 (ou 30) parcelas criadas!

#### 18. `GET /api/contracts`
- **Função no Backend (`LeaseContractService.GetAllAsync`):** Lista contratos com dados do imóvel, proprietário, inquilino e resumo de parcelas.
- **Query Params Opcionais:**
  - `status` (`ContractStatus`: `1=Active`, `2=Expired`, `3=Terminated`)
  - `propertyId` (`Guid`): Histórico de contratos de um imóvel específico
  - `tenantId` (`Guid`): Contratos de um inquilino específico
  - `expiringWithinDays` (`int`, ex: `45`): Filtra contratos ativos que vencem nos próximos X dias
- **Response `200 OK`:** `LeaseContractResponse[]`

#### 19. `GET /api/contracts/{id}`
- **Função no Backend (`LeaseContractService.GetByIdAsync`):** Retorna o contrato e todas as suas parcelas ordenadas por vencimento (`DueDate`).
- **Response `200 OK`:** `LeaseContractResponse`

#### 20. `POST /api/contracts/{id}/terminate`
- **Função no Backend (`LeaseContractService.TerminateAsync`):**
  1. Muda o status do contrato para `Terminated` (`3`) e grava `terminatedAt` + motivo nas notas.
  2. Libera automaticamente o imóvel de volta para `Available` (`1`).
  3. Cancela (`Status = Cancelled`) todas as parcelas futuras ainda `Pending` com vencimento posterior à data de hoje, preservando intacto o histórico passado e eventuais parcelas já vencidas!
- **Request Body (`TerminateContractRequest`):**
  ```json
  {
    "reason": "Entrega das chaves amigável após 8 meses."
  }
  ```
- **Response `200 OK`:** `LeaseContractResponse`

#### 21. `POST /api/contracts/{id}/readjust`
- **Função no Backend (`LeaseContractService.ReadjustAsync`):**
  1. Aplica o percentual de reajuste informado (ex: `+4.50%`) sobre o `rentAmount` do contrato.
  2. Atualiza automaticamente todas as parcelas futuras ainda `Pending` (a partir de `effectiveFromDate` ou da data atual), recalculando `originalAmount`, `totalAmount`, `commissionAmount` e `netOwnerAmount`!
- **Request Body (`ReadjustContractRequest`):**
  ```json
  {
    "readjustmentPercentage": 4.50,
    "effectiveFromDate": "2027-11-01",
    "notes": "Reajuste anual IGP-M acumulado."
  }
  ```
- **Response `200 OK`:** `LeaseContractResponse`

---

### 📅 Módulo 6: Calendário Financeiro, Pagamentos, Repasses & Inadimplência (`ChargesController` — `/api/charges`)

#### 22. `GET /api/charges/calendar?year=2026&month=11`
- **Função no Backend (`RentChargeService.GetCalendarMonthAsync`):** É o motor da **Tela Principal do Sistema**. Retorna todas as cobranças do mês/ano escolhido (ou do mês atual se omitido), calculando em tempo real:
  - O **Semáforo Visual (`visualStatus`)**: Verde (`1=Paid`), Amarelo (`2=DueSoon`), Vermelho (`3=Overdue`) ou Cinza (`4=Upcoming`).
  - Os dias em atraso (`daysOverdue`) e o valor atualizado com multa e juros *pro rata die* (`updatedTotalAmount`) caso esteja atrasado.
  - Os 5 somatórios consolidados do mês no cabeçalho da resposta.
- **Response `200 OK` (`CalendarMonthResponse`):**
  ```json
  {
    "year": 2026,
    "month": 11,
    "totalExpected": 15000.00,
    "totalPaid": 5000.00,
    "totalOverdue": 2558.33,
    "totalCommissionExpected": 1500.00,
    "totalNetOwnerExpected": 13558.33,
    "totalChargesCount": 6,
    "items": [
      {
        "chargeId": "9b1c2d3e-...",
        "leaseContractId": "...",
        "propertyId": "...",
        "propertyAddress": "Rua das Palmeiras, 450 - Jardim Paulista, São Paulo/SP",
        "tenantName": "Mariana Souza Lima",
        "ownerName": "Carlos Eduardo Ferreira",
        "dueDate": "2026-11-10",
        "originalAmount": 2500.00,
        "updatedTotalAmount": 2500.00,
        "commissionPercentage": 10.00,
        "commissionAmount": 250.00,
        "netOwnerAmount": 2250.00,
        "status": 1,
        "visualStatus": 2,
        "daysOverdue": 0,
        "isTransferredToOwner": false
      }
    ]
  }
  ```

#### 23. `GET /api/charges/{id}`
- **Função no Backend (`RentChargeService.GetByIdAsync`):** Abre todos os detalhes da parcela clicada no calendário, incluindo **Chave Pix do Proprietário (`ownerPixKey`)**, **Telefone do Inquilino (`tenantPhone`)** e o **Valor Sugerido Atualizado (`suggestedUpdatedTotalAmount`)** já com multa e juros calculados caso esteja vencido.
- **Response `200 OK` (`RentChargeDetailResponse`):**
  ```json
  {
    "id": "9b1c2d3e-...",
    "leaseContractId": "...",
    "propertyId": "...",
    "propertyAddress": "Rua das Palmeiras, 450 - Jardim Paulista, São Paulo/SP",
    "ownerId": "...",
    "ownerName": "Carlos Eduardo Ferreira",
    "ownerPixKey": "12345678909",
    "tenantId": "...",
    "tenantName": "Mariana Souza Lima",
    "tenantPhone": "11977776666",
    "referenceYear": 2026,
    "referenceMonth": 11,
    "dueDate": "2026-11-10",
    "originalAmount": 2500.00,
    "penaltyAmount": 50.00,
    "interestAmount": 8.33,
    "discountAmount": 0.00,
    "totalAmount": 2500.00,
    "suggestedUpdatedTotalAmount": 2558.33,
    "commissionPercentage": 10.00,
    "commissionAmount": 250.00,
    "netOwnerAmount": 2250.00,
    "status": 1,
    "visualStatus": 3,
    "daysOverdue": 10,
    "paidAt": null,
    "paidAmount": null,
    "paymentMethod": null,
    "isTransferredToOwner": false,
    "transferredToOwnerAt": null,
    "notes": null,
    "createdAt": "2026-11-06T03:15:00Z"
  }
  ```

#### 24. `POST /api/charges/{id}/pay`
- **Função no Backend (`RentChargeService.PayChargeAsync`):** Realiza a **Baixa Manual de Pagamento**.
  - Se o aluguel estiver atrasado e o usuário não informar `penaltyAmount`/`interestAmount`, aplica automaticamente a multa e os juros calculados até a data do pagamento.
  - Se o operador informar valores customizados de `penaltyAmount`, `interestAmount` ou `discountAmount` (ex: acordo para isentar juros), o sistema respeita os valores informados, recalcula o split (`totalAmount`, `commissionAmount`, `netOwnerAmount`) e muda a parcela para `Paid` (🟢 Verde no Calendário!).
- **Request Body (`PayChargeRequest`):**
  ```json
  {
    "paidAt": "2026-11-06T14:30:00Z",
    "penaltyAmount": 50.00,
    "interestAmount": 8.33,
    "discountAmount": 0.00,
    "paymentMethod": "Pix",
    "notes": "Comprovante Pix recebido pelo WhatsApp."
  }
  ```
- **Response `200 OK`:** `RentChargeDetailResponse`

#### 25. `POST /api/charges/{id}/transfer-to-owner`
- **Função no Backend (`RentChargeService.MarkAsTransferredToOwnerAsync`):** Registra que a imobiliária já transferiu o `netOwnerAmount` (valor líquido) para a conta/Pix do proprietário. **Regra de proteção:** Bloqueia com `409 Conflict` se tentar repassar um aluguel que ainda está `Pending` (não pago pelo inquilino) ou se já tiver sido repassado antes.
- **Request Body (`TransferToOwnerRequest`):**
  ```json
  {
    "transferredAt": "2026-11-06T16:00:00Z",
    "notes": "Pix enviado para chave CPF do proprietário."
  }
  ```
- **Response `200 OK`:** `RentChargeDetailResponse`

#### 26. `GET /api/charges/overdue`
- **Função no Backend (`RentChargeService.GetOverdueChargesAsync`):** Alimenta o **Painel de Inadimplência**. Busca todas as parcelas vencidas e não pagas de qualquer mês, calcula multa e juros *pro rata die* na data de hoje, ordena da mais atrasada para a mais recente (`DaysOverdue DESC`) e consolida o total original vs total atualizado com encargos.
- **Response `200 OK` (`OverdueSummaryResponse`):**
  ```json
  {
    "totalOriginalOverdueAmount": 5000.00,
    "totalUpdatedOverdueAmount": 5145.00,
    "overdueChargesCount": 2,
    "overdueContractsCount": 2,
    "items": [
      {
        "chargeId": "...",
        "leaseContractId": "...",
        "propertyId": "...",
        "propertyAddress": "Rua das Palmeiras, 450 - Jardim Paulista, São Paulo/SP",
        "tenantId": "...",
        "tenantName": "Mariana Souza Lima",
        "tenantPhone": "11977776666",
        "ownerName": "Carlos Eduardo Ferreira",
        "referenceYear": 2026,
        "referenceMonth": 10,
        "dueDate": "2026-10-10",
        "daysOverdue": 27,
        "originalAmount": 2500.00,
        "penaltyAmount": 50.00,
        "interestAmount": 22.50,
        "updatedTotalAmount": 2572.50,
        "notes": "Prometeu pagar até sexta-feira."
      }
    ]
  }
  ```

#### 27. `PATCH /api/charges/{id}/notes`
- **Função no Backend (`RentChargeService.UpdateNotesAsync`):** Atualiza o histórico/observações de cobrança de uma parcela (ex: *"Tentativa de contato via WhatsApp em 06/11, inquilino pediu prazo até dia 10"*).
- **Request Body (`UpdateChargeNotesRequest`):** `{ "notes": "Inquilino confirmou pagamento para amanhã." }`
- **Response `200 OK`:** `RentChargeDetailResponse`

---

### 📊 Módulo 7: Dashboard Executivo, Extrato do Proprietário & Central de Alertas (`DashboardController` — `/api/dashboard`)

#### 28. `GET /api/dashboard/summary?year=2026&month=11`
- **Função no Backend (`DashboardService.GetMonthlySummaryAsync`):** Calcula todos os KPIs gerenciais da imobiliária no mês e os indicadores de ocupação da carteira de imóveis.
- **Response `200 OK` (`MonthlyDashboardResponse`):**
  ```json
  {
    "year": 2026,
    "month": 11,
    "totalExpectedRent": 25000.00,
    "totalReceivedRent": 18000.00,
    "totalPendingRent": 7000.00,
    "totalOverdueRentInMonth": 2558.33,
    "totalAccumulatedOverdueRent": 5145.00,
    "expectedCommission": 2500.00,
    "realizedCommission": 1800.00,
    "netOwnerPendingTransfer": 4500.00,
    "netOwnerTransferred": 11700.00,
    "totalProperties": 12,
    "rentedProperties": 10,
    "availableProperties": 1,
    "maintenanceProperties": 1
  }
  ```

#### 29. `GET /api/dashboard/owner-statement/{ownerId}?year=2026&month=11`
- **Função no Backend (`DashboardService.GetOwnerStatementAsync`):** Gera o **Extrato Mensal de Repasse do Proprietário** (pronto para exibir em tela ou imprimir em PDF). Traz os dados bancários/Pix do proprietário, lista todos os imóveis dele que têm cobrança no mês, mostra o aluguel bruto, a comissão retida pela imobiliária, o valor líquido e se já foi repassado ou não.
- **Response `200 OK` (`OwnerStatementResponse`):**
  ```json
  {
    "ownerId": "...",
    "ownerName": "Carlos Eduardo Ferreira",
    "ownerDocument": "12345678909",
    "ownerPixKey": "12345678909",
    "ownerBankName": "Banco Inter",
    "ownerBankAgency": "0001",
    "ownerBankAccount": "1234567-8",
    "year": 2026,
    "month": 11,
    "totalGrossExpected": 5000.00,
    "totalGrossReceived": 2500.00,
    "totalCommissionRetained": 250.00,
    "totalNetPendingTransfer": 2250.00,
    "totalNetTransferred": 0.00,
    "items": [
      {
        "chargeId": "...",
        "propertyId": "...",
        "propertyAddress": "Rua das Palmeiras, 450 - Jardim Paulista, São Paulo/SP",
        "tenantName": "Mariana Souza Lima",
        "dueDate": "2026-11-10",
        "grossRentAmount": 2500.00,
        "commissionPercentage": 10.00,
        "commissionAmount": 250.00,
        "netOwnerAmount": 2250.00,
        "status": 2,
        "paidAt": "2026-11-06T14:30:00Z",
        "isTransferredToOwner": false,
        "transferredToOwnerAt": null
      }
    ]
  }
  ```

#### 30. `GET /api/dashboard/alerts`
- **Função no Backend (`DashboardService.GetAlertsAsync`):** Retorna as **5 listas de alertas operacionais ativos** para a imobiliária agir imediatamente:
  1. `dueSoonCharges`: Aluguéis que vencem hoje ou nos próximos 5 dias (`daysDifference` = dias até vencer).
  2. `overdueCharges`: Aluguéis atrasados com valor já corrigido (`daysDifference` = dias em atraso).
  3. `pendingOwnerTransfers`: Aluguéis **já pagos pelo inquilino** cujo repasse líquido ao proprietário ainda está pendente (`daysDifference` = dias desde que o inquilino pagou).
  4. `expiringContracts`: Contratos ativos que chegam ao fim nos próximos 45 dias (`daysUntilEnd`).
  5. `readjustmentEligibleContracts`: Contratos ativos que completaram aniversário de 12, 24, 36... meses (`monthsActive`) e estão elegíveis a reajuste anual!

---

## 3. 🖥️ Arquitetura de Telas do Frontend MVP (O que Criar em Cada Tela)

Para aproveitar **100% das funções criadas no Backend**, o Frontend do MVP deve ser estruturado com um **Layout Sidebar + Topbar** contendo um sino de notificações (alimentado por `GET /api/dashboard/alerts`) e **8 Telas Principais**:

```mermaid
flowchart LR
    Login["🔐 1. Tela de Login\n(/login)"] --> Layout["🧭 Layout Principal\n(Sidebar + Sino de Alertas)"]
    Layout --> Cal["📅 2. Calendário Financeiro\n(/calendario - Tela Inicial)"]
    Layout --> Dash["📊 3. Dashboard & Alertas\n(/dashboard)"]
    Layout --> Over["🚨 4. Inadimplência\n(/inadimplencia)"]
    Layout --> Cont["📝 5. Contratos\n(/contratos)"]
    Layout --> Prop["🏠 6. Imóveis\n(/imoveis)"]
    Layout --> Own["👤 7. Proprietários & Extrato\n(/proprietarios)"]
    Layout --> Ten["👥 8. Inquilinos\n(/inquilinos)"]
```

---

### 🔐 Tela 1: Login (`/login`)
- **Endpoints utilizados:** `POST /api/auth/login`
- **O que colocar na tela:**
  - Card centralizado com a identidade visual **Sensatez Administração Imobiliária**.
  - Inputs de `E-mail` e `Senha` com botão **"Entrar no Sistema"**.
  - Ao autenticar com sucesso, salvar `token`, `fullName`, `email` e `expiresAt` no `localStorage`/cookie e redirecionar para `/calendario`.

---

### 📅 Tela 2: Calendário Financeiro Mensal (`/calendario` — Tela Principal / Home)
- **Endpoints utilizados:**
  - `GET /api/charges/calendar?year={year}&month={month}`
  - `GET /api/charges/{id}`
  - `POST /api/charges/{id}/pay`
  - `POST /api/charges/{id}/transfer-to-owner`
  - `PATCH /api/charges/{id}/notes`
- **O que criar na tela para aproveitar tudo:**
  1. **Seletor de Competência (Mês / Ano):** Botões `< Mês Anterior`, `Novembro 2026`, `Próximo Mês >` e botão `Hoje`.
  2. **Faixa de 5 Mini-Cards no Topo (Resumo do Mês):**
     - 💰 **Total Previsto:** `totalExpected`
     - 🟢 **Total Recebido:** `totalPaid`
     - 🔴 **Total em Atraso no Mês:** `totalOverdue`
     - 🏢 **Comissão Prevista (Imobiliária):** `totalCommissionExpected`
     - 🤝 **Líquido dos Proprietários:** `totalNetOwnerExpected`
  3. **Filtros Rápidos por Semáforo (Pills/Tabs):**
     - `Todos` | 🟢 `Pagos` | 🟡 `Vencendo em até 5 dias` | 🔴 `Atrasados` | ⚪ `A Vencer` | `Repasse Pendente (!isTransferredToOwner && status == Paid)`
  4. **Alternador de Visualização (Visão Grade de Calendário vs Visão Lista/Tabela):**
     - Cada item (`CalendarChargeItemResponse`) exibe uma **borda lateral ou badge na cor do `visualStatus`** (Verde, Amarelo, Vermelho, Cinza), dia de vencimento (`dueDate`), endereço do imóvel, nome do inquilino, valor (`updatedTotalAmount`) e um ícone indicando se já foi repassado ao proprietário (`isTransferredToOwner`).
  5. **Drawer / Modal Lateral ao Clicar em um Card (`GET /api/charges/{id}`):**
     - Exibe o **Raio-X Completo do Aluguel**:
       - Dados do Imóvel, Proprietário (com botão **"Copiar Chave Pix"** ao lado de `ownerPixKey`) e Inquilino (com botão **"Chamar no WhatsApp"** usando `https://wa.me/55{tenantPhone}`).
       - **Decomposição Financeira:** Valor Base (`originalAmount`), Multa (`penaltyAmount`), Juros (`interestAmount`), Desconto (`discountAmount`), Total Atualizado (`suggestedUpdatedTotalAmount`), Comissão da Imobiliária (`commissionAmount` / `commissionPercentage%`) e **Valor Líquido do Proprietário (`netOwnerAmount`)**.
       - **Ação 1 — Botão "Registrar Pagamento (Dar Baixa)"** *(visível se `status == Pending`)*:
         - Abre formulário pré-preenchido com `penaltyAmount`, `interestAmount` e `discountAmount = 0`, permitindo ao operador editar valores caso tenha feito acordo, selecionar `paymentMethod` (`Pix`, `Boleto`, `Transferência`, `Dinheiro`) e salvar via `POST /api/charges/{id}/pay`.
       - **Ação 2 — Botão "Confirmar Repasse ao Proprietário"** *(visível se `status == Paid && !isTransferredToOwner`)*:
         - Exibe em destaque: *"Valor líquido a transferir: R$ 2.250,00 para Chave Pix: 12345678909"*. Ao clicar, chama `POST /api/charges/{id}/transfer-to-owner`.
       - **Ação 3 — Bloco de Anotações Rápidas (`PATCH /api/charges/{id}/notes`):**
         - Textarea para salvar observações de negociação/cobrança sem sair do calendário.

---

### 📊 Tela 3: Dashboard Executivo & Central de Alertas (`/dashboard`)
- **Endpoints utilizados:**
  - `GET /api/dashboard/summary?year={year}&month={month}`
  - `GET /api/dashboard/alerts`
- **O que criar na tela para aproveitar tudo:**
  1. **Seção 1 — KPIs de Caixa e Receita da Imobiliária:**
     - Card **Receita Bruta de Aluguéis:** Barra de progresso comparando `totalReceivedRent` vs `totalExpectedRent` (mostrando quanto falta entrar `totalPendingRent`).
     - Card **Resultado da Imobiliária (Comissões):** Comparativo `realizedCommission` (já no caixa) vs `expectedCommission` (previsto no mês).
     - Card **Controle de Repasses aos Proprietários:** Destaque para `netOwnerPendingTransfer` (*"Valor em conta aguardando repasse aos proprietários"*) vs `netOwnerTransferred` (*"Já repassado no mês"*).
     - Card **Inadimplência:** `totalOverdueRentInMonth` (no mês) e `totalAccumulatedOverdueRent` (acumulado geral da carteira).
  2. **Seção 2 — Ocupação da Carteira de Imóveis (Gráfico Donut / Barra):**
     - Total de Imóveis (`totalProperties`) dividido em:
       - 🔵 Locados (`rentedProperties`)
       - 🟢 Disponíveis (`availableProperties`)
       - 🟠 Em Manutenção (`maintenanceProperties`)
  3. **Seção 3 — Central de Alertas Acionáveis (`GET /api/dashboard/alerts`):**
     - Painel dividido em **5 Abas ou Colunas de Ação Rápida**:
       - 🤝 **Repasses Pendentes (`pendingOwnerTransfers`):** Aluguéis que o inquilino já pagou, mas a imobiliária ainda não transferiu ao proprietário (com botão direto para abrir a cobrança e marcar como repassado).
       - 🔴 **Aluguéis em Atraso (`overdueCharges`):** Lista com dias de atraso e valor corrigido.
       - 🟡 **Vencendo nos Próximos 5 Dias (`dueSoonCharges`):** Lista para envio preventivo de lembrete.
       - ⏳ **Contratos Próximos do Fim (`expiringContracts`):** Contratos que vencem nos próximos 45 dias (`daysUntilEnd`), permitindo acionar renovação.
       - 📈 **Contratos em Mês de Reajuste Anual (`readjustmentEligibleContracts`):** Contratos que completaram 12/24/36 meses (`monthsActive`), já com botão **"Aplicar Reajuste"** que abre o modal do contrato!

---

### 🚨 Tela 4: Painel de Inadimplência & Cobrança (`/inadimplencia`)
- **Endpoints utilizados:**
  - `GET /api/charges/overdue`
  - `PATCH /api/charges/{id}/notes`
  - `POST /api/charges/{id}/pay`
- **O que criar na tela:**
  1. **4 Cards de Destaque no Topo:**
     - **Total Original Vencido:** `totalOriginalOverdueAmount`
     - **Total Corrigido (c/ Multa + Juros Hoje):** `totalUpdatedOverdueAmount`
     - **Parcelas em Atraso:** `overdueChargesCount`
     - **Contratos Inadimplentes:** `overdueContractsCount`
  2. **Tabela / Lista de Cobrança Ativa (ordenada automaticamente pelo maior atraso `daysOverdue`):**
     - Colunas: Badge vermelha `X dias em atraso`, Competência (`referenceMonth/referenceYear`), Vencimento (`dueDate`), Imóvel (`propertyAddress`), Inquilino (`tenantName`), Valor Original, Multa + Juros acumulados, **Valor Atualizado (`updatedTotalAmount`)** e Última Anotação (`notes`).
     - **Botões de Ação na Linha:**
       - 💬 **Botão WhatsApp:** Abre conversa com o inquilino (`tenantPhone`) já com mensagem pré-formatada: *"Olá {tenantName}, identificamos em aberto o aluguel ref. {month}/{year} do imóvel {propertyAddress}..."*
       - 📝 **Editar Anotação de Cobrança:** Chama `PATCH /api/charges/{id}/notes` para registrar a promessa de pagamento.
       - ✅ **Registrar Acordo / Baixa:** Abre o modal de pagamento (`POST /api/charges/{id}/pay`).

---

### 📝 Tela 5: Gestão de Contratos de Locação (`/contratos`)
- **Endpoints utilizados:**
  - `GET /api/contracts` (filtros: `status`, `propertyId`, `tenantId`, `expiringWithinDays`)
  - `POST /api/contracts`
  - `GET /api/contracts/{id}`
  - `POST /api/contracts/{id}/readjust`
  - `POST /api/contracts/{id}/terminate`
- **O que criar na tela:**
  1. **Barra de Filtros:** Status (`Todos`, `Ativos`, `Rescindidos`, `Vencidos`), Select de Imóvel, Select de Inquilino e Checkbox *"Vencendo nos próximos 45 dias"*.
  2. **Modal "Novo Contrato de Locação" (`POST /api/contracts`):**
     - Select de **Imóvel Disponível** (carregado via `GET /api/properties?status=1`).
       - *Automação de UX:* Ao selecionar o imóvel, preencher automaticamente os campos `rentAmount` com o `suggestedRentAmount` do imóvel e `commissionPercentage` com o `defaultCommissionPercentage` do imóvel!
     - Select de **Inquilino** (carregado via `GET /api/tenants`).
     - Campos: `Data de Início`, `Data de Término` (botões de atalho: `+12 meses`, `+24 meses`, `+30 meses`), `Dia de Vencimento (1 a 31)`, `Valor do Aluguel`, `% Comissão`, `Valor da Caução`, `% Multa (padrão 2%)`, `% Juros Mensal (padrão 1%)`, `Índice de Reajuste (IGPM, IPCA, INPC, Fixo)`.
     - Preview antes de salvar: *"Ao confirmar, o imóvel mudará para Locado e X parcelas mensais serão geradas automaticamente no Calendário Financeiro."*
  3. **Drawer / Página de Detalhes do Contrato (`GET /api/contracts/{id}`):**
     - Cabeçalho com resumo do contrato, imóvel, proprietário e inquilino.
     - **Tabela de Todas as Parcelas do Contrato (`charges`):** Mostra cada mês da vigência, vencimento, aluguel, comissão, líquido do proprietário e status (`Pending`, `Paid`, `Cancelled`).
     - **Botão "Reajustar Aluguel" (`POST /api/contracts/{id}/readjust`):** Modal onde informa `% de Reajuste` (ex: `4,5%`), data de início da vigência do novo valor e observação; recalcula todas as parcelas futuras em aberto instantaneamente!
     - **Botão "Rescindir / Encerrar Contrato" (`POST /api/contracts/{id}/terminate`):** Modal de confirmação pedindo o motivo da rescisão; libera o imóvel para `Disponível` e cancela as parcelas futuras.

---

### 🏠 Tela 6: Carteira de Imóveis (`/imoveis`)
- **Endpoints utilizados:**
  - `GET /api/properties` (filtros: `status`, `ownerId`, `search`)
  - `POST /api/properties`
  - `PUT /api/properties/{id}`
  - `PATCH /api/properties/{id}/status`
- **O que criar na tela:**
  - Filtros por Status (`Disponível`, `Alugado`, `Em Manutenção`), por Proprietário (`ownerId`) e busca por texto (`search`).
  - Cards ou Tabela de Imóveis exibindo: Código (`IMO-001`), Tipo (`Casa`, `Apartamento`...), Endereço Completo (`fullAddress`), Nome do Proprietário (`ownerName`), Valor Sugerido de Aluguel, `% Comissão Padrão` e Badge de Status.
  - **Botão Rápido "Colocar/Tirar de Manutenção" (`PATCH /api/properties/{id}/status`):** Visível nos imóveis que não estão `Rented`, alternando entre `Available` e `Maintenance`.
  - **Botão "Criar Contrato" direto no Card do Imóvel Disponível:** Abre o modal de Novo Contrato já com aquele imóvel selecionado!

---

### 👤 Tela 7: Proprietários & Extrato Mensal de Repasse (`/proprietarios`)
- **Endpoints utilizados:**
  - `GET /api/owners` (`search`, `onlyActive`)
  - `POST /api/owners`
  - `PUT /api/owners/{id}`
  - `DELETE /api/owners/{id}`
  - `GET /api/dashboard/owner-statement/{ownerId}?year={year}&month={month}`
- **O que criar na tela:**
  1. **Listagem de Proprietários:** Nome, CPF/CNPJ formatado, Telefone (com link WhatsApp), E-mail, Dados Bancários / Chave Pix (com botão copiar) e Badge com `propertiesCount` (*"3 imóveis"*).
  2. **Modal de Cadastro / Edição:** Com validação de CPF/CNPJ e campos dedicados para Banco, Agência, Conta e Chave Pix.
  3. **🌟 Funcionalidade Estrela — Modal / Tela "Extrato de Repasse do Proprietário" (`GET /api/dashboard/owner-statement/{ownerId}`):**
     - Ao clicar em **"Ver Extrato Mensal"** na linha de qualquer proprietário:
     - Seleciona Mês/Ano e exibe um **Demonstrativo Contábil Limpo (pronto para `window.print()` / PDF)** contendo:
       - Cabeçalho com Nome, CPF/CNPJ e Dados Bancários/Pix do Proprietário.
       - 4 Totais do Proprietário no mês: `Total Bruto Recebido`, `Comissão Retida pela Imobiliária`, `Líquido Pendente de Repasse` e `Líquido Já Repassado`.
       - Tabela discriminando imóvel por imóvel do proprietário: Inquilino, Vencimento, Valor Bruto, `% e R$ da Comissão`, **Valor Líquido do Proprietário** e status do repasse (`Pago em DD/MM` ou `Pendente`).

---

### 👥 Tela 8: Inquilinos (`/inquilinos`)
- **Endpoints utilizados:**
  - `GET /api/tenants` (`search`, `onlyActive`)
  - `POST /api/tenants`
  - `PUT /api/tenants/{id}`
  - `DELETE /api/tenants/{id}`
  - `GET /api/contracts?tenantId={id}` (para ver histórico de contratos do inquilino)
- **O que criar na tela:**
  - Busca instantânea por Nome, CPF/CNPJ ou E-mail.
  - Tabela com Nome, CPF/CNPJ formatado, E-mail, Telefone (link direto para WhatsApp) e Informações Complementares (`additionalInfo`).
  - Drawer de detalhes do inquilino que chama `GET /api/contracts?tenantId={id}` para listar os contratos ativos e passados daquele inquilino.
  - Botão de Inativar (`DELETE /api/tenants/{id}`) com tratamento automático do erro `409 Conflict` caso o inquilino ainda possua contrato ativo.

---

## 4. 🚀 Fluxo de Navegação Inteligente Sugerido (UX de Produção)

Para tornar o Frontend extremamente fluido para o operador da imobiliária, conecte as telas através destes atalhos cruzados que a API já suporta:

1. **Do Proprietário → para Imóveis:** Na lista de Proprietários, clicar no badge `"X imóveis"` abre `/imoveis?ownerId={id}` já filtrado.
2. **Do Proprietário → para Extrato:** Na lista de Proprietários, clicar em `"Extrato do Mês"` abre o demonstrativo (`GET /api/dashboard/owner-statement/{ownerId}`).
3. **Do Imóvel Disponível → para Novo Contrato:** Na lista de Imóveis, um imóvel `Available` tem o botão `"Alugar Imóvel"`, que abre o modal de contrato já trazendo `propertyId`, `suggestedRentAmount` e `defaultCommissionPercentage`.
4. **Do Dashboard (Alerta de Reajuste) → para Reajuste do Contrato:** Na aba de alertas de aniversário de 12 meses (`readjustmentEligibleContracts`), clicar em `"Reajustar"` abre o modal `POST /api/contracts/{id}/readjust`.
5. **Do Dashboard (Alerta de Repasse Pendente) → para Repasse ao Proprietário:** Na aba `pendingOwnerTransfers`, clicar em `"Repassar"` abre o card da cobrança (`GET /api/charges/{id}`) já exibindo a chave Pix do proprietário e o botão de confirmação (`POST /api/charges/{id}/transfer-to-owner`).

