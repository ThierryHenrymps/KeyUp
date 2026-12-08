# KeyUp — Backend

API REST do KeyUp em Java 21 e Spring Boot 4.

## Rodando localmente

1. Crie o banco: `createdb -U postgres keyup`
2. Defina as variáveis de ambiente (veja `.env.example`):
   ```bash
   export DB_PASSWORD='sua-senha-do-postgres'
   export JWT_SECRET="$(openssl rand -base64 32)"
   ```
3. Suba a API: `./mvnw spring-boot:run` (porta 8080).

O schema é criado pelo **Flyway** (`src/main/resources/db/migration`). O Hibernate só valida.
Se você criou as tabelas à mão antes, o Flyway vai recusar o schema não vazio: apague as
tabelas do banco de desenvolvimento ou crie um banco novo.

A aplicação **não sobe sem `JWT_SECRET`**, de propósito.

## Testes

```bash
./mvnw test
```

Os testes sobem um PostgreSQL real em Docker (Testcontainers), então o Docker precisa estar rodando.

## Endpoints

| Método | Rota | Autenticação | Descrição |
|---|---|---|---|
| POST | `/api/auth/register` | Pública | Cria conta. Corpo: `name`, `email`, `password` (12 a 128 caracteres). Retorna 201. |
| POST | `/api/auth/login` | Pública | Corpo: `email`, `password`. Retorna `accessToken` (JWT, 30 min). |
| GET | `/api/users/me` | Bearer | Dados do usuário logado. |

Erros seguem o formato ProblemDetail (`status`, `title`, `detail`, e `errors` por campo na validação).

## Segurança

Veja [`docs/SECURITY.md`](../../docs/SECURITY.md) para o que já está protegido, o plano
Zero-Knowledge e as decisões pendentes.
