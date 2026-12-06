package com.keyup.keyup_backend.repository;


import org.springframework.data.jpa.repository.JpaRepository;

import com.keyup.keyup_backend.entity.User;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}