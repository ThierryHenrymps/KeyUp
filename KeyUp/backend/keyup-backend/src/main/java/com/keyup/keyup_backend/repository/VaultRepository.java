package com.keyup.keyup_backend.repository;

import com.keyup.keyup_backend.entity.Vault;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VaultRepository extends JpaRepository<Vault, UUID> {

    List<Vault> findAllByUser_IdOrderByCreatedAtAsc(UUID userId);

    /** Busca restrita ao dono: impede acessar o cofre de outro usuario pelo id. */
    Optional<Vault> findByIdAndUser_Id(UUID id, UUID userId);

    Optional<Vault> findFirstByUser_Id(UUID userId);

    long countByUser_Id(UUID userId);
}
