package com.keyup.keyup_backend.exception;

/** Mensagem unica para e-mail inexistente e senha errada: nao revela quais e-mails existem. */
public class InvalidCredentialsException extends RuntimeException {

    public InvalidCredentialsException() {
        super("E-mail ou senha invalidos.");
    }
}
