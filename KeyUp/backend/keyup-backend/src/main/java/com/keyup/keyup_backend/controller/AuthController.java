package com.keyup.keyup_backend.controller;

import com.keyup.keyup_backend.dto.AuthResponse;
import com.keyup.keyup_backend.dto.LoginRequest;
import com.keyup.keyup_backend.dto.PreloginRequest;
import com.keyup.keyup_backend.dto.PreloginResponse;
import com.keyup.keyup_backend.dto.RecoveryCompleteRequest;
import com.keyup.keyup_backend.dto.RecoveryStartRequest;
import com.keyup.keyup_backend.dto.RecoveryStartResponse;
import com.keyup.keyup_backend.dto.RegisterRequest;
import com.keyup.keyup_backend.dto.UserResponse;
import com.keyup.keyup_backend.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/prelogin")
    public PreloginResponse prelogin(@Valid @RequestBody PreloginRequest request) {
        return authService.prelogin(request.email());
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        return authService.login(request, http.getRemoteAddr());
    }

    @PostMapping("/recovery/start")
    public RecoveryStartResponse startRecovery(@Valid @RequestBody RecoveryStartRequest request, HttpServletRequest http) {
        return authService.startRecovery(request, http.getRemoteAddr());
    }

    @PostMapping("/recovery/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void completeRecovery(@Valid @RequestBody RecoveryCompleteRequest request, HttpServletRequest http) {
        authService.completeRecovery(request, http.getRemoteAddr());
    }
}
