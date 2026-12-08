package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.AuthResponse;
import com.keyup.keyup_backend.dto.LoginRequest;
import com.keyup.keyup_backend.dto.RegisterRequest;
import com.keyup.keyup_backend.dto.UserResponse;
import com.keyup.keyup_backend.entity.User;
import com.keyup.keyup_backend.exception.EmailAlreadyInUseException;
import com.keyup.keyup_backend.exception.InvalidCredentialsException;
import com.keyup.keyup_backend.repository.UserRepository;
import com.keyup.keyup_backend.security.TokenService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    /**
     * Hash de uma senha qualquer, usado quando o e-mail nao existe: o login leva o mesmo tempo
     * nos dois casos e a resposta nao revela se a conta existe.
     */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokenService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.dummyHash = passwordEncoder.encode("keyup-dummy-password-for-timing");
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (users.existsByEmail(email)) {
            throw new EmailAlreadyInUseException();
        }
        User user = new User();
        user.setName(request.name());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        return UserResponse.from(users.saveAndFlush(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        Optional<User> user = users.findByEmail(normalizeEmail(request.email()));
        String hash = user.map(User::getPasswordHash).orElse(dummyHash);
        boolean matches = passwordEncoder.matches(request.password(), hash);
        if (user.isEmpty() || !matches) {
            throw new InvalidCredentialsException();
        }
        TokenService.IssuedToken token = tokenService.issueAccessToken(user.get());
        return AuthResponse.bearer(token.value(), token.expiresInSeconds(), UserResponse.from(user.get()));
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
