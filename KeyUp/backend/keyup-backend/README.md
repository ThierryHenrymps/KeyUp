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
Eles cobrem cadastro, login, CRUD, upload/download, validação, **isolamento entre dois usuários**,
chave de recuperação, revogação de tokens e limite de tentativas.

## Endpoints

Todas as rotas, exceto as de autenticação, exigem `Authorization: Bearer <token>`.
O usuário vem sempre do token; nenhuma rota aceita `userId` do cliente.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/prelogin` | Pública. `{email}` → `{kdf, kdfSalt}` para o navegador derivar as chaves. |
| POST | `/api/auth/register` | Pública. `{name, email, password: authKey, vault: {encryptedVaultKey, kdfSalt}, recovery: {recoveryAuthKey, encryptedVaultKey}}` → 201. |
| POST | `/api/auth/login` | Pública. `{email, password: authKey}` → `{accessToken, expiresIn, user}`. 429 depois de 5 falhas. |
| POST | `/api/auth/recovery/start` | Pública. `{email, recoveryAuthKey}` → `{encryptedVaultKeyRecovery}`. |
| POST | `/api/auth/recovery/complete` | Pública. `{email, recoveryAuthKey, password: novaAuthKey, vault: {encryptedVaultKey, kdfSalt}}` → 204. Derruba sessões antigas. |
| GET | `/api/users/me` | Dados do usuário logado. |
| GET | `/api/vault` | Cofre do usuário: `encryptedVaultKey`, `kdfSalt`, `hasRecoveryKey` e contagem real de itens. |
| PUT | `/api/vault/recovery-key` | Gera ou troca a chave de recuperação. `{currentPassword: authKey, recovery: {...}}` → 204; senha errada → 403. |
| GET/POST | `/api/passwords` | Lista / cria. Corpo: `{encryptedData}`. |
| PUT/DELETE | `/api/passwords/{id}` | Edita / exclui (404 se não for do usuário). |
| GET/POST | `/api/notes` | Lista / cria. Corpo: `{encryptedData}`. |
| PUT/DELETE | `/api/notes/{id}` | Edita / exclui. |
| GET | `/api/files` | Lista metadados cifrados. |
| POST | `/api/files` | Multipart: `file` (blob cifrado) e `encryptedMetadata`. Limite 25 MB. |
| PUT | `/api/files/{id}` | Edita metadados: `{encryptedMetadata}`. |
| GET | `/api/files/{id}/content` | Baixa o blob cifrado (o navegador decifra). |
| DELETE | `/api/files/{id}` | Exclui registro e blob do disco. |

Dados cifrados usam o formato `v1.<iv base64>.<dados base64>` (AES-256-GCM). Erros seguem o
formato ProblemDetail (`status`, `title`, `detail`, e `errors` por campo na validação).

## Banco de dados

- `V1__create_initial_schema.sql`: usuários, cofres, senhas, notas, arquivos.
- `V2__zero_knowledge_items.sql`: remove `password_entries.category` e `secure_files.mime_type`
  (agora dentro dos blobs cifrados), renomeia `encrypted_file_name` para `encrypted_metadata`,
  adiciona `secure_files.updated_at` e garante um cofre por usuário.

- `V3__recovery_key_and_credentials.sql`: chave de recuperação (`users.recovery_auth_hash`,
  `vaults.encrypted_vault_key_recovery`) e `users.credentials_changed_at`, que invalida tokens antigos.

Arquivos ficam em `KEYUP_FILES_DIR` (padrão `./data/files`, ignorado pelo git).

## Backup

```bash
scripts/backup.sh                       # banco + arquivos em ./backups/keyup-AAAAMMDD-HHMMSS
scripts/restore.sh backups/keyup-... --yes
```

- Lê o `.env` sem executá-lo; variáveis já definidas no ambiente têm prioridade.
- Precisa de `pg_dump`/`pg_restore` com versão igual ou maior que a do servidor PostgreSQL.
- `BACKUP_DIR`, `BACKUP_KEEP_DAYS` (padrão 14) e `BACKUP_GPG_RECIPIENT` (cifra com a chave pública GPG).
- A restauração confere o `SHA256SUMS`, exige `--yes`, substitui o banco do `DB_URL` e move os
  arquivos atuais para `<KEYUP_FILES_DIR>.antes-da-restauracao-<data>` em vez de apagar.
- Agendar todo dia às 3h: `0 3 * * * /caminho/scripts/backup.sh >> /var/log/keyup-backup.log 2>&1`
- Guarde uma cópia **fora do servidor**. Teste a restauração de vez em quando num banco separado.

## Segurança

Veja [`docs/SECURITY.md`](../../docs/SECURITY.md) para o que já está protegido, o plano
Zero-Knowledge e as decisões pendentes.
