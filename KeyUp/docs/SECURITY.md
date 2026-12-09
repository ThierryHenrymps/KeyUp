# Segurança do KeyUp

Este documento descreve o código real: o que está protegido, como, e o que ainda falta.

## Zero-Knowledge: implementado

O servidor nunca recebe a senha mestra nem as chaves, e não consegue ler senhas, notas,
arquivos ou os nomes deles. Toda cifragem e decifragem acontece no navegador
(`keyup/src/crypto/vaultCrypto.ts`).

```
senha mestra ──Argon2id (64 MiB, 3 iterações, salt de 16 bytes por usuário)──▶ segredo mestre
segredo mestre ──HKDF-SHA256 "keyup-auth-v1"──▶ authKey  → vai ao servidor no lugar da senha
segredo mestre ──HKDF-SHA256 "keyup-enc-v1"───▶ encKey   → nunca sai do navegador
vaultKey (256 bits aleatórios) ──AES-256-GCM com encKey──▶ vaults.encrypted_vault_key
cada item ──AES-256-GCM com vaultKey──▶ encrypted_data / encrypted_metadata / blob do arquivo
```

- **Cadastro:** o navegador gera o salt e a `vaultKey`, cifra a `vaultKey` e envia
  `authKey`, `encryptedVaultKey` e `kdfSalt`. Conta e cofre são criados juntos.
- **Login:** `POST /api/auth/prelogin` devolve o salt. O navegador deriva as chaves,
  faz login com a `authKey`, busca o cofre e abre a `vaultKey`.
- **Servidor:** aplica Argon2id de novo sobre a `authKey` (19 MiB, 2 iterações). Quem obtiver o banco
  não tem a `authKey`, e mesmo com ela não chega na `encKey`: são ramos separados do HKDF.
- **Nonce:** 12 bytes aleatórios novos em cada cifragem.
- **Dado adicional autenticado (AAD):** cada tipo usa um rótulo (`keyup:password:v1`,
  `keyup:note:v1`, ...). Um blob de senha não pode ser trocado por um de nota sem a decifragem falhar.
- **Validação no servidor:** só aceita texto no formato `v1.<iv>.<dados>`. Texto puro é recusado (400).

## Chave de recuperação

Esquecer a senha mestra não precisa significar perder o cofre, mas o servidor continua sem
conseguir abrir nada sozinho.

```
chave de recuperação (160 bits aleatórios, base32 de Crockford: XXXX-XXXX-...-XXXX)
  ──HKDF-SHA256 "keyup-recovery-auth-v1"──▶ recoveryAuthKey → servidor guarda Argon2id dela (users.recovery_auth_hash)
  ──HKDF-SHA256 "keyup-recovery-enc-v1"───▶ recoveryEncKey  → nunca sai do navegador
vaultKey ──AES-256-GCM com recoveryEncKey (AAD keyup:vault-key-recovery:v1)──▶ vaults.encrypted_vault_key_recovery
```

- **Cadastro:** o navegador gera a chave, manda só a `recoveryAuthKey` e a segunda cópia cifrada
  da `vaultKey`, e mostra a chave **uma vez**. O aviso só fecha depois que a pessoa confirma que guardou.
  A chave não tem Argon2id porque já é aleatória (160 bits): não dá para adivinhar.
- **Recuperar:** `POST /api/auth/recovery/start` confere a `recoveryAuthKey` e devolve a cópia
  cifrada. O navegador abre a `vaultKey`, protege ela com a nova senha mestra (salt novo) e chama
  `POST /api/auth/recovery/complete`, que confere a chave de novo e troca hash, salt e
  `encryptedVaultKey`. A `vaultKey` não muda, então nenhum item é cifrado de novo e a mesma chave
  de recuperação continua valendo.
- **Sessões antigas caem:** o token leva o claim `cred` (instante da última troca de credenciais).
  Depois da recuperação, tokens anteriores são recusados (`CredentialsVersionValidator`). Tokens de
  contas apagadas também.
- **Gerar uma chave nova** (`PUT /api/vault/recovery-key`): exige a senha mestra atual, então um token
  roubado sozinho não basta. A chave anterior para de funcionar. Contas antigas, sem chave, veem um
  aviso no cofre para gerar uma.
- **Respostas iguais:** e-mail inexistente, conta sem chave e chave errada dão a mesma mensagem e
  sempre rodam o Argon2id.
- **Risco aceito:** quem tiver a chave de recuperação **e** souber o e-mail consegue redefinir a senha
  mestra. Por isso a orientação é guardar a chave fora do computador.

## Limite de tentativas

`AttemptLimiter` conta falhas em janelas de 15 minutos (configurável em `keyup.security.rate-limit.*`):

| Contador | Limite | Para que serve |
|---|---|---|
| Conta + IP, por operação (login, recuperação, confirmação de senha) | 5 falhas | Adivinhar a senha de uma conta |
| IP, somando todas as contas | 30 falhas | Testar muitas contas a partir do mesmo lugar |

- Ao passar do limite, a API responde **429** com `Retry-After`, **antes** de rodar o Argon2id
  (tentativa bloqueada não gasta CPU). Vale até para a senha certa.
