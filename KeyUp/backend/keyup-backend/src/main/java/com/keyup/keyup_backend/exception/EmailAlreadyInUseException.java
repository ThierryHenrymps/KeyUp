package com.keyup.keyup_backend.exception;

public class EmailAlreadyInUseException extends RuntimeException {

    public EmailAlreadyInUseException() {
        super("E-mail ja cadastrado.");
    }
}
