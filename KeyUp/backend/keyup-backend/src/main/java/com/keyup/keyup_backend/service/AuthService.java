package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.AuthResponse;
import com.keyup.keyup_backend.dto.LoginRequest;
import com.keyup.keyup_backend.dto.PreloginResponse;
import com.keyup.keyup_backend.dto.RegisterRequest;
import com.keyup.keyup_backend.dto.UserResponse;
import com.keyup.keyup_backend.entity.User;
import com.keyup.keyup_backend.entity.Vault;
import com.keyup.keyup_backend.exception.EmailAlreadyInUseException;
import com.keyup.keyup_backend.exception.InvalidCredentialsException;
import com.keyup.keyup_backend.repository.UserRepository;
import com.keyup.keyup_backend.repository.VaultRepository;
import com.keyup.keyup_backend.security.JwtProperties;
import com.keyup.keyup_backend.security.TokenService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;

@Service
public class AuthService {

    private static final String DEFAULT_VAULT_NAME = "Pessoal";

    private final UserRepository users;
    private final VaultRepository vaults;
    private final byte[] fakeSaltKey;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    /**
     * Hash de uma senha qualquer, usado quando o e-mail nao existe: o login leva o mesmo tempo
     * nos dois casos e a resposta nao revela se a conta existe.
     */
    private final String dummyHash;

    public AuthService(UserRepository users, VaultRepository vaults, PasswordEncoder passwordEncoder,
                       TokenService tokenService, JwtProperties jwtProperties) {
        this.users = users;
        this.vaults = vaults;
        this.fakeSaltKey = hmac(jwtProperties.secretBytes(), "keyup-prelogin-salt".getBytes(StandardCharsets.UTF_8));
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
        User saved = users.saveAndFlush(user);

        // O cofre nasce junto com a conta. A chave dele chega cifrada: o servidor nunca a ve.
        Vault vault = new Vault();
        vault.setName(DEFAULT_VAULT_NAME);
        vault.setUser(saved);
        vault.setEncryptedVaultKey(request.vault().encryptedVaultKey());
        vault.setKdfSalt(request.vault().kdfSalt());
        vaults.saveAndFlush(vault);
        return UserResponse.from(saved);
    }

    /**
     * Devolve o salt da derivacao de chaves. Para e-mail desconhecido devolve um salt falso,
     * mas sempre o mesmo para aquele e-mail: a resposta nao revela se a conta existe.
     */
    @Transactional(readOnly = true)
    public PreloginResponse prelogin(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        String salt = users.findByEmail(email)
                .flatMap(u -> vaults.findFirstByUser_Id(u.getId()))
                .map(Vault::getKdfSalt)
                .orElseGet(() -> fakeSalt(email));
        return new PreloginResponse(PreloginResponse.KDF_V1, salt);
    }

    private String fakeSalt(String email) {
        byte[] mac = hmac(fakeSaltKey, email.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(Arrays.copyOf(mac, 16));
    }

    private static byte[] hmac(byte[] key, byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 indisponivel", e);
        }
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
