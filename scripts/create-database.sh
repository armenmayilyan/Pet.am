#!/usr/bin/env bash
# Creates the Pet.am database and its dedicated user from the DB_* values in backend/.env.
# Needs administrator access to MariaDB/MySQL: run as a user who can use `sudo mysql`.
set -euo pipefail

ENV_FILE="$(cd "$(dirname "$0")/.." && pwd)/backend/.env"

read_env() {
  grep -E "^$1=" "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '"'
}

DB_NAME="$(read_env DB_DATABASE)"
DB_USER="$(read_env DB_USERNAME)"
DB_PASS="$(read_env DB_PASSWORD)"

for value in "$DB_NAME" "$DB_USER" "$DB_PASS"; do
  if [[ ! "$value" =~ ^[A-Za-z0-9_]+$ ]]; then
    echo "DB_DATABASE, DB_USERNAME and DB_PASSWORD in backend/.env must be non-empty and contain only letters, digits and underscores." >&2
    exit 1
  fi
done

sudo mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL

echo "Database '${DB_NAME}' and user '${DB_USER}' are ready."
