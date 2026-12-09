package com.keyup.keyup_backend.exception;

/** Mensagem unica para e-mail inexistente, conta sem chave e chave errada. */
public class InvalidRecoveryKeyException extends RuntimeException {

    public InvalidRecoveryKeyException() {
        super("E-mail ou chave de recuperação inválidos.");
    }
}
