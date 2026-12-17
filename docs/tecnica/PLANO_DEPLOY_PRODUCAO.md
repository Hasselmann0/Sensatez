# 🚀 Plano de Deploy em Produção 100% Gratuito — Sensatez

Este documento reúne o passo a passo completo e os pré-requisitos técnicos do código para colocar o **Sensatez** no ar de forma permanente (**custo zero**, sem *free trial* com prazo de validade).

**Stack de Produção Escolhida:**
- **Frontend:** Cloudflare Pages (Angular 18 SPA — tráfego ilimitado, sem cartão)
- **Backend:** Koyeb *(principal)* ou Render *(alternativa)* via `Dockerfile` (.NET 10 Web API — sem cartão)
- **Banco de Dados:** Turso (`libSQL` / SQLite Edge — 9 GB grátis, 1B leituras/mês, sem cartão)
- **Keep-Alive:** Cron-job.org / UptimeRobot (para evitar hibernação do backend)

---

## 📋 Checklist Pré-Deploy: O que você precisa saber antes de criar as contas e configurar os sites

Use esta lista para preparar tudo antes de abrir os painéis na web. **Nenhum dos serviços abaixo exige cartão de crédito.**

### 1. Preparação Geral (Antes de abrir qualquer site)
- [ ] **Conta no GitHub** com o código do `Sensatez` já enviado (*push*) na branch `main`. Você usará o botão **"Continue with GitHub"** para criar conta rápido no Turso, Koyeb/Render e Cloudflare.
- [ ] **E-mail ativo** para confirmar a conta no `cron-job.org` e receber alertas caso a API caia.
- [ ] **Gerar sua nova chave JWT de produção** (mínimo 32 caracteres aleatórios — *não reutilize a de desenvolvimento do `appsettings.json`*).
- [ ] **Definir a senha real do Admin** para produção (`AdminSeed__Password` — *não deixe `Admin@2026!`*).

### 2. Para configurar o Turso (`turso.tech`)
- [ ] Saber que o login é feito direto com sua **conta do GitHub** (sem cartão).
- [ ] Ter definido o nome do banco (ex.: `sensatez-prod`) e a região: **`gru` (São Paulo)** para menor latência no Brasil.
- [ ] Ao criar o banco, anotar e guardar em local seguro os dois dados que vão para o Backend:
  - `TURSO_DATABASE_URL` (`libsql://...`)
  - `TURSO_AUTH_TOKEN` (`eyJ...`)
- [ ] *(Lembrete)* O código da API já deve estar adaptado para SQLite/libSQL em vez de `UseNpgsql` (ver Seção 0).

### 3. Para configurar o Backend no Koyeb (`app.koyeb.com`) ou Render (`dashboard.render.com`)
- [ ] Saber que na hora de conectar o GitHub, o site vai pedir autorização para acessar o repositório **`Sensatez`**.
- [ ] Ter os valores exatos para preencher no formulário do site:
  - **Builder / Linguagem:** `Dockerfile` (na raiz do repositório)
  - **Plano / Instância:** `Free`
  - **Porta exposta (Port):** `8080`
  - **Health Check Path:** `/health` (precisa estar liberado com `.AllowAnonymous()` no `Program.cs`)
- [ ] Ter a lista de **Variáveis de Ambiente** pronta para colar (Turso URL/Token, `Jwt__SecretKey`, `AdminSeed__*`, `ASPNETCORE_URLS=http://+:8080`, `ASPNETCORE_ENVIRONMENT=Production`).
- [ ] Saber a ordem: **primeiro sobe o Backend**, pega a URL HTTPS dele (ex: `https://sua-api.koyeb.app`), coloca essa URL no `environment.ts` do Angular e faz push antes de subir o Frontend.

