package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.AuthResponse;
import com.keyup.keyup_backend.dto.LoginRequest;
import com.keyup.keyup_backend.dto.PreloginResponse;
import com.keyup.keyup_backend.dto.RecoveryCompleteRequest;
import com.keyup.keyup_backend.dto.RecoveryKeyUpdateRequest;
import com.keyup.keyup_backend.dto.RecoveryStartRequest;
import com.keyup.keyup_backend.dto.RecoveryStartResponse;
import com.keyup.keyup_backend.dto.RegisterRequest;
import com.keyup.keyup_backend.dto.UserResponse;
import com.keyup.keyup_backend.entity.User;
import com.keyup.keyup_backend.entity.Vault;
import com.keyup.keyup_backend.exception.EmailAlreadyInUseException;
import com.keyup.keyup_backend.exception.IncorrectCurrentPasswordException;
import com.keyup.keyup_backend.exception.InvalidCredentialsException;
import com.keyup.keyup_backend.exception.InvalidRecoveryKeyException;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.UserRepository;
import com.keyup.keyup_backend.repository.VaultRepository;
import com.keyup.keyup_backend.security.AttemptLimiter;
import com.keyup.keyup_backend.security.JwtProperties;
import com.keyup.keyup_backend.security.TokenService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final String DEFAULT_VAULT_NAME = "Pessoal";

    /** Escopos do limite de tentativas: cada operacao conta separado por conta, e junto por IP. */
    static final String SCOPE_LOGIN = "login";
    static final String SCOPE_RECOVERY = "recovery";
    static final String SCOPE_REAUTH = "reauth";

    private final UserRepository users;
    private final VaultRepository vaults;
    private final byte[] fakeSaltKey;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final AttemptLimiter limiter;
    private final Clock clock;

    /**
     * Hash de uma senha qualquer, usado quando o e-mail nao existe: a verificacao leva o mesmo
     * tempo nos dois casos e a resposta nao revela se a conta existe.
     */
    private final String dummyHash;

    public AuthService(UserRepository users, VaultRepository vaults, PasswordEncoder passwordEncoder,
                       TokenService tokenService, JwtProperties jwtProperties, AttemptLimiter limiter, Clock clock) {
        this.users = users;
        this.vaults = vaults;
        this.fakeSaltKey = hmac(jwtProperties.secretBytes(), "keyup-prelogin-salt".getBytes(StandardCharsets.UTF_8));
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.limiter = limiter;
        this.clock = clock;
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
        user.setRecoveryAuthHash(passwordEncoder.encode(request.recovery().recoveryAuthKey()));
        User saved = users.saveAndFlush(user);

        // O cofre nasce junto com a conta. As chaves dele chegam cifradas: o servidor nunca as ve.
        Vault vault = new Vault();
        vault.setName(DEFAULT_VAULT_NAME);
        vault.setUser(saved);
        vault.setEncryptedVaultKey(request.vault().encryptedVaultKey());
        vault.setEncryptedVaultKeyRecovery(request.recovery().encryptedVaultKey());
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

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, String ip) {
        String email = normalizeEmail(request.email());
        // Checa o bloqueio antes do Argon2id: tentativa bloqueada nao gasta CPU do servidor.
        limiter.checkAllowed(SCOPE_LOGIN, email, ip);
        Optional<User> user = users.findByEmail(email);
        if (!matches(request.password(), user.map(User::getPasswordHash))) {
            limiter.recordFailure(SCOPE_LOGIN, email, ip);
            throw new InvalidCredentialsException();
        }
        limiter.recordSuccess(SCOPE_LOGIN, email, ip);
        TokenService.IssuedToken token = tokenService.issueAccessToken(user.get());
        return AuthResponse.bearer(token.value(), token.expiresInSeconds(), UserResponse.from(user.get()));
    }

    /** Recuperacao, etapa 1: confere a chave de recuperacao e devolve a chave do cofre cifrada com ela. */
    @Transactional(readOnly = true)
    public RecoveryStartResponse startRecovery(RecoveryStartRequest request, String ip) {
        Vault vault = verifyRecovery(request.email(), request.recoveryAuthKey(), ip);
        return new RecoveryStartResponse(vault.getEncryptedVaultKeyRecovery());
    }

    /**
     * Recuperacao, etapa 2: troca a senha mestra. A chave do cofre continua a mesma (so muda quem a
     * protege), entao nenhum item precisa ser cifrado de novo e a chave de recuperacao continua valendo.
     * Sessoes abertas antes da troca deixam de valer.
     */
    @Transactional
    public void completeRecovery(RecoveryCompleteRequest request, String ip) {
        Vault vault = verifyRecovery(request.email(), request.recoveryAuthKey(), ip);
        User user = vault.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setCredentialsChangedAt(now());
        vault.setEncryptedVaultKey(request.vault().encryptedVaultKey());
        vault.setKdfSalt(request.vault().kdfSalt());
    }

    /**
     * Gera ou troca a chave de recuperacao de quem esta logado. Exige a senha mestra atual (authKey),
     * para que um token roubado nao baste. A chave antiga deixa de funcionar.
     */
    @Transactional
    public void updateRecoveryKey(UUID userId, RecoveryKeyUpdateRequest request, String ip) {
        String account = userId.toString();
        limiter.checkAllowed(SCOPE_REAUTH, account, ip);
        User user = users.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Conta não encontrada."));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            limiter.recordFailure(SCOPE_REAUTH, account, ip);
            throw new IncorrectCurrentPasswordException();
        }
        limiter.recordSuccess(SCOPE_REAUTH, account, ip);
        Vault vault = vaults.findFirstByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cofre não encontrado."));
        user.setRecoveryAuthHash(passwordEncoder.encode(request.recovery().recoveryAuthKey()));
        vault.setEncryptedVaultKeyRecovery(request.recovery().encryptedVaultKey());
    }

    private Vault verifyRecovery(String rawEmail, String recoveryAuthKey, String ip) {
        String email = normalizeEmail(rawEmail);
        limiter.checkAllowed(SCOPE_RECOVERY, email, ip);
        Optional<Vault> vault = users.findByEmail(email)
                .filter(u -> u.getRecoveryAuthHash() != null)
                .flatMap(u -> vaults.findFirstByUser_Id(u.getId()))
                .filter(v -> v.getEncryptedVaultKeyRecovery() != null);
        if (!matches(recoveryAuthKey, vault.map(v -> v.getUser().getRecoveryAuthHash()))) {
            limiter.recordFailure(SCOPE_RECOVERY, email, ip);
            throw new InvalidRecoveryKeyException();
        }
        limiter.recordSuccess(SCOPE_RECOVERY, email, ip);
        return vault.get();
    }

    /** Sempre roda o Argon2id, mesmo sem conta, para o tempo de resposta nao revelar nada. */
    private boolean matches(String secret, Optional<String> hash) {
        boolean ok = passwordEncoder.matches(secret, hash.orElse(dummyHash));
        return hash.isPresent() && ok;
    }

    /** Em milissegundos: e o valor que vai no claim "cred" do token e precisa bater exatamente. */
    private java.time.Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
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

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
