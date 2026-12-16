# Roteiro de Produção: APIs de Baixo Fluxo com Turso (SQLite Edge)

Este guia prático foi desenhado para hospedar APIs com custo zero em produção, aproveitando a resiliência e a persistência sem *cold sleep* forçado do **Turso**, integrado às principais plataformas de hospedagem gratuitas.

---

## 1. Configuração do Banco de Dados: Turso

O Turso fornece instâncias de SQLite baseadas no motor `libSQL`. Suas chamadas ocorrem via HTTP/WebSockets ou SDK libSQL nativo, eliminando a sobrecarga de conexão TCP clássica.

### 1.1. Instalação e Criação de Conta
1. Acesse [turso.tech](https://turso.tech) e crie uma conta (login direto via GitHub recomendado; dispensando cartão no plano free).
2. Instale o Turso CLI em sua máquina local:
   * **Linux / macOS / Windows (WSL):**
     ```bash
     curl -sSfL https://get.tur.so/install.sh | bash
     ```
   * **macOS (via Homebrew):**
     ```bash
     brew install tursodatabase/tap/turso
     ```
3. Autentique-se via terminal:
   ```bash
   turso auth login
   ```

### 1.2. Criando o Banco de Dados e Gerando Credenciais
1. Crie a base de dados em uma região próxima (ex: `gru` para São Paulo):
   ```bash
   turso db create api-producao --location gru
   ```
2. Obtenha a URL de conexão do banco:
   ```bash
   turso db show api-producao --url
   # Exemplo de saída: libsql://api-producao-seuuser.turso.io
   ```
3. Gere um token de autenticação persistente para a API:
   ```bash
   turso db tokens create api-producao
   # Guarde o JWT longo retornado: este é o seu TURSO_AUTH_TOKEN
   ```
4. Verifique a conectividade e execute migrations ou scripts iniciais:
   ```bash
   turso db shell api-producao
   ```
   *Exemplo de schema inicial:*
   ```sql
   CREATE TABLE items (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     created_at DATETIME DEFAULT CURRENT_TIMESTAMP
   );
   .quit
   ```

### 1.3. Variáveis de Ambiente Necessárias na sua Aplicação
Toda API conectada ao Turso precisará apenas destas duas variáveis:
* `TURSO_DATABASE_URL`: `libsql://api-producao-[user].turso.io`
* `TURSO_AUTH_TOKEN`: `<seu_jwt_token>`

---

## 2. Opção A: Google Cloud Run (Serverless Containers)

**Melhor para:** APIs convencionais empacotadas em Docker (Node.js, Go, Python, C#, etc.) com cold start mínimo (~1s a 3s) e estabilidade de nível corporativo.

### 2.1. Criação de Conta e Projeto
1. Acesse o [Google Cloud Console](https://console.cloud.google.com/).
2. Crie uma conta e configure a forma de pagamento (exige cartão de crédito para verificação antifraude, mas os limites do Cloud Run são sempre gratuitos até 2M de requisições/mês).
3. Crie um novo projeto (ex: `api-prod-free`).
4. Habilite a API do Cloud Run e do Artifact Registry.

### 2.2. Preparação do Dockerfile
Garanta que sua API escute na variável de ambiente `PORT` (fornecida automaticamente pelo Cloud Run, padrão `8080`).

```dockerfile
# Exemplo genérico enxuto
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 8080
ENV PORT=8080
CMD ["npm", "start"]
```

### 2.3. Deploy via Google Cloud CLI (`gcloud`)
1. Instale o `gcloud CLI` e autentique-se:
   ```bash
   gcloud auth login
   gcloud config set project api-prod-free
   ```
2. Faça o deploy direto a partir do código-fonte (o GCP faz o build automático via Cloud Build):
   ```bash
   gcloud run deploy api-producao \
     --source . \
     --region southamerica-east1 \
     --allow-unauthenticated \
     --min-instances 0 \
     --max-instances 2 \
     --memory 512Mi \
     --set-env-vars TURSO_DATABASE_URL="libsql://api-producao-[user].turso.io",TURSO_AUTH_TOKEN="<seu_token>"
   ```
3. O terminal retornará a URL pública HTTPS pronta para uso.

---

## 3. Opção B: Oracle Cloud Always Free (VPS Dedicada 24/7)

**Melhor para:** Quem precisa de zero cold start, WebSockets persistentes, filas em background ou quer rodar múltiplas APIs em uma única máquina virtual gratuita.

### 3.1. Criação de Conta
1. Acesse [oracle.com/cloud/free](https://www.oracle.com/cloud/free/).
2. Escolha sua região local cuidadosamente (o Free Tier permanente fica atrelado à "Home Region" selecionada no cadastro, ex: `São Paulo`).
3. Complete o cadastro com cartão de crédito (cobrança teste estornada na hora).

### 3.2. Criando a Instância (VM)
1. No menu do console OCI, vá em **Compute > Instances > Create Instance**.
2. **Image:** Ubuntu 22.04 ou 24.04 LTS.
3. **Shape:** 
   * Escolha **Ampere (ARM)**: selecione 1 a 2 OCPUs e 6 a 12 GB de RAM (o limite free permite até 4 OCPUs e 24 GB de RAM divididos como quiser).
4. **SSH Keys:** Baixe a chave privada (`id_rsa`) gerada na tela para o seu computador.
5. Clique em **Create** e anote o IP público da máquina.

### 3.3. Configuração de Rede (Firewall)
1. Na página da instância, clique na **Virtual Cloud Network (VCN)** > **Default Security List**.
2. Adicione uma **Ingress Rule**:
   * **Source CIDR:** `0.0.0.0/0`
   * **Protocol:** TCP
   * **Destination Port Range:** `80, 443, 3000` (conforme sua porta).

### 3.4. Acesso e Deploy com Docker
1. Conecte-se via SSH:
   ```bash
   chmod 400 sua_chave.key
   ssh -i sua_chave.key ubuntu@<IP_PUBLICO>
   ```
2. Abra as portas no firewall do Linux (`iptables`/`ufw`):
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```
3. Instale o Docker e Docker Compose:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose
   sudo usermod -aG docker ubuntu
   ```
4. Crie um arquivo `docker-compose.yml` para sua API:
   ```yaml
   version: '3.8'
   services:
     api:
       image: seu-usuario/sua-api:latest
       restart: always
       ports:
         - "80:3000"
       environment:
         - TURSO_DATABASE_URL=libsql://api-producao-[user].turso.io
         - TURSO_AUTH_TOKEN=seu_token_aqui
   ```
5. Suba a aplicação:
   ```bash
   docker-compose up -d
   ```

---

## 4. Opção C: Cloudflare Workers (Edge Serverless)

**Melhor para:** APIs ultra-rápidas em TypeScript/JavaScript com **zero cold start** perceptível (sub-10ms) e 100.000 requisições diárias gratuitas.

### 4.1. Configuração do Ambiente
1. Crie uma conta em [dash.cloudflare.com](https://dash.cloudflare.com) (dispensa cartão).
2. Instale o runtime CLI `wrangler`:
   ```bash
   npm install -g wrangler
   wrangler login
   ```

### 4.2. Inicialização do Projeto
1. Crie um novo projeto Worker com template:
   ```bash
   npm create cloudflare@latest api-cloudflare
   # Selecione "Hello World Worker" e escolha TypeScript ou JavaScript
   cd api-cloudflare
   ```
2. Instale o driver oficial do libSQL para Workers:
   ```bash
   npm install @libsql/client
   ```

### 4.3. Código da API (`src/index.ts`)
```typescript
import { createClient } from "@libsql/client/web";

export interface Env {
  TURSO_DATABASE_URL: string;
  TURSO_AUTH_TOKEN: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/items") {
      const db = createClient({
        url: env.TURSO_DATABASE_URL,
        authToken: env.TURSO_AUTH_TOKEN,
      });

      const result = await db.execute("SELECT * FROM items LIMIT 50");
      return new Response(JSON.stringify(result.rows), {
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response("API Operacional", { status: 200 });
  },
};
```

### 4.4. Configuração de Secrets e Deploy
1. Defina as variáveis de ambiente seguras na Cloudflare:
   ```bash
   wrangler secret put TURSO_DATABASE_URL
   # Cole o valor: libsql://api-producao-[user].turso.io

   wrangler secret put TURSO_AUTH_TOKEN
   # Cole o token gerado pelo Turso
   ```
2. Realize o deploy:
   ```bash
   wrangler deploy
   ```
3. O terminal fornecerá o endpoint global: `https://api-cloudflare.<seu-subdominio>.workers.dev`.

---

## 5. Opção D: Render (PaaS Simplificada)

**Melhor para:** Protótipos rápidos ou sistemas de teste onde um cold start de 50 segundos após 15 minutos de inatividade é tolerável.

### 5.1. Criação de Conta e Repositório
1. Crie sua conta em [render.com](https://render.com) usando login do GitHub/GitLab.
2. Suba o código da sua API para um repositório público ou privado no GitHub.

### 5.2. Criação do Web Service
1. No dashboard do Render, clique em **New + > Web Service**.
2. Conecte o repositório GitHub da sua API.
3. Configure os parâmetros:
   * **Runtime:** Node, Python, Go ou Docker.
   * **Instance Type:** `Free` (0.1 CPU, 512 MB RAM, 750 horas/mês).
4. Role até a seção **Environment Variables** e adicione:
   * `TURSO_DATABASE_URL` = `libsql://api-producao-[user].turso.io`
   * `TURSO_AUTH_TOKEN` = `<seu_token>`
5. Clique em **Create Web Service**.
6. O build começará automaticamente e gerará um domínio gratuito `https://sua-api.onrender.com`.

---

## 6. Matriz de Escolha: Qual Caminho Seguir?

| Critério | Google Cloud Run | Oracle Cloud | Cloudflare Workers | Render |
| :--- | :--- | :--- | :--- | :--- |
| **Cold Start** | ~1 a 3 segundos | **Zero** (24/7 ligado) | **Zero** (Edge Isolates) | ~50 a 60 segundos |
| **Complexidade** | Média (Docker) | Alta (Linux/Networking) | Baixa (Wrangler/JS) | Baixa (Git Push) |
| **Cartão no Cadastro?** | Sim (não cobra) | Sim (validação rígida) | **Não** | **Não** |
| **WebSockets/Jobs** | Não recomendado | **Excelente** | Limitado | Inviável no Free |
| **Casamento c/ Turso** | Excelente (HTTP) | Excelente (Local Replica) | Nativo (@libsql/client/web) | Muito bom (HTTP) |

---

## 7. Checklist Rápido de Deploy

- [ ] Banco Turso criado na região mais próxima do público-alvo (`turso db create ... --location gru`).
- [ ] Token de autenticação permanente criado (`turso db tokens create ...`).
- [ ] Schema inicial aplicado via `turso db shell`.
- [ ] Variáveis `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` cadastradas na plataforma de hospedagem.
- [ ] API configurada para escutar na variável `PORT` do ambiente (obrigatório para Cloud Run e Render).
- [ ] Endpoint de `/health` ou `/ping` implementado para monitoramento.