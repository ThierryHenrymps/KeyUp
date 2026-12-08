package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Chave do cofre cifrada no navegador com a chave derivada da senha mestra, mais o salt da derivacao. */
public record VaultSetupRequest(
        @NotBlank @Size(max = 512) @Pattern(regexp = Ciphertext.PATTERN, message = Ciphertext.MESSAGE)
        String encryptedVaultKey,
        @NotBlank @Size(min = 16, max = 64) @Pattern(regexp = "^[A-Za-z0-9+/]+={0,2}$", message = "deve estar em base64")
        String kdfSalt) {
}
