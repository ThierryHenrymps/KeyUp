<p align="center">
  <img src="/KeyUp/assets/logoKeyUp.png" alt="KeyUp" width="120">
</p>

<h1 align="center">KeyUp</h1>

<p align="center">
  Gerenciador de senhas, notas e arquivos com arquitetura <strong>Zero-Knowledge</strong>.<br>
  Tudo é cifrado no navegador. O servidor só guarda dados que ele mesmo não consegue ler.
</p>
<img width="1600" height="775" alt="image" src="https://github.com/user-attachments/assets/a6ce1aed-8828-49b6-b58e-2b0af41fe299" />
<img width="1600" height="770" alt="image" src="https://github.com/user-attachments/assets/b4cd5139-6354-4c8c-aed0-7a7818e5d987" />

<p align="center">
  <img alt="Java 21" src="https://img.shields.io/badge/Java-21-orange">
  <img alt="Spring Boot 4" src="https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-3178C6">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-17%2B-4169E1">
</p>

---

## Sumário

- [O que é](#o-que-é)
- [Funcionalidades](#funcionalidades)
- [Como funciona o Zero-Knowledge](#como-funciona-o-zero-knowledge)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como rodar](#como-rodar)
- [Testes](#testes)
- [API](#api)
- [Banco de dados](#banco-de-dados)
- [Segurança](#segurança)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

## O que é

O KeyUp é um cofre pessoal. Cada usuário tem o próprio cofre, onde guarda senhas, notas seguras e
arquivos. A senha mestra nunca sai do navegador: dela são derivadas as chaves que cifram os
dados antes de qualquer envio. Quem tiver acesso ao banco ou ao servidor vê apenas textos como:

```
v1.k3Jx9QmLp0aZ7wYt.8fK2xLq0bN5...
```

## Funcionalidades

| Área | O que faz |
|---|---|
| **Conta** | Cadastro e login com senha mestra. Sessão de 30 minutos, só em memória. Recarregar a página tranca o cofre. |
| **Senhas** | Criar, editar, excluir, mostrar e ocultar, copiar e ver a força da senha. |
| **Gerador** | Tamanho e tipos de caractere configuráveis, usando `crypto.getRandomValues`. |
| **Notas seguras** | Texto livre, cifrado como os demais itens. |
| **Arquivos** | Upload e download de até 25 MB, cifrados no navegador. O tipo é detectado pelo conteúdo e executáveis são bloqueados. |
| **Busca** | Ignora acentos e maiúsculas ("informacoes" encontra "Informações"). Nunca pesquisa o valor das senhas. |
| **Visão geral** | Contadores reais de itens e atividade recente. |
| **Isolamento** | Cada usuário só enxerga o próprio cofre. Itens de outra conta respondem 404. |

## Como funciona o Zero-Knowledge

```
senha mestra
    │
    ▼  Argon2id (64 MiB, 3 iterações, salt de 16 bytes)
segredo mestre
    │
    ├─ HKDF "keyup-auth-v1" ──► authKey ──► enviada ao servidor no lugar da senha
    │                                       (o servidor ainda aplica Argon2id nela)
    │
    └─ HKDF "keyup-enc-v1" ───► encKey ───► nunca sai do navegador
                                   │
                                   ▼  AES-256-GCM
                               vaultKey (aleatória, guardada cifrada no servidor)
                                   │
                                   ▼  AES-256-GCM, nonce novo a cada item
                     senhas, notas, metadados e conteúdo dos arquivos
```

- **Login em duas etapas:** o `prelogin` devolve o salt da conta. Para um e-mail inexistente,
  devolve um salt falso, mas sempre o mesmo, para não revelar quem tem conta.
- **Formato dos itens:** `v1.<iv base64>.<dados base64>`, com dados associados (`keyup:<tipo>:v1`)
  que impedem trocar um tipo de item por outro.
- **Arquivos:** binário `iv || ciphertext`. Nome e tipo ficam dentro dos metadados cifrados.
- **Consequência:** o servidor não consegue buscar nada, então a busca roda no navegador,
  depois de decifrar os itens.

Detalhes completos em [`docs/SECURITY.md`](docs/SECURITY.md).

## Tecnologias

**Backend:** Java 21, Spring Boot 4.2, Spring Security (JWT HS256 com OAuth2 Resource Server),
Spring Data JPA, Flyway, PostgreSQL, Argon2 (BouncyCastle), Testcontainers.

**Frontend:** React 19, TypeScript, Vite, Web Crypto API (HKDF e AES-GCM), hash-wasm (Argon2id
em WebAssembly), framer-motion e Vitest.

## Estrutura do repositório

```
KeyUp/
├── backend/keyup-backend/      API REST (Spring Boot)
│   ├── src/main/java/.../
│   │   ├── config/             Segurança, CORS, JWT, armazenamento
│   │   ├── controller/         Rotas HTTP
│   │   ├── service/            Regras de negócio
│   │   ├── repository/         Acesso ao banco (Spring Data)
│   │   ├── entity/             Tabelas
│   │   ├── dto/                Entrada e saída da API, com validação
│   │   ├── security/           Token, usuário atual, propriedades
│   │   └── exception/          Erros padronizados (ProblemDetail)
│   ├── src/main/resources/db/migration/   Migrations do Flyway
│   └── src/test/               Testes de integração
├── keyup/                      Frontend (React + Vite)
│   └── src/
│       ├── crypto/             Derivação de chaves e cifragem
│       ├── services/           Uma camada por recurso da API
│       ├── auth/               Sessão em memória
│       ├── dash/               Cofre: telas, formulários e estado
│       ├── lib/                API, busca, gerador, tipo de arquivo
│       ├── components/ui/      Componentes reutilizáveis
│       └── pages/              Landing, login e cadastro
└── docs/SECURITY.md            Arquitetura de segurança e limitações
```

## Como rodar

### Pré-requisitos

- Java 21
- Node.js 22 (ou 20.19+)
- PostgreSQL 17 ou mais novo
- Docker (só para os testes do backend)

### 1. Banco de dados

```bash
createdb -U postgres keyup
```

As tabelas são criadas pelo Flyway na primeira vez que a API sobe. O banco precisa estar vazio.

### 2. Backend

```bash
cd backend/keyup-backend
cp .env.example .env
```

Preencha o `.env`:

| Variável | Descrição |
|---|---|
| `DB_URL` | Padrão `jdbc:postgresql://localhost:5432/keyup` |
| `DB_USERNAME` / `DB_PASSWORD` | Usuário e senha do PostgreSQL |
| `JWT_SECRET` | Gere com `openssl rand -base64 32`. A API não sobe sem ela. |
| `CORS_ALLOWED_ORIGINS` | Padrão `http://localhost:5173` |
| `KEYUP_FILES_DIR` | Opcional. Onde ficam os arquivos cifrados (padrão `./data/files`) |

```bash
set -a; source .env; set +a
./mvnw spring-boot:run
```

A API fica em `http://localhost:8080`.

> O `.env` e a pasta `data/` são ignorados pelo git. Nunca faça commit deles.

### 3. Frontend

```bash
cd keyup
npm install
npm run dev
```

Abra `http://localhost:5173`. O Vite redireciona `/api` para o backend na porta 8080.
Para usar outro backend: `KEYUP_API_PROXY=http://localhost:8081 npm run dev`.

## Testes

```bash
# Backend: sobe um PostgreSQL real em Docker
cd backend/keyup-backend && ./mvnw test

# Frontend: criptografia, busca, gerador e tipo de arquivo
cd keyup && npm test

# Ponta a ponta contra um backend rodando (cria contas de teste nesse banco,
# então use um banco de teste, nunca o seu banco real)
cd keyup && KEYUP_E2E_API=http://localhost:8081/api npx vitest run src/e2e.test.ts
```

| Suíte | O que cobre |
|---|---|
| Backend (16 testes) | Cadastro, prelogin, login, validação, CRUD, upload e download, limite de tamanho, arquivos órfãos e **um segundo usuário tentando ler, editar e apagar os dados do primeiro** |
| Frontend (24 testes) | Derivação de chaves, cifragem e decifragem, chave errada, adulteração, busca com acentos, gerador e detecção de tipo de arquivo |
| E2E | Fluxo completo de dois usuários com a API real |

## API

Todas as rotas, exceto as de autenticação, exigem `Authorization: Bearer <token>`.
O dono dos dados vem sempre do token. Nenhuma rota aceita `userId` do cliente.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/prelogin` | Pública. Devolve o salt para o navegador derivar as chaves. |
| POST | `/api/auth/register` | Pública. Cria a conta e o cofre. |
| POST | `/api/auth/login` | Pública. Devolve o token de acesso. |
| GET | `/api/users/me` | Dados do usuário logado. |
| GET | `/api/vault` | Chave do cofre cifrada, salt e contagem de itens. |
| GET / POST | `/api/passwords` | Lista e cria senhas. |
| PUT / DELETE | `/api/passwords/{id}` | Edita e exclui. |
| GET / POST | `/api/notes` | Lista e cria notas. |
| PUT / DELETE | `/api/notes/{id}` | Edita e exclui. |
| GET / POST | `/api/files` | Lista e envia arquivos (multipart, até 25 MB). |
| PUT / DELETE | `/api/files/{id}` | Edita metadados e exclui. |
| GET | `/api/files/{id}/content` | Baixa o arquivo cifrado. |

Os erros seguem o padrão ProblemDetail (RFC 9457). Mais detalhes dos corpos em
[`backend/keyup-backend/README.md`](backend/keyup-backend/README.md).

## Banco de dados

Tabelas: `users`, `vaults` (um por usuário), `password_entries`, `secure_notes` e `secure_files`.
Apagar um usuário apaga em cascata o cofre e os itens.

| Migration | O que faz |
|---|---|
| `V1__create_initial_schema.sql` | Cria as tabelas. |
| `V2__zero_knowledge_items.sql` | Move categoria e tipo de arquivo para dentro dos dados cifrados e garante um cofre por usuário. |

**Regra:** uma migration que já rodou não se edita. Mudanças no banco vão em um arquivo novo
(`V3__descricao.sql`).

## Segurança

- Senha mestra nunca enviada; o servidor recebe só a `authKey` e guarda o hash dela com Argon2id.
- Login responde igual para e-mail inexistente e senha errada, com o mesmo tempo de resposta.
- Token e chave do cofre só em memória; nada sensível no `localStorage`.
- API stateless, CORS restrito, Content-Security-Policy e erros sem detalhes internos.
- Segredos só por variáveis de ambiente.
- Download de arquivos com `Cache-Control: no-store`.

Encontrou uma falha? Abra uma issue sem detalhes sensíveis e peça um contato privado.

## Limitações e próximos passos

- [ ] Limite de tentativas de login
- [ ] Chave de recuperação e troca da senha mestra (hoje, esquecer a senha mestra significa perder o cofre)
- [ ] Refresh token
- [ ] Armazenamento de arquivos em serviço de objetos (S3)
- [ ] Deploy com HTTPS
- [ ] Login com Google e Apple (os botões existem, mas estão desativados)

A lista completa está em [`docs/SECURITY.md`](docs/SECURITY.md#limitações-conhecidas-e-próximos-passos).

---

Desenvolvido por **Thierry Henry**, com o Claude Code como par de programação.
