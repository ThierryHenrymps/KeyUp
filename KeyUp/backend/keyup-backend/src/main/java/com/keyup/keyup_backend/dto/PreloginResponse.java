package com.keyup.keyup_backend.dto;

/** Parametros que o navegador precisa para derivar as chaves antes de fazer login. */
public record PreloginResponse(String kdf, String kdfSalt) {

    public static final String KDF_V1 = "argon2id-v1";
}
