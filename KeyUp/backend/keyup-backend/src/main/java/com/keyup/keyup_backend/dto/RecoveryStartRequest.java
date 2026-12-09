package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Primeira etapa da recuperacao: prova que a pessoa tem a chave de recuperacao. */
public record RecoveryStartRequest(
        @NotBlank @Size(max = 180) String email,
        @NotBlank @Size(max = 64) String recoveryAuthKey) {

    public RecoveryStartRequest {
        email = email == null ? null : email.trim();
    }

    @Override
    public String toString() {
        return "RecoveryStartRequest[email=" + email + ", recoveryAuthKey=***]";
    }
}
