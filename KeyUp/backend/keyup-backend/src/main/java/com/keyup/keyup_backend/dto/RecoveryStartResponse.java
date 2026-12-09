package com.keyup.keyup_backend.dto;

/** Chave do cofre cifrada com a chave de recuperacao: so o navegador de quem tem a chave abre. */
public record RecoveryStartResponse(String encryptedVaultKeyRecovery) {
}
