-- Chave de recuperacao (Zero-Knowledge) e invalidacao de sessoes apos troca de credenciais.
--
-- users.recovery_auth_hash: Argon2id da "recoveryAuthKey" derivada no navegador a partir da chave
--   de recuperacao. O servidor nunca recebe a chave de recuperacao em si.
-- vaults.encrypted_vault_key_recovery: a mesma chave do cofre, cifrada com a chave derivada da
--   chave de recuperacao. So o dono da chave de recuperacao consegue abrir.
-- users.credentials_changed_at: tokens emitidos antes desse instante deixam de valer.
--
-- As colunas aceitam NULL porque contas antigas ainda nao tem chave de recuperacao.

ALTER TABLE users ADD COLUMN recovery_auth_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN credentials_changed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE vaults ADD COLUMN encrypted_vault_key_recovery TEXT;