### 4. Para configurar o Frontend no Cloudflare Pages (`dash.cloudflare.com`)
- [ ] Saber que o Cloudflare também pedirá permissão no seu **GitHub** para ler o repositório `Sensatez`.
- [ ] Ter os parâmetros exatos da tela de configuração de Build:
  - **Root directory:** `sensatez-ui`
  - **Build command:** `npm run build`
  - **Build output directory:** `dist/sensatez-ui/browser`
  - **Variável de ambiente (recomendada):** `NODE_VERSION` = `20` (ou `22`, compatível com Angular 18)
- [ ] Garantir que o arquivo `sensatez-ui/public/_redirects` (`/* /index.html 200`) já está no repositório antes do build.
- [ ] Saber que, assim que o Cloudflare terminar o deploy e gerar a URL (ex: `https://sensatez-ui.pages.dev`), você deve **voltar no painel do Koyeb/Render** e preencher `Cors__AllowedOrigins__0` com essa URL exata (sem `/` no final).

### 5. Para configurar o Keep-Alive no Cron-job.org (`cron-job.org`)
- [ ] Saber que o cadastro usa **e-mail e senha** (precisa clicar no link de confirmação enviado por e-mail).
- [ ] Ter em mãos a URL pública final da API + `/health` (ex: `https://sua-api.koyeb.app/health`).
- [ ] Saber a configuração exata para não dormir nem desperdiçar recursos:
  - **Método:** `GET`
  - **Intervalo:** A cada **30–40 min** (se usar Koyeb) ou **10 min** (se usar Render)
  - **Timeout:** `30` segundos

---

## ⚠️ 0. Pré-requisito Crítico Encontrado no Projeto

Antes de iniciar o deploy, há um ponto de atenção importante identificado no código atual:

- Em [`src/Sensatez.Infra/Sensatez.Infra.csproj`](src/Sensatez.Infra/Sensatez.Infra.csproj) e [`src/Sensatez.Api/Program.cs`](src/Sensatez.Api/Program.cs), o Entity Framework Core está configurado para **PostgreSQL** (`Npgsql.EntityFrameworkCore.PostgreSQL` e `options.UseNpgsql(...)`).
- O **Turso** utiliza o motor **libSQL (compatível com SQLite)**, não PostgreSQL.

**Você tem duas opções antes do deploy:**
1. **Usar Turso (conforme planejado):** Substituir o pacote `Npgsql.EntityFrameworkCore.PostgreSQL` por um provider compatível com Turso/libSQL (ex.: `Turso.EntityFrameworkCore.Sqlite` ou `BMDRM.LibSql.Core`), atualizar `Program.cs` (`UseTurso` / `UseLibSql`), remover a pasta `src/Sensatez.Infra/Migrations` gerada para Postgres e gerar uma nova migration inicial compatível com SQLite/libSQL.
2. **Manter o código atual sem reescrever o provider:** Usar um PostgreSQL gratuito permanente (ex.: **Neon** — 512 MB grátis para sempre, sem cartão) no lugar do Turso.

> Os passos abaixo assumem que a API já estará conectada ao **Turso**.

---

## 🛠️ Etapa 1: Ajustes Obrigatórios no Código

### 1.1. Criar endpoint `/health` anônimo no Backend
No [`src/Sensatez.Api/Program.cs`](src/Sensatez.Api/Program.cs), a `FallbackPolicy` exige autenticação JWT em **todas** as rotas por padrão. Sem um endpoint anônimo, o health check da plataforma (Koyeb/Render) e o CronJob receberão erro `401 Unauthorized`.

Adicione antes de `app.Run();` no `Program.cs`:
```csharp
app.MapGet("/health", () => Results.Ok(new { status = "healthy", timestamp = DateTime.UtcNow }))
   .AllowAnonymous();
```

> **Dica de economia:** Deixe o `/health` **sem** consulta ao banco de dados para não consumir sua cota mensal de leituras do Turso com pings automáticos.

### 1.2. Criar o `Dockerfile` na raiz do repositório
Crie o arquivo `Dockerfile` na raiz (`c:\Users\isaac\Documents\02-Projetos\Sensatez\Dockerfile`):

