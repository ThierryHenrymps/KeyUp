package com.keyup.keyup_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Segunda etapa: define a nova senha mestra. "password" e a nova authKey e "vault" traz a mesma
 * chave do cofre, agora cifrada com a chave derivada da nova senha (e um salt novo).
 */
public record RecoveryCompleteRequest(
        @NotBlank @Size(max = 180) String email,
        @NotBlank @Size(max = 64) String recoveryAuthKey,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotNull @Valid VaultSetupRequest vault) {

    public RecoveryCompleteRequest {
        email = email == null ? null : email.trim();
    }

    @Override
    public String toString() {
        return "RecoveryCompleteRequest[email=" + email + ", recoveryAuthKey=***, password=***]";
    }
}
