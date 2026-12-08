package com.keyup.keyup_backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.keyup.keyup_backend.ApiTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class VaultItemsTests extends ApiTestSupport {

    private static final Path FILES_DIR = Path.of("target/test-files");

    @Test
    void vaultIsCreatedWithAccountAndCountsAreReal() throws Exception {
        String auth = bearerFor("ana@example.com");

        mvc.perform(get("/api/vault").header("Authorization", auth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encryptedVaultKey").value(VAULT_KEY))
                .andExpect(jsonPath("$.kdfSalt").value(SALT))
                .andExpect(jsonPath("$.counts.passwords").value(0));

        createItem(auth, "/api/passwords", CIPHER_A);
        createItem(auth, "/api/notes", CIPHER_B);

        mvc.perform(get("/api/vault").header("Authorization", auth))
                .andExpect(jsonPath("$.counts.passwords").value(1))
                .andExpect(jsonPath("$.counts.notes").value(1))
                .andExpect(jsonPath("$.counts.files").value(0));
    }

    @Test
    void passwordsAndNotesCrud() throws Exception {
        String auth = bearerFor("ana@example.com");
        for (String base : new String[]{"/api/passwords", "/api/notes"}) {
            String id = createItem(auth, base, CIPHER_A);

            mvc.perform(put(base + "/" + id).header("Authorization", auth)
                            .contentType(MediaType.APPLICATION_JSON).content(json("encryptedData", CIPHER_B)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.encryptedData").value(CIPHER_B))
                    .andExpect(jsonPath("$.updatedAt").isNotEmpty());

            mvc.perform(get(base).header("Authorization", auth))
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].encryptedData").value(CIPHER_B));

            mvc.perform(delete(base + "/" + id).header("Authorization", auth)).andExpect(status().isNoContent());
            mvc.perform(get(base).header("Authorization", auth)).andExpect(jsonPath("$", hasSize(0)));
        }
    }

    @Test
    void rejectsPlaintextAndMalformedIds() throws Exception {
        String auth = bearerFor("ana@example.com");
        mvc.perform(post("/api/passwords").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON).content(json("encryptedData", "minhasenha123")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.encryptedData").exists());
        mvc.perform(delete("/api/notes/nao-e-uuid").header("Authorization", auth)).andExpect(status().isNotFound());
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mvc.perform(get("/api/vault")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/passwords")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/notes")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/files")).andExpect(status().isUnauthorized());
    }

    @Test
    void userCannotSeeOrTouchAnotherUsersData() throws Exception {
        String ana = bearerFor("ana@example.com");
        String bia = bearerFor("bia@example.com");

        String password = createItem(ana, "/api/passwords", CIPHER_A);
        String note = createItem(ana, "/api/notes", CIPHER_A);
        String file = uploadFile(ana, randomBytes(64));

        // Listagens da Bia vem vazias
        for (String base : new String[]{"/api/passwords", "/api/notes", "/api/files"}) {
            mvc.perform(get(base).header("Authorization", bia)).andExpect(jsonPath("$", hasSize(0)));
        }

        // Acesso direto aos ids da Ana: 404, como se nao existissem
        mvc.perform(put("/api/passwords/" + password).header("Authorization", bia)
                .contentType(MediaType.APPLICATION_JSON).content(json("encryptedData", CIPHER_B))).andExpect(status().isNotFound());
        mvc.perform(delete("/api/passwords/" + password).header("Authorization", bia)).andExpect(status().isNotFound());
        mvc.perform(put("/api/notes/" + note).header("Authorization", bia)
                .contentType(MediaType.APPLICATION_JSON).content(json("encryptedData", CIPHER_B))).andExpect(status().isNotFound());
        mvc.perform(delete("/api/notes/" + note).header("Authorization", bia)).andExpect(status().isNotFound());
        mvc.perform(get("/api/files/" + file + "/content").header("Authorization", bia)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/files/" + file).header("Authorization", bia)).andExpect(status().isNotFound());

        // E os dados da Ana continuam intactos
        mvc.perform(get("/api/passwords").header("Authorization", ana))
                .andExpect(jsonPath("$[0].encryptedData").value(CIPHER_A));
        mvc.perform(get("/api/files").header("Authorization", ana)).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void fileUploadDownloadAndDeleteLeaveNoOrphans() throws Exception {
        String auth = bearerFor("ana@example.com");
        byte[] blob = randomBytes(5000);
        long before = countStoredFiles();

        String id = uploadFile(auth, blob);
        assertThat(countStoredFiles()).isEqualTo(before + 1);

        mvc.perform(get("/api/files").header("Authorization", auth))
                .andExpect(jsonPath("$[0].encryptedMetadata").value(CIPHER_A))
                .andExpect(jsonPath("$[0].encryptedSize").value(5000))
                .andExpect(jsonPath("$[0].storageKey").doesNotExist());

        mvc.perform(get("/api/files/" + id + "/content").header("Authorization", auth))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().bytes(blob));

        mvc.perform(delete("/api/files/" + id).header("Authorization", auth)).andExpect(status().isNoContent());
        assertThat(countStoredFiles()).isEqualTo(before);
    }

    @Test
    void fileUploadValidatesInput() throws Exception {
        String auth = bearerFor("ana@example.com");
        mvc.perform(multipart("/api/files").file(blobPart(randomBytes(10))).file(metadataPart(CIPHER_A))
                .header("Authorization", auth)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/files").file(blobPart(randomBytes(100))).file(metadataPart("documento.pdf"))
                .header("Authorization", auth)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/files").file(metadataPart(CIPHER_A))
                .header("Authorization", auth)).andExpect(status().isBadRequest());
    }

    private String createItem(String auth, String base, String cipher) throws Exception {
        String body = mvc.perform(post(base).header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON).content(json("encryptedData", cipher)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private String uploadFile(String auth, byte[] blob) throws Exception {
        String body = mvc.perform(multipart("/api/files").file(blobPart(blob)).file(metadataPart(CIPHER_A))
                        .header("Authorization", auth))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private static MockMultipartFile blobPart(byte[] bytes) {
        return new MockMultipartFile("file", "blob", MediaType.APPLICATION_OCTET_STREAM_VALUE, bytes);
    }

    private static MockMultipartFile metadataPart(String value) {
        return new MockMultipartFile("encryptedMetadata", "", MediaType.TEXT_PLAIN_VALUE, value.getBytes());
    }

    private static byte[] randomBytes(int n) {
        byte[] b = new byte[n];
        new Random(42).nextBytes(b);
        return b;
    }

    private static long countStoredFiles() throws Exception {
        if (!Files.exists(FILES_DIR)) return 0;
        try (var s = Files.list(FILES_DIR)) {
            return s.filter(p -> !p.getFileName().toString().endsWith(".tmp")).count();
        }
    }
}