```dockerfile
# Estágio 1: Build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copia os csproj e restaura dependências (aproveita cache do Docker)
COPY ["src/Sensatez.Api/Sensatez.Api.csproj", "src/Sensatez.Api/"]
COPY ["src/Sensatez.Application/Sensatez.Application.csproj", "src/Sensatez.Application/"]
COPY ["src/Sensatez.Domain/Sensatez.Domain.csproj", "src/Sensatez.Domain/"]
COPY ["src/Sensatez.Infra/Sensatez.Infra.csproj", "src/Sensatez.Infra/"]
RUN dotnet restore "src/Sensatez.Api/Sensatez.Api.csproj"

# Copia o restante do código-fonte e publica em Release
COPY src/ src/
WORKDIR "/src/src/Sensatez.Api"
RUN dotnet publish "Sensatez.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Estágio 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Sensatez.Api.dll"]
```

### 1.3. Criar o `.dockerignore` na raiz do repositório
Evita enviar `node_modules`, `.git` e pastas `bin/obj` locais para o build do container, acelerando o deploy no Koyeb/Render:

```text
**/.git
**/.vscode
**/bin
**/obj
**/node_modules
**/dist
sensatez-ui/
docs/
*.md
```

### 1.4. Configurar fallback de rotas SPA no Angular
Sem isso, dar F5 ou acessar diretamente `https://seu-site.pages.dev/properties` retornará **404**.

Crie o arquivo `sensatez-ui/public/_redirects` com o conteúdo exato abaixo (como a pasta `public` já está mapeada nos `assets` do [`angular.json`](sensatez-ui/angular.json), o arquivo será copiado automaticamente para o build final):

```text
/*    /index.html   200
```

### 1.5. Configurar a URL da API de Produção no Angular
Atualize [`sensatez-ui/src/environments/environment.ts`](sensatez-ui/src/environments/environment.ts) com a URL HTTPS que o Koyeb/Render gerar na Etapa 3:

```typescript
export const environment = {
  production: true,
  apiUrl: 'https://SUA-API-NO-KOYEB.koyeb.app/api'
};
```

*(Faça o commit e push de todas essas alterações para o GitHub).*

---

## 🗄️ Etapa 2: Configurar o Banco de Dados no Turso

