package com.keyup.keyup_backend.exception;

/**
 * Senha mestra atual errada numa operacao de quem ja esta logado. Vira 403, e nao 401,
 * para o frontend nao confundir com sessao expirada.
 */
public class IncorrectCurrentPasswordException extends RuntimeException {

    public IncorrectCurrentPasswordException() {
        super("Senha mestra incorreta.");
    }
}
