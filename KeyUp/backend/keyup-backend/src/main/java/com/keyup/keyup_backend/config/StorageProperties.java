package com.keyup.keyup_backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.file.Path;

@ConfigurationProperties(prefix = "keyup.storage")
public record StorageProperties(Path filesDir, long maxFileBytes) {

    public StorageProperties {
        if (filesDir == null) {
            filesDir = Path.of("data", "files");
        }
        if (maxFileBytes <= 0) {
            maxFileBytes = 25L * 1024 * 1024;
        }
    }
}
