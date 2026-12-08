package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.EncryptedItemResponse;
import com.keyup.keyup_backend.entity.PasswordEntry;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.PasswordEntryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class PasswordEntryService {

    private final PasswordEntryRepository repository;
    private final VaultService vaultService;

    public PasswordEntryService(PasswordEntryRepository repository, VaultService vaultService) {
        this.repository = repository;
        this.vaultService = vaultService;
    }

    @Transactional(readOnly = true)
    public List<EncryptedItemResponse> list(UUID userId) {
        UUID vaultId = vaultService.requireVault(userId).getId();
        return repository.findAllByVault_IdOrderByCreatedAtDesc(vaultId).stream().map(PasswordEntryService::toResponse).toList();
    }

    @Transactional
    public EncryptedItemResponse create(UUID userId, String encryptedData) {
        PasswordEntry entry = new PasswordEntry();
        entry.setVault(vaultService.requireVault(userId));
        entry.setEncryptedData(encryptedData);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public EncryptedItemResponse update(UUID userId, UUID id, String encryptedData) {
        PasswordEntry entry = owned(userId, id);
        entry.setEncryptedData(encryptedData);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        repository.delete(owned(userId, id));
    }

    /** 404 tanto para id inexistente quanto para item de outro usuario: nao revela que ele existe. */
    private PasswordEntry owned(UUID userId, UUID id) {
        return repository.findByIdAndVault_User_Id(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado."));
    }

    private static EncryptedItemResponse toResponse(PasswordEntry e) {
        return new EncryptedItemResponse(e.getId(), e.getEncryptedData(), e.getCreatedAt(), e.getUpdatedAt());
    }
}
