package com.keyup.keyup_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Cadastro. O limite maximo da senha evita abuso do Argon2 com entradas enormes.
 * "password" e a chave de autenticacao derivada no navegador (Argon2id + HKDF), nunca a senha mestra.
 * "recovery" e o material da chave de recuperacao, tambem gerado no navegador.
 * Ver docs/SECURITY.md.
 */
public record RegisterRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Email @Size(max = 180) String email,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotNull @Valid VaultSetupRequest vault,
        @NotNull @Valid RecoverySetupRequest recovery) {

    public RegisterRequest {
        name = name == null ? null : name.trim();
        email = email == null ? null : email.trim();
    }

    @Override
    public String toString() {
        return "RegisterRequest[name=" + name + ", email=" + email + ", password=***]";
    }
}
