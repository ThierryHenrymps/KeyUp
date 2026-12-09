package com.keyup.keyup_backend.security;

import com.keyup.keyup_backend.entity.User;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

/** Emite tokens de acesso. O subject e o id do usuario; nenhum dado sensivel vai no token. */
@Service
public class TokenService {

    /**
     * Versao das credenciais quando o token foi emitido. Se a senha mestra for redefinida,
     * a versao muda e os tokens antigos sao recusados (ver CredentialsVersionValidator).
     */
    public static final String CREDENTIALS_CLAIM = "cred";

    private final JwtEncoder encoder;
    private final JwtProperties properties;
    private final Clock clock;

    public TokenService(JwtEncoder encoder, JwtProperties properties, Clock clock) {
        this.encoder = encoder;
        this.properties = properties;
        this.clock = clock;
    }

    public IssuedToken issueAccessToken(User user) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.accessTokenTtl());
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(properties.issuer())
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .id(UUID.randomUUID().toString())
                .claim(CREDENTIALS_CLAIM, credentialsVersion(user.getCredentialsChangedAt()))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String value = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new IssuedToken(value, properties.accessTokenTtl().toSeconds());
    }

    public static long credentialsVersion(Instant changedAt) {
        return changedAt == null ? 0L : changedAt.toEpochMilli();
    }

    public record IssuedToken(String value, long expiresInSeconds) {
    }
}
