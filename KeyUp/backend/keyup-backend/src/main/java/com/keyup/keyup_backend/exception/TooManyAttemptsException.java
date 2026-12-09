package com.keyup.keyup_backend.exception;

import java.time.Duration;

/** Limite de tentativas atingido. retryAfter diz quando a proxima tentativa sera aceita. */
public class TooManyAttemptsException extends RuntimeException {

    private final Duration retryAfter;

    public TooManyAttemptsException(Duration retryAfter) {
        super("Muitas tentativas.");
        this.retryAfter = retryAfter;
    }

    public Duration getRetryAfter() {
        return retryAfter;
    }
}
