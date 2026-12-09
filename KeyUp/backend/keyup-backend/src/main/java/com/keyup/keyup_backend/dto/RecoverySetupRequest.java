package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Material da chave de recuperacao, gerado no navegador. O servidor nunca recebe a chave em si:
 * recebe a recoveryAuthKey (derivada por HKDF, guardada como hash Argon2id) e a chave do cofre
 * cifrada com a outra chave derivada, que nunca sai do navegador.
 */
public record RecoverySetupRequest(
        @NotBlank @Size(min = 40, max = 64) @Pattern(regexp = "^[A-Za-z0-9+/]+={0,2}$", message = "deve estar em base64")
        String recoveryAuthKey,
        @NotBlank @Size(max = 512) @Pattern(regexp = Ciphertext.PATTERN, message = Ciphertext.MESSAGE)
        String encryptedVaultKey) {

    @Override
    public String toString() {
        return "RecoverySetupRequest[recoveryAuthKey=***, encryptedVaultKey=***]";
    }
}
