#!/usr/bin/env bash
#
# Backup do KeyUp: banco de dados (pg_dump) + arquivos cifrados do cofre.
#
# Uso:   scripts/backup.sh
# Agendar (todo dia as 3h):   0 3 * * * /caminho/backend/keyup-backend/scripts/backup.sh >> /var/log/keyup-backup.log 2>&1
#
# Le as mesmas variaveis do backend (.env, ou o arquivo em KEYUP_ENV_FILE): DB_URL, DB_USERNAME,
# DB_PASSWORD, KEYUP_FILES_DIR. Variaveis ja definidas no ambiente tem prioridade.
# Opcionais:
#   BACKUP_DIR            onde salvar (padrao: ./backups, ignorado pelo git)
#   BACKUP_KEEP_DAYS      apaga backups do KeyUp mais velhos que isso (padrao: 14)
#   BACKUP_GPG_RECIPIENT  se definido, cifra o backup com a chave publica GPG desse destinatario
#
# O conteudo do cofre ja esta cifrado pelo navegador, mas o backup tem e-mails, nomes e hashes:
# guarde uma copia fora do servidor e, de preferencia, use BACKUP_GPG_RECIPIENT.

set -euo pipefail
umask 077

cd "$(dirname "$0")/.."
# Le o .env sem executa-lo. Variaveis ja definidas no ambiente tem prioridade sobre o arquivo.
ENV_FILE="${KEYUP_ENV_FILE:-.env}"
if [[ -f "$ENV_FILE" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" =~ ^[[:space:]]*(#|$) || "$line" != *=* ]] && continue
    key="${line%%=*}"
    key="${key//[[:space:]]/}"
    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    value="${line#*=}"
    value="${value%\"}"; value="${value#\"}"; value="${value%\'}"; value="${value#\'}"
    [[ -z "${!key+x}" ]] && export "$key=$value"
  done < "$ENV_FILE"
fi

DB_URL="${DB_URL:-jdbc:postgresql://localhost:5432/keyup}"
DB_USERNAME="${DB_USERNAME:-postgres}"
FILES_DIR="${KEYUP_FILES_DIR:-./data/files}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

# jdbc:postgresql://host:porta/banco?opcoes  ->  host, porta, banco
url="${DB_URL#jdbc:postgresql://}"
url="${url%%\?*}"
hostport="${url%%/*}"
DB_NAME="${url#*/}"
DB_HOST="${hostport%%:*}"
DB_PORT="5432"
[[ "$hostport" == *:* ]] && DB_PORT="${hostport##*:}"

if [[ ! "$KEEP_DAYS" =~ ^[0-9]+$ ]] || (( KEEP_DAYS < 1 )); then
  echo "BACKUP_KEEP_DAYS precisa ser um numero inteiro maior que zero." >&2
  exit 1
fi

stamp="$(date +%Y%m%d-%H%M%S)"
name="keyup-$stamp"
mkdir -p "$BACKUP_DIR"
work="$(mktemp -d "$BACKUP_DIR/.${name}.XXXX")"
trap 'rm -rf "$work"' EXIT

echo "[$(date -Is)] Backup do banco $DB_NAME em $DB_HOST:$DB_PORT"
PGPASSWORD="${DB_PASSWORD:-}" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USERNAME" -d "$DB_NAME" \
  --format=custom --no-owner --no-privileges --file="$work/db.dump"

echo "[$(date -Is)] Backup dos arquivos de $FILES_DIR"
mkdir -p "$work/files"
if [[ -d "$FILES_DIR" ]]; then
  cp -a "$FILES_DIR/." "$work/files/"
fi
tar -C "$work" -czf "$work/files.tar.gz" files
rm -rf "$work/files"

(cd "$work" && sha256sum db.dump files.tar.gz > SHA256SUMS)

if [[ -n "${BACKUP_GPG_RECIPIENT:-}" ]]; then
  tar -C "$work" -cf - db.dump files.tar.gz SHA256SUMS \
    | gpg --batch --yes --encrypt --recipient "$BACKUP_GPG_RECIPIENT" --output "$BACKUP_DIR/$name.tar.gpg"
  final="$BACKUP_DIR/$name.tar.gpg"
else
  mv "$work" "$BACKUP_DIR/$name"
  trap - EXIT
  final="$BACKUP_DIR/$name"
fi

# Retencao: so apaga o que este script criou (keyup-AAAAMMDD-HHMMSS).
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -name 'keyup-[0-9]*-[0-9]*' -mtime +"$KEEP_DAYS" -exec rm -rf {} +

echo "[$(date -Is)] Backup concluido: $final ($(du -sh "$final" | cut -f1))"
