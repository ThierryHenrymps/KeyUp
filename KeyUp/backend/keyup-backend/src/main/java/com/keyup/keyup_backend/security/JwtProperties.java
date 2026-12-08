package com.keyup.keyup_backend.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.Base64;

/**
 * Configuracao do JWT de acesso. O segredo vem da variavel de ambiente JWT_SECRET
 * e a aplicacao nao sobe se ele estiver ausente ou fraco.
 */
@ConfigurationProperties(prefix = "keyup.security.jwt")
public record JwtProperties(String secret, String issuer, Duration accessTokenTtl) {

    private static final int MIN_SECRET_BYTES = 32;

    public JwtProperties {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException(
                    "JWT_SECRET nao configurado. Gere um com: openssl rand -base64 32");
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(secret.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("JWT_SECRET deve estar em base64.");
        }
        if (decoded.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("JWT_SECRET deve ter pelo menos 32 bytes (256 bits).");
        }
        if (issuer == null || issuer.isBlank()) {
            issuer = "keyup";
        }
        if (accessTokenTtl == null) {
            accessTokenTtl = Duration.ofMinutes(30);
        }
    }

    public byte[] secretBytes() {
        return Base64.getDecoder().decode(secret.trim());
    }
}