1. Acesse [turso.tech](https://turso.tech) e crie sua conta usando o GitHub (sem cartão).
2. Instale a CLI do Turso na sua máquina (via WSL/Linux/macOS):
   ```bash
   curl -sSfL https://get.tur.so/install.sh | bash
   turso auth login
   ```
3. Crie o banco na região de São Paulo (`gru`) para menor latência no Brasil:
   ```bash
   turso db create sensatez-prod --location gru
   ```
4. Obtenha a URL e gere o token de autenticação permanente:
   ```bash
   turso db show sensatez-prod --url
   turso db tokens create sensatez-prod
   ```
5. Guarde com segurança:
   - `TURSO_DATABASE_URL` (`libsql://sensatez-prod-seuuser.turso.io`)
   - `TURSO_AUTH_TOKEN` (`eyJ...`)

---

## ⚙️ Etapa 3: Deploy do Backend (.NET) no Koyeb (ou Render)

### Opção A — Koyeb (Recomendado: dorme apenas após 1h sem uso)
1. Acesse [app.koyeb.com](https://app.koyeb.com) e faça login com o GitHub.
2. Clique em **Create Web Service** → **GitHub** e selecione o repositório `Sensatez`.
3. Configurações de Build & Deploy:
   - **Builder:** `Dockerfile`
   - **Dockerfile location:** `Dockerfile` (raiz)
   - **Instance:** `Free` (512 MB RAM / 0.1 vCPU)
   - **Regions:** Escolha a mais próxima disponível (ex: `Washington, D.C.` ou `Frankfurt`)
   - **Port:** `8080`
   - **Health check path:** `/health`
4. Cadastre as **Variáveis de Ambiente** (Environment Variables) no painel:

| Variável | Valor Exemplo / Descrição |
| :--- | :--- |
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `ASPNETCORE_URLS` | `http://+:8080` |
| `ConnectionStrings__DefaultConnection` | String de conexão do Turso (conforme provider escolhido) |
| `TURSO_DATABASE_URL` | `libsql://sensatez-prod-seuuser.turso.io` |
| `TURSO_AUTH_TOKEN` | `<seu_token_jwt_do_turso>` |
| `Jwt__SecretKey` | **Crie uma chave aleatória forte com +32 caracteres** (nunca use a de dev) |
| `Jwt__Issuer` | `Sensatez.Api` |
| `Jwt__Audience` | `Sensatez.Client` |
| `Jwt__ExpirationHours` | `12` |
| `AdminSeed__FullName` | `Administrador Sensatez` |
| `AdminSeed__Email` | `seu-email@dominio.com` |
| `AdminSeed__Password` | **Troque a senha padrão de dev!** |
| `Cors__AllowedOrigins__0` | `https://sensatez-ui.pages.dev` *(atualize após a Etapa 4)* |

5. Clique em **Deploy** e anote a URL pública gerada (ex.: `https://sensatez-api-seuuser.koyeb.app`).

### Opção B — Render (Alternativa caso prefira: dorme após 15 min)
1. Acesse [dashboard.render.com](https://dashboard.render.com) → **New +** → **Web Service**.
2. Conecte o repositório, selecione **Language:** `Docker`, **Instance Type:** `Free`.
3. Adicione as mesmas variáveis de ambiente da tabela acima (incluindo `PORT=8080` ou `ASPNETCORE_URLS=http://+:8080`) e configure o **Health Check Path** para `/health`.

---

## 🌐 Etapa 4: Deploy do Frontend (Angular) no Cloudflare Pages

1. Acesse [dash.cloudflare.com](https://dash.cloudflare.com) e crie sua conta gratuita (sem cartão).
2. No menu lateral, vá em **Workers & Pages** → **Create** → aba **Pages** → **Connect to Git**.
3. Selecione o repositório `Sensatez` no GitHub.
4. Configure o build exatamente assim:
   - **Project name:** `sensatez-ui` (gerará `https://sensatez-ui.pages.dev`)
   - **Production branch:** `main`
   - **Root directory (avançado):** `sensatez-ui`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist/sensatez-ui/browser`
5. Clique em **Save and Deploy**.
6. **Importante:** Após o deploy concluir e você confirmar a URL final (`https://sensatez-ui.pages.dev`), volte ao painel do **Koyeb/Render**, garanta que `Cors__AllowedOrigins__0` está exatamente com essa URL (sem barra `/` no final) e reinicie o serviço da API.

---

## ⏰ Etapa 5: Estratégia de CronJob (Keep-Alive Anti-Hibernação)

No plano gratuito, o **Koyeb** entra em *sleep* após **1 hora** sem tráfego (e o **Render** após **15 minutos**). Quando dorme, o primeiro usuário que abrir o sistema terá que esperar o *cold start* da API .NET (~15s a 50s).

Para manter a API responsiva o dia inteiro sem custo:

### Configuração no Cron-job.org (100% Grátis)
1. Crie uma conta gratuita em [cron-job.org](https://cron-job.org) (ou [uptimerobot.com](https://uptimerobot.com)).
2. Clique em **Create Cronjob**.
3. Preencha os campos:
   - **Title:** `Sensatez API Keep-Alive`
   - **URL:** `https://SUA-API-NO-KOYEB.koyeb.app/health`
   - **Execution schedule:**
     - Se usar **Koyeb:** **Every 30 minutes** (ou `*/40 * * * *`) — mantém bem abaixo do limite de 1h de inatividade.
     - Se usar **Render:** **Every 10 minutes** (ou `*/10 * * * *`) — mantém abaixo dos 15 min de inatividade.
   - **Request Method:** `GET`
   - **Advanced → Request timeout:** `30` segundos (garante que não dê erro se a instância estiver acordando).
4. *(Opcional — Economia máxima)*: Se o seu sistema é usado apenas em horário comercial (ex: 07h às 22h), configure o cronjob para rodar apenas nesse intervalo. Isso economiza horas de instância gratuita no Render (limite de 750h/mês) e mantém a operação dentro das políticas de uso justo.

---

## ✅ Etapa 6: Checklist Final de Validação (Pós-Deploy)

- [ ] Acessar `https://SUA-API/health` no navegador e confirmar retorno `200 OK` com `{"status":"healthy",...}`.
- [ ] Acessar `https://sensatez-ui.pages.dev` e testar o **Login** com as credenciais configuradas no `AdminSeed`.
- [ ] Dar **F5** em uma rota interna (ex: `/properties`) para validar que o `_redirects` está funcionando sem erro 404.
- [ ] Abrir o DevTools (`F12` → aba Network) e confirmar que nenhuma requisição falha por **CORS** ou **Mixed Content (HTTP vs HTTPS)**.
- [ ] Verificar no histórico do `cron-job.org` se os dois primeiros pings retornaram `200 OK`.

---

## 🔄 Etapa 7 (Futura Integração): Migração para Turso + Docker Local com SQLite/libSQL

> **Status:** Planejado para execução futura (quando solicitado).  
> Este bloco detalha tudo o que será alterado no projeto para substituir o PostgreSQL pelo **Turso (produção)** e **SQLite/libSQL (Docker local)**.

### 7.1. Novo `docker-compose.yml` Local (SQLite / libSQL Server)
Para que o ambiente local espelhe exatamente o Turso de produção, o `docker-compose.yml` atual (que sobe `postgres:16-alpine` e `pgadmin`) será substituído pelo servidor oficial **libSQL (`sqld`)** — o mesmo motor do Turso rodando localmente em container com arquivo SQLite persistido em volume:

```yaml
services:
  libsql:
    image: ghcr.io/tursodatabase/libsql-server:latest
    container_name: sensatez-libsql
    restart: unless-stopped
    environment:
      SQLD_NODE: primary
      SQLD_DB_PATH: /var/lib/sqld/sensatez.db
    ports:
      - "8081:8080"
    volumes:
      - libsql_data:/var/lib/sqld
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:8080/health || exit 1"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  libsql_data:
```
*(Alternativa ainda mais simples para dev: usar arquivo SQLite local direto `Data Source=sensatez.db` sem container, mantendo o `libsql-server` apenas quando quiser testar o protocolo HTTP/libSQL do Turso).*

### 7.2. Troca de Pacotes NuGet em `src/Sensatez.Infra/Sensatez.Infra.csproj`
- **Remover:** `Npgsql.EntityFrameworkCore.PostgreSQL`
- **Adicionar:**
  - `Microsoft.EntityFrameworkCore.Sqlite` (suporte nativo SQLite para dev/migrations)
  - `Turso.EntityFrameworkCore.Sqlite` *(ou `BMDRM.LibSql.Core`)* para conexão remota HTTP/Hrana com o Turso.

### 7.3. Configuração do `DbContext` no `src/Sensatez.Api/Program.cs`
Atualizar o registro do `SensatezDbContext` para suportar:
- **Desenvolvimento local:** SQLite local (`Data Source=sensatez.db`) ou `sqld` local (`http://localhost:8081`).
- **Produção (Turso):** Ler `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` das variáveis de ambiente e conectar via provider Turso/libSQL.
- Garantir a execução automática das migrations no startup (`await dbContext.Database.MigrateAsync();`) antes do `DatabaseSeeder.SeedAsync(...)`, para que o banco no Turso seja populado automaticamente no primeiro deploy.

### 7.4. Configurações de Entidades & Regeneração das Migrations
1. Revisar os arquivos em `src/Sensatez.Infra/Data/Configurations/*.cs` (garantindo ausência de tipos/funções exclusivas do PostgreSQL, validando índices parciais como `AddPartialUniqueIndexActiveLeaseContracts`, que também são suportados pelo SQLite).
2. Remover a pasta `src/Sensatez.Infra/Migrations/` atual (que contém anotações `NpgsqlValueGenerationStrategy` do PostgreSQL).
3. Gerar a nova migration inicial para SQLite/libSQL:
   ```bash
   dotnet ef migrations add InitialSqlite --project src/Sensatez.Infra --startup-project src/Sensatez.Api
   ```
4. **Aplicando o schema no Turso (se preferir aplicar manualmente via CLI em vez de auto-migrate):**
   ```bash
   dotnet ef migrations script --project src/Sensatez.Infra --startup-project src/Sensatez.Api -o schema_turso.sql
   turso db shell sensatez-prod < schema_turso.sql
   ```

### 7.5. Atualização dos arquivos `appsettings`
- **`src/Sensatez.Api/appsettings.json` e `appsettings.Development.json`:**
  Substituir a connection string `Host=localhost;Port=5432;...` pela string SQLite/libSQL local:
  ```json
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=sensatez.db"
  }
  ```
- **`.gitignore`:** Garantir que `*.db`, `*.db-shm` e `*.db-wal` estejam ignorados para não versionar o banco local no Git.

---

## 📸 Módulo de Vistorias (PWA + Cloudflare R2 + Gemini Vision)

### 1. Variáveis de Ambiente Adicionais no Render (Backend)
Além das variáveis base da API, configure no serviço do Render:
- `Storage__Endpoint`: URL S3-compatible do Cloudflare R2 (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`)
- `Storage__BucketName`: `sensatez-vistorias`
- `Storage__AccessKeyId`: Access Key ID do token R2
- `Storage__SecretAccessKey`: Secret Access Key do token R2
- `Storage__Region`: `auto`
- `Ai__GeminiApiKey`: Chave da API do Google Gemini (Gemini Vision)
- `Ai__Model`: Modelo configurado para análise de imagens (ex.: `gemini-3.5-flash-lite`)
- `Ai__FallbackModels__0`: Modelo reserva automático em caso de sobrecarga `503` (padrão: `gemini-2.5-flash-lite`)
- `Ai__BatchSize`: Quantidade de fotos por lote enviado ao Gemini (padrão: `6`)
- `Ai__MaxTotalPhotosPerAnalysis`: Teto máximo de fotos analisadas por ambiente em lotes (padrão: `30`)
- `Ai__MaxTransientRetries`: Retentativas com backoff exponencial por modelo em erros `503/5xx` (padrão: `2`)
- `Cors__AllowedOrigins__1`: URL de produção do PWA no Cloudflare Pages (ex.: `https://sensatez-vistoria.pages.dev`)

### 2. Segundo Projeto no Cloudflare Pages (PWA de Vistorias)
Crie um novo projeto no Cloudflare Pages conectado ao mesmo repositório:
- **Root directory:** `sensatez-vistoria-ui`
- **Build command:** `npm run build`
- **Build output directory:** `dist/sensatez-vistoria-ui/browser`
- **Variável de ambiente de build:** `NODE_VERSION` = `20`

### 3. CORS do Bucket R2 (`sensatez-vistorias`) e Migration no Turso
- **CORS no R2:** No painel do bucket `sensatez-vistorias` (Settings → CORS Policy), libere as origens do backoffice e do PWA (`GET`, `PUT`, `HEAD` com headers `Content-Type`, `x-amz-*`) para permitir upload direto via URL pré-assinada e visualização das fotos.
- **Migration no Turso:** Antes de subir a nova versão em produção, garanta a aplicação da migration `AddInspectionsModule` no banco Turso:
  ```bash
  dotnet ef database update --project src/Sensatez.Infra --startup-project src/Sensatez.Api
  ```



