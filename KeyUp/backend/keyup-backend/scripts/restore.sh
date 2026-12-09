#!/usr/bin/env bash
#
# Restaura um backup feito por scripts/backup.sh.
#
# Uso:   scripts/restore.sh <pasta-do-backup> --yes
#
# ATENCAO: substitui o conteudo do banco configurado no .env (DB_URL) pelo do backup.
# Pare o backend antes. Os arquivos atuais do cofre nao sao apagados: sao movidos para
# "<KEYUP_FILES_DIR>.antes-da-restauracao-<data>".
# Para restaurar em outro banco, defina DB_URL so para este comando.
# Backups cifrados (.tar.gpg): decifre antes com  gpg -d keyup-X.tar.gpg | tar -x -C pasta-nova

set -euo pipefail
umask 077

backup="${1:-}"
if [[ -z "$backup" || ! -d "$backup" ]]; then
  echo "Uso: scripts/restore.sh <pasta-do-backup> --yes" >&2
  exit 1
fi
backup="$(cd "$backup" && pwd)"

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

url="${DB_URL#jdbc:postgresql://}"
url="${url%%\?*}"
hostport="${url%%/*}"
DB_NAME="${url#*/}"
DB_HOST="${hostport%%:*}"
DB_PORT="5432"
[[ "$hostport" == *:* ]] && DB_PORT="${hostport##*:}"

echo "Conferindo a integridade do backup..."
(cd "$backup" && sha256sum --check --quiet SHA256SUMS)

if [[ "${2:-}" != "--yes" ]]; then
  echo "Isto vai SUBSTITUIR o banco $DB_NAME em $DB_HOST:$DB_PORT e os arquivos de $FILES_DIR"
  echo "pelo conteudo de $backup."
  echo "Para confirmar, rode de novo com --yes no final."
  exit 1
fi

echo "Restaurando o banco $DB_NAME..."
PGPASSWORD="${DB_PASSWORD:-}" pg_restore -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USERNAME" -d "$DB_NAME" \
  --clean --if-exists --no-owner --no-privileges --single-transaction "$backup/db.dump"

echo "Restaurando os arquivos em $FILES_DIR..."
if [[ -d "$FILES_DIR" ]]; then
  previous="${FILES_DIR%/}.antes-da-restauracao-$(date +%Y%m%d-%H%M%S)"
  mv "$FILES_DIR" "$previous"
  echo "Arquivos anteriores guardados em $previous"
fi
mkdir -p "$FILES_DIR"
tar -C "$FILES_DIR" --strip-components=1 -xzf "$backup/files.tar.gz"

echo "Restauracao concluida."
