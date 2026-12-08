package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.config.StorageProperties;
import com.keyup.keyup_backend.exception.InvalidFileException;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

/**
 * Guarda os blobs cifrados no disco. O nome de cada arquivo e um UUID gerado aqui, nunca um
 * valor vindo do cliente, entao nao ha como montar caminhos para fora da pasta (path traversal).
 */
@Service
public class FileStorageService {

    private final Path root;
    private final long maxBytes;

    public FileStorageService(StorageProperties properties) {
        this.root = properties.filesDir().toAbsolutePath().normalize();
        this.maxBytes = properties.maxFileBytes();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new UncheckedIOException("Nao foi possivel criar a pasta de arquivos", e);
        }
    }

    /** Grava o conteudo e devolve a chave de armazenamento. Rejeita o que passar do limite. */
    public String store(InputStream content) {
        String key = UUID.randomUUID().toString();
        Path temp = null;
        try {
            temp = Files.createTempFile(root, "upload-", ".tmp");
            long written;
            try (InputStream in = content) {
                written = copyWithLimit(in, temp);
            }
            if (written < 28) {
                // 12 bytes de IV + 16 de tag de autenticacao: menos que isso nao e um arquivo cifrado valido.
                throw new InvalidFileException("Arquivo cifrado inválido.");
            }
            Files.move(temp, resolve(key), StandardCopyOption.ATOMIC_MOVE);
            return key;
        } catch (IOException e) {
            throw new UncheckedIOException("Falha ao gravar arquivo", e);
        } finally {
            deleteQuietly(temp);
        }
    }

    public InputStream open(String key) {
        try {
            return Files.newInputStream(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Falha ao ler arquivo", e);
        }
    }

    public long size(String key) {
        try {
            return Files.size(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Falha ao ler arquivo", e);
        }
    }

    public void delete(String key) {
        deleteQuietly(resolve(key));
    }

    private Path resolve(String key) {
        // UUID.fromString garante que a chave nao tem "/", ".." etc.
        Path path = root.resolve(UUID.fromString(key).toString()).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Chave de armazenamento invalida");
        }
        return path;
    }

    private long copyWithLimit(InputStream in, Path target) throws IOException {
        long total = 0;
        byte[] buffer = new byte[64 * 1024];
        try (var out = Files.newOutputStream(target)) {
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > maxBytes + 28) {
                    throw new InvalidFileException("Arquivo maior que o limite de 25 MB.");
                }
                out.write(buffer, 0, read);
            }
        }
        return total;
    }

    private static void deleteQuietly(Path path) {
        if (path == null) return;
        try {
            Files.deleteIfExists(path);
        } catch (IOException ignored) {
            // Sem log do caminho: nao expor estrutura interna.
        }
    }
}
