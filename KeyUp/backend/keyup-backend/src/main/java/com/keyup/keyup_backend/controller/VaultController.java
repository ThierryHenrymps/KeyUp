package com.keyup.keyup_backend.controller;

import com.keyup.keyup_backend.dto.VaultResponse;
import com.keyup.keyup_backend.security.CurrentUser;
import com.keyup.keyup_backend.service.VaultService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/vault")
public class VaultController {

    private final VaultService vaultService;

    public VaultController(VaultService vaultService) {
        this.vaultService = vaultService;
    }

    @GetMapping
    public VaultResponse get(@AuthenticationPrincipal Jwt jwt) {
        return vaultService.describe(CurrentUser.id(jwt));
    }
}
