package com.keyup.keyup_backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.keyup.keyup_backend.ApiTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthControllerTests extends ApiTestSupport {

    @Test
    void registerCreatesUserWithArgon2idHashAndNeverReturnsIt() throws Exception {
        register("Ana", "  Ana@Example.com ", PASSWORD)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.email").value("ana@example.com"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(content().string(not(containsString(PASSWORD))));

        String hash = users.findByEmail("ana@example.com").orElseThrow().getPasswordHash();
        assertThat(hash).startsWith("$argon2id$").doesNotContain(PASSWORD);
    }

    @Test
    void registerRejectsDuplicateEmailIgnoringCase() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());
        register("Ana 2", "ANA@example.com", PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("E-mail já cadastrado."));
    }

    @Test
    void registerValidatesInput() throws Exception {
        register("", "nao-e-email", "curta")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void loginReturnsTokenThatAuthenticatesMe() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());

        String body = login("ANA@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(1800))
                .andExpect(jsonPath("$.user.email").value("ana@example.com"))
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.accessToken");

        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Ana"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void loginGivesSameAnswerForWrongPasswordAndUnknownEmail() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());

        login("ana@example.com", "senha-errada-123456")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail ou senha inválidos."));
        login("ninguem@example.com", PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail ou senha inválidos."));
    }

    @Test
    void protectedEndpointsRequireValidToken() throws Exception {
        mvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer token-invalido"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void registerRequiresEncryptedVaultKey() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ana","email":"ana@example.com","password":"%s","vault":{"encryptedVaultKey":"texto puro","kdfSalt":"%s"}}"""
                                .formatted(PASSWORD, SALT)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['vault.encryptedVaultKey']").exists());
    }

    @Test
    void preloginReturnsRealSaltOrStableFakeSalt() throws Exception {
        register("Ana", "ana@example.com", PASSWORD).andExpect(status().isCreated());

        mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON).content(json("email", "ANA@example.com")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kdf").value("argon2id-v1"))
                .andExpect(jsonPath("$.kdfSalt").value(SALT));

        String first = mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON).content(json("email", "ninguem@example.com")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String second = mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON).content(json("email", "ninguem@example.com")))
                .andReturn().getResponse().getContentAsString();
        assertThat(first).isEqualTo(second).doesNotContain(SALT);
    }
}
