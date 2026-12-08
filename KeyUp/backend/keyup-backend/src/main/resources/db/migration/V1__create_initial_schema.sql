-- Schema inicial do KeyUp.
-- Conteudo sensivel (senhas, notas, nomes de arquivo) e guardado apenas cifrado pelo cliente.

CREATE TABLE users (
    id            UUID         PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(180) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP    NOT NULL,
    updated_at    TIMESTAMP,
    CONSTRAINT uk_users_email UNIQUE (email)
);

CREATE TABLE vaults (
    id                  UUID         PRIMARY KEY,
    name                VARCHAR(100) NOT NULL,
    encrypted_vault_key TEXT         NOT NULL,
    kdf_salt            VARCHAR(255) NOT NULL,
    created_at          TIMESTAMP    NOT NULL,
    user_id             UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_vaults_user_id ON vaults (user_id);

CREATE TABLE password_entries (
    id             UUID        PRIMARY KEY,
    encrypted_data TEXT        NOT NULL,
    category       VARCHAR(80),
    created_at     TIMESTAMP   NOT NULL,
    updated_at     TIMESTAMP,
    vault_id       UUID        NOT NULL REFERENCES vaults (id) ON DELETE CASCADE
);
CREATE INDEX idx_password_entries_vault_id ON password_entries (vault_id);

CREATE TABLE secure_notes (
    id             UUID      PRIMARY KEY,
    encrypted_data TEXT      NOT NULL,
    created_at     TIMESTAMP NOT NULL,
    updated_at     TIMESTAMP,
    vault_id       UUID      NOT NULL REFERENCES vaults (id) ON DELETE CASCADE
);
CREATE INDEX idx_secure_notes_vault_id ON secure_notes (vault_id);

CREATE TABLE secure_files (
    id                  UUID         PRIMARY KEY,
    encrypted_file_name TEXT         NOT NULL,
    storage_key         TEXT         NOT NULL,
    mime_type           VARCHAR(120),
    file_size           BIGINT,
    created_at          TIMESTAMP    NOT NULL,
    vault_id            UUID         NOT NULL REFERENCES vaults (id) ON DELETE CASCADE
);
CREATE INDEX idx_secure_files_vault_id ON secure_files (vault_id);
