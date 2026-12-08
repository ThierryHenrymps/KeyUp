package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record FileMetadataRequest(
        @NotBlank @Size(max = 20_000) @Pattern(regexp = Ciphertext.PATTERN, message = Ciphertext.MESSAGE)
        String encryptedMetadata) {
}
