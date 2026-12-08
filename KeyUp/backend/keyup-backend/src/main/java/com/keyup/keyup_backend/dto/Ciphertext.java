package com.keyup.keyup_backend.dto;

/**
 * Formato dos dados cifrados no navegador: "v1.<iv base64>.<ciphertext base64>" (AES-256-GCM).
 * O servidor so confere o formato; ele nao tem a chave e nao consegue decifrar.
 * Isso tambem impede que texto puro seja salvo por engano.
 */
public final class Ciphertext {

    public static final String PATTERN = "^v1\\.[A-Za-z0-9+/]{16}\\.[A-Za-z0-9+/]+={0,2}$";
    public static final String MESSAGE = "deve estar cifrado no formato v1.<iv>.<dados>";

    private Ciphertext() {
    }
}
