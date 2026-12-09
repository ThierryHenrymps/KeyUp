package com.keyup.keyup_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Gera (ou troca) a chave de recuperacao de quem ja esta logado. Exige a authKey atual: um token
 * roubado sozinho nao basta para trocar a chave de recuperacao.
 */
public record RecoveryKeyUpdateRequest(
        @NotBlank @Size(max = 128) String currentPassword,
        @NotNull @Valid RecoverySetupRequest recovery) {

    @Override
    public String toString() {
        return "RecoveryKeyUpdateRequest[currentPassword=***]";
    }
}
