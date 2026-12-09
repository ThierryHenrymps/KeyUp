package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.VaultResponse;
import com.keyup.keyup_backend.entity.Vault;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.PasswordEntryRepository;
import com.keyup.keyup_backend.repository.SecureFileRepository;
import com.keyup.keyup_backend.repository.SecureNoteRepository;
import com.keyup.keyup_backend.repository.VaultRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/** O cofre e sempre encontrado pelo usuario do token, nunca por um id enviado pelo cliente. */
@Service
public class VaultService {

    private final VaultRepository vaults;
    private final PasswordEntryRepository passwords;
    private final SecureNoteRepository notes;
    private final SecureFileRepository files;

    public VaultService(VaultRepository vaults, PasswordEntryRepository passwords,
                        SecureNoteRepository notes, SecureFileRepository files) {
        this.vaults = vaults;
        this.passwords = passwords;
        this.notes = notes;
        this.files = files;
    }

    @Transactional(readOnly = true)
    public Vault requireVault(UUID userId) {
        return vaults.findFirstByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cofre não encontrado."));
    }

    @Transactional(readOnly = true)
    public VaultResponse describe(UUID userId) {
        Vault vault = requireVault(userId);
        VaultResponse.Counts counts = new VaultResponse.Counts(
                passwords.countByVault_User_Id(userId),
                notes.countByVault_User_Id(userId),
                files.countByVault_User_Id(userId));
        return new VaultResponse(vault.getId(), vault.getName(), vault.getEncryptedVaultKey(),
                vault.getKdfSalt(), vault.getCreatedAt(), vault.getEncryptedVaultKeyRecovery() != null, counts);
    }
}
