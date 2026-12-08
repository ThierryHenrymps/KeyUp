package com.keyup.keyup_backend.dto;

import com.keyup.keyup_backend.entity.SecureFile;

import java.time.LocalDateTime;
import java.util.UUID;

/** Nunca expoe a chave/caminho interno de armazenamento. */
public record FileResponse(UUID id, String encryptedMetadata, long encryptedSize,
                           LocalDateTime createdAt, LocalDateTime updatedAt) {

    public static FileResponse from(SecureFile file) {
        return new FileResponse(file.getId(), file.getEncryptedMetadata(),
                file.getFileSize() == null ? 0 : file.getFileSize(), file.getCreatedAt(), file.getUpdatedAt());
    }
}
