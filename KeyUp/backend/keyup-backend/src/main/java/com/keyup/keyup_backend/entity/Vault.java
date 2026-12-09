package com.keyup.keyup_backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "vaults")
public class Vault {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "encrypted_vault_key", nullable = false, columnDefinition = "TEXT")
    private String encryptedVaultKey;

    /** Chave do cofre cifrada com a chave de recuperacao. Nula em contas antigas. */
    @Column(name = "encrypted_vault_key_recovery", columnDefinition = "TEXT")
    private String encryptedVaultKeyRecovery;

    @Column(name = "kdf_salt", nullable = false)
    private String kdfSalt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEncryptedVaultKey() {
        return encryptedVaultKey;
    }

    public void setEncryptedVaultKey(String encryptedVaultKey) {
        this.encryptedVaultKey = encryptedVaultKey;
    }

    public String getEncryptedVaultKeyRecovery() {
        return encryptedVaultKeyRecovery;
    }

    public void setEncryptedVaultKeyRecovery(String encryptedVaultKeyRecovery) {
        this.encryptedVaultKeyRecovery = encryptedVaultKeyRecovery;
    }

    public String getKdfSalt() {
        return kdfSalt;
    }

    public void setKdfSalt(String kdfSalt) {
        this.kdfSalt = kdfSalt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }
}

