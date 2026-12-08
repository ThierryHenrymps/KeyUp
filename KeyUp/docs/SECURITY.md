# Segurança do KeyUp

Este documento registra o que já está protegido, o que ainda não está e as decisões
pendentes. Ele descreve o código real, não só o planejado.

## Objetivo: Zero-Knowledge

O servidor nunca deve conseguir ler senhas, notas ou arquivos dos usuários.
Para isso, toda cifragem e decifragem do conteúdo acontece **no navegador**. O servidor
guarda apenas dados cifrados e não recebe a senha mestra nem as chaves.

## Estado atual

| Item | Situação |
|---|---|
| Hash da senha de login com Argon2id (19 MiB, 2 iterações, paralelismo 1, salt de 16 bytes por usuário) | Feito |
| Login com resposta e tempo iguais para e-mail inexistente e senha errada | Feito |
| JWT HS256 com expiração de 30 min, emissor validado, segredo obrigatório via `JWT_SECRET` (mín. 32 bytes) | Feito |
| API stateless, rotas protegidas por padrão (só `/api/auth/register` e `/api/auth/login` são públicas) | Feito |
| Erros padronizados (ProblemDetail) sem stack trace, SQL ou dados enviados | Feito |
| Senhas mascaradas no `toString()` dos DTOs; `show-sql` desligado | Feito |
| Credenciais do banco via variáveis de ambiente, nada no repositório | Feito |
| Repositories com buscas restritas ao dono (`findByIdAndVault_User_Id`) | Feito |
| Cifragem do cofre no cliente (AES-256-GCM) | **Pendente** |
| Derivação de chaves no cliente e separação autenticação × cifragem | **Pendente** |
| Endpoints de cofre, senhas, notas e arquivos | **Pendente** |
| Rate limiting no login | **Pendente** |
| Refresh token / revogação de sessão | **Pendente** |
| HTTPS (responsabilidade do deploy / proxy reverso) | **Pendente** |

## Fluxo planejado (ainda não implementado)

1. No cadastro, o navegador gera um `salt` aleatório e deriva, da senha mestra, com Argon2id:
   - `authKey`: enviada ao servidor no lugar da senha mestra. O servidor aplica Argon2id
     de novo sobre ela (o que já acontece hoje com o campo `password`).
   - `masterKey`: **nunca sai do navegador**.
2. O navegador gera uma `vaultKey` aleatória de 256 bits e a cifra com a `masterKey`
   (AES-256-GCM). O servidor guarda só o resultado em `vaults.encrypted_vault_key`
   e o salt em `vaults.kdf_salt`.
3. Cada item (senha, nota, nome de arquivo, arquivo) é cifrado com a `vaultKey` usando
   AES-256-GCM com **nonce de 12 bytes novo a cada operação**. O nonce vai junto do
   texto cifrado em `encrypted_data`.
4. O servidor só armazena e devolve esses blobs. Ele não tem como decifrá-los.

Como `authKey` e `masterKey` saem da mesma derivação mas por caminhos separados, quem
obtiver o hash guardado no servidor não consegue recuperar a chave do cofre.

## Decisões pendentes (precisam ser definidas antes de implementar)

1. **Biblioteca de Argon2id no navegador.** A Web Crypto API não tem Argon2. Opções:
   `hash-wasm` ou `argon2-browser` (WebAssembly). Precisa escolher e fixar parâmetros.
2. **Como separar `authKey` e `masterKey`.** Proposta: derivar 64 bytes com Argon2id e
   aplicar HKDF-SHA256 com rótulos diferentes (`"keyup-auth"`, `"keyup-enc"`).
3. **Onde fica o salt do login.** O navegador precisa do salt antes de autenticar. Isso
   exige um endpoint de "pré-login" que devolva o salt; para não revelar quais e-mails
   existem, ele deve devolver um salt determinístico falso para e-mails desconhecidos.
4. **Recuperação de conta.** Em Zero-Knowledge, esquecer a senha mestra significa perder
   o cofre. É preciso decidir se haverá uma chave de recuperação (como o Emergency Kit do 1Password).
5. **Arquivos.** Onde guardar os blobs cifrados (disco local, S3) e limite de tamanho.

## Riscos conhecidos

- **Metadados em texto puro:** `password_entries.category`, `secure_files.mime_type` e
  `secure_files.file_size` ficam legíveis no servidor. A categoria pode ir para dentro
  de `encrypted_data` se for considerada sensível.
- **Token no navegador:** se o frontend guardar o JWT em `localStorage`, um XSS pode
  roubá-lo. A preferência é mantê-lo só em memória.
- **Sem rate limiting:** hoje é possível tentar muitas senhas seguidas. O custo do
  Argon2id ajuda, mas não substitui um limite por IP e por conta.
- **Até a cifragem no cliente existir, o servidor recebe a senha de login em texto
  (via HTTPS) antes de aplicar o hash.** Isso é o mesmo que a maioria dos sites faz, mas
  ainda não é Zero-Knowledge.
