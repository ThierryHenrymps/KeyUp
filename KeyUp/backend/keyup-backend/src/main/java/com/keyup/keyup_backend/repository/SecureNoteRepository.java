package com.keyup.keyup_backend.repository;

import com.keyup.keyup_backend.entity.SecureNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SecureNoteRepository extends JpaRepository<SecureNote, UUID> {

    List<SecureNote> findAllByVault_IdOrderByCreatedAtDesc(UUID vaultId);

    /** Busca restrita ao dono do cofre: impede acessar itens de outro usuario pelo id. */
    Optional<SecureNote> findByIdAndVault_User_Id(UUID id, UUID userId);

    long countByVault_User_Id(UUID userId);
}