- Um acerto zera o contador da conta, mas não o do IP.
- O bloqueio por conta usa conta + IP: quem errar a senha de alguém de outro lugar não tranca o dono.
- Fica em memória: serve para **uma instância** do backend e zera ao reiniciar. Com várias
  instâncias, mover para um armazenamento compartilhado (ex.: Redis).
- Atrás de proxy reverso, use `FORWARD_HEADERS_STRATEGY=native` para enxergar o IP real, e só se o
  proxy for o único caminho até a API (senão o cliente pode forjar o `X-Forwarded-For`).

## Backup

`backend/keyup-backend/scripts/backup.sh` faz `pg_dump` do banco e copia os arquivos cifrados, com
`SHA256SUMS`, retenção (padrão 14 dias) e cifragem opcional com GPG (`BACKUP_GPG_RECIPIENT`).
`scripts/restore.sh` confere a integridade, exige `--yes` e guarda os arquivos atuais antes de
substituir. O conteúdo do cofre já está cifrado, mas o backup tem e-mails e hashes: guarde fora do
servidor e, de preferência, cifrado.

## Controles implementados

| Item | Onde |
|---|---|
| Dono dos dados vem sempre do JWT, nunca de um id enviado pelo cliente | `CurrentUser`, services |
| Toda busca por id filtra pelo dono (`findByIdAndVault_User_Id`); id de outro usuário dá 404 | repositories, services |
| Login com resposta e tempo iguais para e-mail inexistente e senha errada | `AuthService` |
| Limite de tentativas por conta + IP e por IP, com 429 e `Retry-After` | `AttemptLimiter`, `AuthService` |
| Tokens antigos recusados depois de redefinir a senha mestra; tokens de conta apagada também | `CredentialsVersionValidator` |
| Chave de recuperação Zero-Knowledge; trocar a chave exige a senha mestra atual | `vaultCrypto.ts`, `AuthService` |
| Pré-login devolve salt falso, mas estável, para e-mail inexistente | `AuthService.prelogin` |
| JWT HS256 de 30 min, emissor validado, `JWT_SECRET` obrigatório (mín. 32 bytes) | `SecurityConfig`, `JwtProperties` |
| Token e `vaultKey` só em memória; recarregar a página bloqueia o cofre | `AuthProvider` |
| Sessão expirada (401) encerra a sessão e volta ao login com aviso | `lib/api.ts` |
| Erros padronizados (ProblemDetail), sem stack trace, SQL ou dados enviados | `GlobalExceptionHandler` |
| Arquivos: nome no disco é UUID gerado pelo servidor (sem path traversal) | `FileStorageService` |
| Arquivos: limite de 25 MB no servidor e no navegador | `FileStorageService`, `FileForm` |
| Arquivos: tipo identificado pelo conteúdo e não só pela extensão; executáveis recusados | `lib/fileType.ts` |
| Arquivos: download só pelo dono, `Cache-Control: no-store`, caminho interno nunca exposto | `SecureFileController` |
| Arquivos: blob apagado do disco após o commit da exclusão; upload que falha apaga o blob | `SecureFileService` |
| Gerador de senhas com `crypto.getRandomValues` e sem viés de módulo | `lib/passwordGenerator.ts` |
| Busca não inclui o valor das senhas | `dash/types.ts` (`searchFields`) |

## Limitações conhecidas e próximos passos

1. **Busca só no navegador.** Com Zero-Knowledge o servidor não consegue ler os dados, então
   não há como pesquisar no backend. A busca roda nos itens já decifrados em memória, como no
   1Password. Para cofres muito grandes, a alternativa seria um índice cifrado (*blind index*),
   que vaza parte da informação e precisaria de uma análise própria.
2. **Validação de tipo de arquivo no servidor é impossível:** o arquivo chega cifrado.
   A checagem por assinatura acontece no navegador; o servidor só limita o tamanho.
3. **Metadados visíveis no servidor:** quantidade de itens, datas e tamanho aproximado dos
   arquivos (tamanho do blob cifrado = original + 28 bytes).
4. **Recuperação depende da chave.** Sem a senha mestra **e** sem a chave de recuperação, o cofre
   está perdido: é o preço do Zero-Knowledge. Ainda falta trocar a senha mestra estando logado
   (hoje só pela recuperação).
5. **Limite de tentativas em memória:** uma instância só, zera ao reiniciar. O pré-login e o
   cadastro não têm limite próprio (o pré-login não revela se a conta existe).
6. **Sem refresh token:** a sessão dura 30 min e depois pede a senha mestra de novo.
7. **Área de transferência:** senhas copiadas ficam no clipboard até o usuário copiar outra coisa.
8. **Arquivos em disco local** (`KEYUP_FILES_DIR`). Para produção, usar armazenamento de objetos (S3).
   O backup do script não é atômico entre banco e arquivos: rode em horário de pouco uso.
9. **HTTPS** é responsabilidade do deploy (proxy reverso).
10. **Contas criadas antes da versão 2** (sem cofre) não conseguem entrar no fluxo novo e precisam ser recriadas.
