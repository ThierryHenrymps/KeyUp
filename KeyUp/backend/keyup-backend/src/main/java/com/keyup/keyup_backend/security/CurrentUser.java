package com.keyup.keyup_backend.security;

import org.springframework.security.oauth2.jwt.Jwt;

import java.util.UUID;

/** Extrai o id do usuario autenticado a partir do JWT validado. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static UUID id(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
