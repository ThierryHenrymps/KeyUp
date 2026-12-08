package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Senha ou nota cifrada no navegador. O limite (~1 MB) cobre notas longas. */
public record EncryptedItemRequest(
        @NotBlank @Size(max = 1_400_000) @Pattern(regexp = Ciphertext.PATTERN, message = Ciphertext.MESSAGE)
        String encryptedData) {
}
