package com.keyup.keyup_backend.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record EncryptedItemResponse(UUID id, String encryptedData, LocalDateTime createdAt, LocalDateTime updatedAt) {
}
