-- Itens do cofre passam a ser totalmente cifrados no cliente (Zero-Knowledge).
-- Categoria, nome, pasta e tipo de arquivo vao para dentro dos blobs cifrados.

ALTER TABLE password_entries DROP COLUMN category;

ALTER TABLE secure_files RENAME COLUMN encrypted_file_name TO encrypted_metadata;
ALTER TABLE secure_files DROP COLUMN mime_type;
ALTER TABLE secure_files ADD COLUMN updated_at TIMESTAMP;

-- Por enquanto cada usuario tem exatamente um cofre.
DROP INDEX idx_vaults_user_id;
ALTER TABLE vaults ADD CONSTRAINT uk_vaults_user_id UNIQUE (user_id);
