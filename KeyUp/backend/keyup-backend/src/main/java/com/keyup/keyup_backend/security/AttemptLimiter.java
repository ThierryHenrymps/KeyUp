package com.keyup.keyup_backend.security;

import com.keyup.keyup_backend.exception.TooManyAttemptsException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Conta tentativas falhas por chave (conta + IP, e so IP) numa janela fixa.
 *
 * Fica em memoria: serve para uma instancia so do backend. Com varias instancias, trocar por um
 * armazenamento compartilhado (ex.: Redis). Reiniciar o servidor zera os contadores.
 *
 * O bloqueio por conta usa conta + IP: assim um atacante nao consegue trancar a conta de outra
 * pessoa so errando a senha dela de outro lugar. Ataques espalhados por muitos IPs continuam
 * caros porque cada palpite exige rodar o Argon2id (64 MiB) no cliente.
 */
@Component
public class AttemptLimiter {

    /** Acima disso, entradas vencidas sao removidas antes de criar novas (evita crescer sem limite). */
    private static final int CLEANUP_THRESHOLD = 10_000;

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final RateLimitProperties properties;
    private final Clock clock;

    public AttemptLimiter(RateLimitProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    /** Lanca TooManyAttemptsException se a conta (vinda desse IP) ou o IP estiverem bloqueados. */
    public void checkAllowed(String scope, String account, String ip) {
        Instant now = clock.instant();
        Duration wait = max(
                remainingLock(accountKey(scope, account, ip), properties.maxFailuresPerAccount(), now),
                remainingLock(ipKey(ip), properties.maxFailuresPerIp(), now));
        if (!wait.isZero()) {
            throw new TooManyAttemptsException(wait);
        }
    }

    public void recordFailure(String scope, String account, String ip) {
        Instant now = clock.instant();
        if (windows.size() > CLEANUP_THRESHOLD) {
            windows.values().removeIf(w -> w.expired(now, properties.window()));
        }
        increment(accountKey(scope, account, ip), now);
        increment(ipKey(ip), now);
    }

    /** Depois de um acerto, a conta volta a ter todas as tentativas. O contador do IP continua. */
    public void recordSuccess(String scope, String account, String ip) {
        windows.remove(accountKey(scope, account, ip));
    }

    /** So para testes. */
    public void clear() {
        windows.clear();
    }

    private void increment(String key, Instant now) {
        windows.compute(key, (k, w) -> (w == null || w.expired(now, properties.window()))
                ? new Window(now, 1)
                : new Window(w.start(), w.failures() + 1));
    }

    private Duration remainingLock(String key, int max, Instant now) {
        Window w = windows.get(key);
        if (w == null || w.failures() < max || w.expired(now, properties.window())) {
            return Duration.ZERO;
        }
        return Duration.between(now, w.start().plus(properties.window()));
    }

    private static String accountKey(String scope, String account, String ip) {
        return scope + "|" + account + "|" + ip;
    }

    private static String ipKey(String ip) {
        return "ip|" + ip;
    }

    private static Duration max(Duration a, Duration b) {
        return a.compareTo(b) >= 0 ? a : b;
    }

    private record Window(Instant start, int failures) {
        boolean expired(Instant now, Duration window) {
            return !now.isBefore(start.plus(window));
        }
    }
}
