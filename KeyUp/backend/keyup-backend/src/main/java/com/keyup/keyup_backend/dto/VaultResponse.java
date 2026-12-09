package com.keyup.keyup_backend.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record VaultResponse(UUID id, String name, String encryptedVaultKey, String kdfSalt,
                            LocalDateTime createdAt, boolean hasRecoveryKey, Counts counts) {

    public record Counts(long passwords, long notes, long files) {
    }
}
