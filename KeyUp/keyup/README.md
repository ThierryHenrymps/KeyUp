# KeyUp — Frontend

React 19, TypeScript e Vite.

```bash
npm install
npm run dev      # http://localhost:5173, /api vai para o backend em localhost:8080
npm test         # testes de criptografia, busca, gerador e tipo de arquivo
npm run build
```

Para apontar o proxy para outro backend: `KEYUP_API_PROXY=http://localhost:8081 npm run dev`.
Em produção, defina `VITE_API_URL` com a URL da API.

Teste ponta a ponta contra um backend rodando (cria contas de teste nesse banco):

```bash
KEYUP_E2E_API=http://localhost:8080/api npx vitest run src/e2e.test.ts
```

## Estrutura

- `src/crypto/` — derivação de chaves (Argon2id + HKDF) e AES-256-GCM. Ver `docs/SECURITY.md`.
- `src/services/` — uma camada por recurso (`authService`, `vaultService`, `passwordService`,
  `noteService`, `fileService`); componentes não chamam `fetch` direto.
- `src/lib/api.ts` — URL da API, token, erros e sessão expirada em um só lugar.
- `src/auth/` — sessão em memória (token + chave do cofre).
- `src/dash/` — o cofre: `useVault` (estado e operações), `parts/` (telas) e `forms/` (formulários).
