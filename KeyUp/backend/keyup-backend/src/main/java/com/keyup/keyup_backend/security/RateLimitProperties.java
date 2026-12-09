package com.keyup.keyup_backend.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Limite de tentativas falhas (login, recuperacao e confirmacao de senha).
 *
 * @param maxFailuresPerAccount falhas permitidas por conta vinda do mesmo IP, dentro da janela
 * @param maxFailuresPerIp      falhas permitidas por IP somando todas as contas (contra ataques em massa)
 * @param window                duracao da janela; o bloqueio termina quando ela acaba
 */
@ConfigurationProperties(prefix = "keyup.security.rate-limit")
public record RateLimitProperties(Integer maxFailuresPerAccount, Integer maxFailuresPerIp, Duration window) {

    public RateLimitProperties {
        if (maxFailuresPerAccount == null) {
            maxFailuresPerAccount = 5;
        }
        if (maxFailuresPerIp == null) {
            maxFailuresPerIp = 30;
        }
        if (window == null) {
            window = Duration.ofMinutes(15);
        }
        if (maxFailuresPerAccount < 1 || maxFailuresPerIp < 1 || window.isNegative() || window.isZero()) {
            throw new IllegalStateException("Configuracao de limite de tentativas invalida.");
        }
    }
}
