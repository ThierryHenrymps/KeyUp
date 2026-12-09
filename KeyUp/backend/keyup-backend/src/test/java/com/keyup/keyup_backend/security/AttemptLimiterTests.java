package com.keyup.keyup_backend.security;

import com.keyup.keyup_backend.exception.TooManyAttemptsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Teste de unidade do limitador, com relogio controlado (sem Spring e sem banco). */
class AttemptLimiterTests {

    private final MutableClock clock = new MutableClock(Instant.parse("2026-01-01T10:00:00Z"));
    private final AttemptLimiter limiter =
            new AttemptLimiter(new RateLimitProperties(3, 10, Duration.ofMinutes(15)), clock);

    @Test
    void blocksAfterMaxFailuresAndReleasesWhenTheWindowEnds() {
        for (int i = 0; i < 3; i++) {
            limiter.checkAllowed("login", "ana", "1.1.1.1");
            limiter.recordFailure("login", "ana", "1.1.1.1");
        }
        clock.advance(Duration.ofMinutes(5));
        assertThatThrownBy(() -> limiter.checkAllowed("login", "ana", "1.1.1.1"))
                .isInstanceOfSatisfying(TooManyAttemptsException.class,
                        e -> assertThat(e.getRetryAfter()).isEqualTo(Duration.ofMinutes(10)));

        clock.advance(Duration.ofMinutes(10));
        assertThatCode(() -> limiter.checkAllowed("login", "ana", "1.1.1.1")).doesNotThrowAnyException();
    }

    @Test
    void scopesAndAccountsAreCountedSeparately() {
        for (int i = 0; i < 3; i++) {
            limiter.recordFailure("login", "ana", "1.1.1.1");
        }
        assertThatCode(() -> limiter.checkAllowed("recovery", "ana", "1.1.1.1")).doesNotThrowAnyException();
        assertThatCode(() -> limiter.checkAllowed("login", "bia", "1.1.1.1")).doesNotThrowAnyException();
        assertThatCode(() -> limiter.checkAllowed("login", "ana", "2.2.2.2")).doesNotThrowAnyException();
    }

    @Test
    void successClearsTheAccountButNotTheIp() {
        for (int i = 0; i < 9; i++) {
            limiter.recordFailure("login", "conta" + (i % 3), "1.1.1.1");
        }
        limiter.recordSuccess("login", "conta0", "1.1.1.1");
        limiter.recordFailure("login", "conta0", "1.1.1.1");
        assertThatThrownBy(() -> limiter.checkAllowed("login", "nova", "1.1.1.1"))
                .isInstanceOf(TooManyAttemptsException.class);
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
