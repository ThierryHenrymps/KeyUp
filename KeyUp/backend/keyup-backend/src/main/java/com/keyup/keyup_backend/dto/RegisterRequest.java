package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Cadastro. O limite maximo da senha evita abuso do Argon2 com entradas enormes.
 * Na fase Zero-Knowledge, "password" passara a ser a chave de autenticacao derivada no cliente
 * (ver docs/SECURITY.md); o servidor trata o valor da mesma forma.
 */
public record RegisterRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Email @Size(max = 180) String email,
        @NotBlank @Size(min = 12, max = 128) String password) {

    public RegisterRequest {
        name = name == null ? null : name.trim();
        email = email == null ? null : email.trim();
    }

    @Override
    public String toString() {
        return "RegisterRequest[name=" + name + ", email=" + email + ", password=***]";
    }
}
