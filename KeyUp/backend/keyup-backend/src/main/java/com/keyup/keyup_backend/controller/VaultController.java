package com.keyup.keyup_backend.controller;

import com.keyup.keyup_backend.dto.RecoveryKeyUpdateRequest;
import com.keyup.keyup_backend.dto.VaultResponse;
import com.keyup.keyup_backend.security.CurrentUser;
import com.keyup.keyup_backend.service.AuthService;
import com.keyup.keyup_backend.service.VaultService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/vault")
public class VaultController {

    private final VaultService vaultService;
    private final AuthService authService;

    public VaultController(VaultService vaultService, AuthService authService) {
        this.vaultService = vaultService;
        this.authService = authService;
    }

    @GetMapping
    public VaultResponse get(@AuthenticationPrincipal Jwt jwt) {
        return vaultService.describe(CurrentUser.id(jwt));
    }

    /** Gera ou troca a chave de recuperacao. Exige a senha mestra atual (authKey). */
    @PutMapping("/recovery-key")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateRecoveryKey(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RecoveryKeyUpdateRequest request,
                                  HttpServletRequest http) {
        authService.updateRecoveryKey(CurrentUser.id(jwt), request, http.getRemoteAddr());
    }
}
