package com.keyup.keyup_backend.dto;

import com.keyup.keyup_backend.entity.User;

import java.time.LocalDateTime;
import java.util.UUID;

/** Dados publicos do usuario. Nunca inclui o hash da senha. */
public record UserResponse(UUID id, String name, String email, LocalDateTime createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getCreatedAt());
    }
}
