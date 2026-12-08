package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.EncryptedItemResponse;
import com.keyup.keyup_backend.entity.SecureNote;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.SecureNoteRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class SecureNoteService {

    private final SecureNoteRepository repository;
    private final VaultService vaultService;

    public SecureNoteService(SecureNoteRepository repository, VaultService vaultService) {
        this.repository = repository;
        this.vaultService = vaultService;
    }

    @Transactional(readOnly = true)
    public List<EncryptedItemResponse> list(UUID userId) {
        UUID vaultId = vaultService.requireVault(userId).getId();
        return repository.findAllByVault_IdOrderByCreatedAtDesc(vaultId).stream().map(SecureNoteService::toResponse).toList();
    }

    @Transactional
    public EncryptedItemResponse create(UUID userId, String encryptedData) {
        SecureNote entry = new SecureNote();
        entry.setVault(vaultService.requireVault(userId));
        entry.setEncryptedData(encryptedData);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public EncryptedItemResponse update(UUID userId, UUID id, String encryptedData) {
        SecureNote entry = owned(userId, id);
        entry.setEncryptedData(encryptedData);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        repository.delete(owned(userId, id));
    }

    /** 404 tanto para id inexistente quanto para item de outro usuario: nao revela que ele existe. */
    private SecureNote owned(UUID userId, UUID id) {
        return repository.findByIdAndVault_User_Id(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado."));
    }

    private static EncryptedItemResponse toResponse(SecureNote e) {
        return new EncryptedItemResponse(e.getId(), e.getEncryptedData(), e.getCreatedAt(), e.getUpdatedAt());
    }
}
