package com.keyup.keyup_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PreloginRequest(@NotBlank @Size(max = 180) String email) {

    public PreloginRequest {
        email = email == null ? null : email.trim();
    }
}
