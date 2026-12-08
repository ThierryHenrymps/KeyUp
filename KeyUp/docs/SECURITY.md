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

## Controles implementados

| Item | Onde |
|---|---|
| Dono dos dados vem sempre do JWT, nunca de um id enviado pelo cliente | `CurrentUser`, services |
| Toda busca por id filtra pelo dono (`findByIdAndVault_User_Id`); id de outro usuário dá 404 | repositories, services |
| Login com resposta e tempo iguais para e-mail inexistente e senha errada | `AuthService` |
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
4. **Sem recuperação de conta.** Esquecer a senha mestra = perder o cofre. Falta um
   "kit de emergência" (chave de recuperação) e um fluxo de troca de senha mestra.
5. **Sem rate limiting** no login e no pré-login. O Argon2id encarece cada tentativa, mas não substitui
   um limite por IP e por conta.
6. **Sem refresh token:** a sessão dura 30 min e depois pede a senha mestra de novo.
7. **Área de transferência:** senhas copiadas ficam no clipboard até o usuário copiar outra coisa.
8. **Arquivos em disco local** (`KEYUP_FILES_DIR`). Para produção, usar armazenamento de objetos (S3)
   e backup junto com o banco.
9. **HTTPS** é responsabilidade do deploy (proxy reverso).
10. **Contas criadas antes da versão 2** (sem cofre) não conseguem entrar no fluxo novo e precisam ser recriadas.
