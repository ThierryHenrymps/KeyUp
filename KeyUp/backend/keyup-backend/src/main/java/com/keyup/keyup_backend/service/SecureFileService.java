package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.FileResponse;
import com.keyup.keyup_backend.entity.SecureFile;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.SecureFileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.InputStream;
import java.util.List;
import java.util.UUID;

@Service
public class SecureFileService {

    private final SecureFileRepository repository;
    private final VaultService vaultService;
    private final FileStorageService storage;

    public SecureFileService(SecureFileRepository repository, VaultService vaultService, FileStorageService storage) {
        this.repository = repository;
        this.vaultService = vaultService;
        this.storage = storage;
    }

    @Transactional(readOnly = true)
    public List<FileResponse> list(UUID userId) {
        UUID vaultId = vaultService.requireVault(userId).getId();
        return repository.findAllByVault_IdOrderByCreatedAtDesc(vaultId).stream().map(FileResponse::from).toList();
    }

    /**
     * Grava o blob primeiro e o registro depois. Se o banco falhar, o blob e apagado,
     * entao nao sobra arquivo orfao no disco.
     */
    @Transactional
    public FileResponse upload(UUID userId, String encryptedMetadata, InputStream encryptedContent) {
        var vault = vaultService.requireVault(userId);
        String key = storage.store(encryptedContent);
        deleteBlobIfRolledBack(key);
        SecureFile file = new SecureFile();
        file.setVault(vault);
        file.setEncryptedMetadata(encryptedMetadata);
        file.setStorageKey(key);
        file.setFileSize(storage.size(key));
        return FileResponse.from(repository.saveAndFlush(file));
    }

    @Transactional
    public FileResponse updateMetadata(UUID userId, UUID id, String encryptedMetadata) {
        SecureFile file = owned(userId, id);
        file.setEncryptedMetadata(encryptedMetadata);
        return FileResponse.from(repository.saveAndFlush(file));
    }

    @Transactional(readOnly = true)
    public Download download(UUID userId, UUID id) {
        SecureFile file = owned(userId, id);
        return new Download(storage.open(file.getStorageKey()), storage.size(file.getStorageKey()));
    }

    /** Apaga o registro e, so depois do commit, o blob no disco. */
    @Transactional
    public void delete(UUID userId, UUID id) {
        SecureFile file = owned(userId, id);
        String key = file.getStorageKey();
        repository.delete(file);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                storage.delete(key);
            }
        });
    }

    private void deleteBlobIfRolledBack(String key) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    storage.delete(key);
                }
            }
        });
    }

    private SecureFile owned(UUID userId, UUID id) {
        return repository.findByIdAndVault_User_Id(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado."));
    }

    public record Download(InputStream content, long size) {
    }
}
