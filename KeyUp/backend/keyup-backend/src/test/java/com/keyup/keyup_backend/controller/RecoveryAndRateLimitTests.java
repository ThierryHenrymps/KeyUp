package com.keyup.keyup_backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.keyup.keyup_backend.ApiTestSupport;
import com.keyup.keyup_backend.entity.User;
import com.keyup.keyup_backend.repository.VaultRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RecoveryAndRateLimitTests extends ApiTestSupport {

    private static final String NEW_PASSWORD = "nova-chave-de-autenticacao-456";
    private static final String NEW_SALT = "bm92by1zYWx0LWRlLXRlc3Rl";
    private static final String NEW_VAULT_KEY = "v1.CCCCCCCCCCCCCCCC.bm92YS1jaGF2ZS1kby1jb2ZyZQ==";
    private static final String OTHER_RECOVERY_AUTH = "b3V0cmEtY2hhdmUtZGUtcmVjdXBlcmFjYW8tMzItYnl0ZXM=";
    private static final String OTHER_VAULT_KEY_RECOVERY = "v1.DDDDDDDDDDDDDDDD.b3V0cmEtcmVjdXBlcmFjYW8=";

    @Autowired
    private VaultRepository vaults;

    @Test
    void registerRequiresRecoveryMaterial() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"name":"Ana","email":"ana@example.com","password":"%s","vault":{"encryptedVaultKey":"%s","kdfSalt":"%s"}}"""
                        .formatted(PASSWORD, VAULT_KEY, SALT)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.recovery").exists());
    }

    @Test
    void recoveryRejectsWrongKeyAndUnknownEmailWithTheSameAnswer() throws Exception {
        bearerFor("ana@example.com");
        String expected = "E-mail ou chave de recuperação inválidos.";

        startRecovery("ana@example.com", OTHER_RECOVERY_AUTH)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(expected));
        startRecovery("ninguem@example.com", RECOVERY_AUTH)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(expected));
    }

    @Test
    void recoveryResetsMasterPasswordAndRevokesOldSessions() throws Exception {
        String oldToken = bearerFor("ana@example.com");
        mvc.perform(get("/api/vault").header("Authorization", oldToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasRecoveryKey").value(true));

        startRecovery(" ANA@example.com ", RECOVERY_AUTH)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encryptedVaultKeyRecovery").value(VAULT_KEY_RECOVERY));

        completeRecovery("ana@example.com", RECOVERY_AUTH).andExpect(status().isNoContent());

        // Sessoes abertas antes da troca deixam de valer; a senha antiga nao entra mais.
        mvc.perform(get("/api/vault").header("Authorization", oldToken)).andExpect(status().isUnauthorized());
        login("ana@example.com", PASSWORD).andExpect(status().isUnauthorized());

        String body = login("ana@example.com", NEW_PASSWORD).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String newToken = "Bearer " + JsonPath.read(body, "$.accessToken");
        mvc.perform(get("/api/vault").header("Authorization", newToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encryptedVaultKey").value(NEW_VAULT_KEY))
                .andExpect(jsonPath("$.kdfSalt").value(NEW_SALT));
        mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON).content(json("email", "ana@example.com")))
                .andExpect(jsonPath("$.kdfSalt").value(NEW_SALT));

        // A chave do cofre nao mudou, entao a mesma chave de recuperacao continua valendo.
        startRecovery("ana@example.com", RECOVERY_AUTH).andExpect(status().isOk());
    }

    @Test
    void completeRecoveryAlsoChecksTheRecoveryKey() throws Exception {
        bearerFor("ana@example.com");
        completeRecovery("ana@example.com", OTHER_RECOVERY_AUTH).andExpect(status().isUnauthorized());
        login("ana@example.com", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void loginIsBlockedAfterFiveFailuresEvenWithTheRightPassword() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());
        for (int i = 0; i < 5; i++) {
            loginFrom("10.0.0.1", "ana@example.com", "senha-errada-" + i).andExpect(status().isUnauthorized());
        }
        loginFrom("10.0.0.1", "ana@example.com", PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.detail").value(not("")));

        // O bloqueio e da conta naquele IP: quem errou de outro lugar nao tranca o dono da conta.
        loginFrom("10.0.0.2", "ana@example.com", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void successfulLoginResetsTheAccountCounter() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());
        for (int round = 0; round < 2; round++) {
            for (int i = 0; i < 4; i++) {
                loginFrom("10.0.0.3", "ana@example.com", "senha-errada-" + i).andExpect(status().isUnauthorized());
            }
            loginFrom("10.0.0.3", "ana@example.com", PASSWORD).andExpect(status().isOk());
        }
    }

    @Test
    void oneIpCannotTryManyAccounts() throws Exception {
        for (int i = 0; i < 30; i++) {
            loginFrom("10.0.0.4", "conta" + i + "@example.com", PASSWORD).andExpect(status().isUnauthorized());
        }
        loginFrom("10.0.0.4", "outra@example.com", PASSWORD).andExpect(status().isTooManyRequests());
        loginFrom("10.0.0.5", "outra@example.com", PASSWORD).andExpect(status().isUnauthorized());
    }

    @Test
    void recoveryAttemptsAreLimitedToo() throws Exception {
        bearerFor("ana@example.com");
        for (int i = 0; i < 5; i++) {
            startRecovery("ana@example.com", OTHER_RECOVERY_AUTH).andExpect(status().isUnauthorized());
        }
        startRecovery("ana@example.com", RECOVERY_AUTH).andExpect(status().isTooManyRequests());
    }

    @Test
    void changingTheRecoveryKeyRequiresTheCurrentPassword() throws Exception {
        String auth = bearerFor("ana@example.com");

        // Senha errada: 403 (nao 401), e a sessao continua valendo.
        updateRecoveryKey(auth, "senha-errada-123456")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Senha mestra incorreta."));
        mvc.perform(get("/api/vault").header("Authorization", auth)).andExpect(status().isOk());

        updateRecoveryKey(auth, PASSWORD).andExpect(status().isNoContent());

        startRecovery("ana@example.com", RECOVERY_AUTH).andExpect(status().isUnauthorized());
        startRecovery("ana@example.com", OTHER_RECOVERY_AUTH)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encryptedVaultKeyRecovery").value(OTHER_VAULT_KEY_RECOVERY));
    }

    @Test
    void accountsCreatedBeforeRecoveryKeysCanAddOne() throws Exception {
        String auth = bearerFor("ana@example.com");
        // Simula uma conta antiga, sem chave de recuperacao.
        User user = users.findByEmail("ana@example.com").orElseThrow();
        user.setRecoveryAuthHash(null);
        users.save(user);
        vaults.findFirstByUser_Id(user.getId()).ifPresent(v -> {
            v.setEncryptedVaultKeyRecovery(null);
            vaults.save(v);
        });

        mvc.perform(get("/api/vault").header("Authorization", auth)).andExpect(jsonPath("$.hasRecoveryKey").value(false));
        startRecovery("ana@example.com", RECOVERY_AUTH).andExpect(status().isUnauthorized());

        updateRecoveryKey(auth, PASSWORD).andExpect(status().isNoContent());
        mvc.perform(get("/api/vault").header("Authorization", auth)).andExpect(jsonPath("$.hasRecoveryKey").value(true));
        startRecovery("ana@example.com", OTHER_RECOVERY_AUTH).andExpect(status().isOk());
    }

    @Test
    void tokenOfDeletedAccountIsRejected() throws Exception {
        String auth = bearerFor("ana@example.com");
        users.deleteAll();
        mvc.perform(get("/api/vault").header("Authorization", auth)).andExpect(status().isUnauthorized());
    }

    /* ---------- helpers ---------- */

    private ResultActions startRecovery(String email, String recoveryAuthKey) throws Exception {
        return mvc.perform(post("/api/auth/recovery/start").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s","recoveryAuthKey":"%s"}""".formatted(email, recoveryAuthKey)));
    }

    private ResultActions completeRecovery(String email, String recoveryAuthKey) throws Exception {
        return mvc.perform(post("/api/auth/recovery/complete").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s","recoveryAuthKey":"%s","password":"%s","vault":{"encryptedVaultKey":"%s","kdfSalt":"%s"}}"""
                .formatted(email, recoveryAuthKey, NEW_PASSWORD, NEW_VAULT_KEY, NEW_SALT)));
    }

    private ResultActions updateRecoveryKey(String auth, String currentPassword) throws Exception {
        return mvc.perform(put("/api/vault/recovery-key").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"currentPassword":"%s","recovery":{"recoveryAuthKey":"%s","encryptedVaultKey":"%s"}}"""
                        .formatted(currentPassword, OTHER_RECOVERY_AUTH, OTHER_VAULT_KEY_RECOVERY)));
    }

    private ResultActions loginFrom(String ip, String email, String password) throws Exception {
        MockHttpServletRequestBuilder request = post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"%s"}""".formatted(email, password))
                .with(r -> {
                    r.setRemoteAddr(ip);
                    return r;
                });
        return mvc.perform(request);
    }
}
