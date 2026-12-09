package com.keyup.keyup_backend;

import com.jayway.jsonpath.JsonPath;
import com.keyup.keyup_backend.repository.UserRepository;
import com.keyup.keyup_backend.security.AttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Base dos testes de API: PostgreSQL real (Testcontainers) e helpers de cadastro/login. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
public abstract class ApiTestSupport {

    /** Formatos validos de dados cifrados (o servidor so confere o formato). */
    protected static final String SALT = "c2FsdC1kZS10ZXN0ZS0xMjM0NQ==";
    protected static final String VAULT_KEY = "v1.AAAAAAAAAAAAAAAA.dmF1bHQta2V5LWNpZnJhZGE=";
    protected static final String CIPHER_A = "v1.AQEBAQEBAQEBAQEB.aXRlbS1jaWZyYWRvLUE=";
    protected static final String CIPHER_B = "v1.AgICAgICAgICAgIC.aXRlbS1jaWZyYWRvLUI=";
    protected static final String PASSWORD = "chave-de-autenticacao-derivada-123";
    /** recoveryAuthKey e chave do cofre cifrada pela chave de recuperacao (formatos validos). */
    protected static final String RECOVERY_AUTH = "cmVjb3ZlcnktYXV0aC1rZXktZGUtdGVzdGUtMzItYnl0ZXM=";
    protected static final String VAULT_KEY_RECOVERY = "v1.BBBBBBBBBBBBBBBB.dmF1bHQta2V5LXJlY292ZXJ5";

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected UserRepository users;

    @Autowired
    protected AttemptLimiter limiter;

    @BeforeEach
    void cleanDatabase() {
        users.deleteAll(); // cofres e itens saem em cascata
        limiter.clear();   // contadores de tentativas ficam em memoria, entre um teste e outro
    }

    protected ResultActions register(String name, String email, String password) throws Exception {
        String json = """
                {"name":"%s","email":"%s","password":"%s","vault":{"encryptedVaultKey":"%s","kdfSalt":"%s"},
                 "recovery":{"recoveryAuthKey":"%s","encryptedVaultKey":"%s"}}"""
                .formatted(name, email, password, VAULT_KEY, SALT, RECOVERY_AUTH, VAULT_KEY_RECOVERY);
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    protected ResultActions login(String email, String password) throws Exception {
        String json = """
                {"email":"%s","password":"%s"}""".formatted(email, password);
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    /** Cria a conta e devolve o header Authorization pronto. */
    protected String bearerFor(String email) throws Exception {
        register("Usuario", email, PASSWORD).andExpect(status().isCreated());
        String body = login(email, PASSWORD).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.accessToken");
    }

    protected static String json(String field, String value) {
        return "{\"%s\":\"%s\"}".formatted(field, value);
    }
}
