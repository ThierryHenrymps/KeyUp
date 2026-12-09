package com.keyup.keyup_backend.security;

import com.keyup.keyup_backend.repository.UserRepository;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Objects;
import java.util.UUID;

/**
 * Recusa tokens de contas que nao existem mais e tokens emitidos antes da ultima troca de
 * credenciais (ex.: senha mestra redefinida com a chave de recuperacao). Custa uma consulta
 * por chave primaria a cada requisicao autenticada.
 */
public class CredentialsVersionValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error REVOKED =
            new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "Token revogado.", null);

    private final UserRepository users;

    public CredentialsVersionValidator(UserRepository users) {
        this.users = users;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        UUID userId;
        try {
            userId = UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException | NullPointerException e) {
            return OAuth2TokenValidatorResult.failure(REVOKED);
        }
        Object claim = jwt.getClaims().get(TokenService.CREDENTIALS_CLAIM);
        if (!(claim instanceof Number tokenVersion)) {
            return OAuth2TokenValidatorResult.failure(REVOKED);
        }
        boolean current = users.findCredentialsViewById(userId)
                .map(v -> Objects.equals(TokenService.credentialsVersion(v.getCredentialsChangedAt()), tokenVersion.longValue()))
                .orElse(false);
        return current ? OAuth2TokenValidatorResult.success() : OAuth2TokenValidatorResult.failure(REVOKED);
    }
}
