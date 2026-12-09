package com.keyup.keyup_backend.repository;


import org.springframework.data.jpa.repository.JpaRepository;

import com.keyup.keyup_backend.entity.User;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Usado a cada requisicao autenticada: so carrega o instante da ultima troca de credenciais. */
    Optional<CredentialsView> findCredentialsViewById(UUID id);

    /** Tem o id junto de proposito: com uma coluna so, um valor nulo viraria Optional vazio. */
    interface CredentialsView {
        UUID getId();

        Instant getCredentialsChangedAt();
    }
}