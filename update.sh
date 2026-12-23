#!/usr/bin/env bash
# Deploy an immutable revision of this public repository.
# Run as a user with write access to /opt/odpady_kamenice and Docker access.
set -Eeuo pipefail

ROOT=/opt/odpady_kamenice
REPO=https://github.com/macikm/odpady-kamenice.git
PROJECT=odpady-kamenice
BRANCH=main
for bin in git docker flock; do
  command -v "$bin" >/dev/null || { echo "Missing command: $bin" >&2; exit 1; }
done
docker compose version >/dev/null
mkdir -p "$ROOT/releases"
exec 9>"$ROOT/.deploy.lock"
flock -n 9 || { echo "Another deployment is running." >&2; exit 1; }

if [[ ! -e "$ROOT/.env" ]]; then
  (umask 077; printf 'PORT=8098\nBIND_ADDRESS=127.0.0.1\n' > "$ROOT/.env")
fi

STAGE="$(mktemp -d "$ROOT/releases/.stage.XXXXXX")"
cleanup() { [[ -d "$STAGE" ]] && rm -rf -- "$STAGE"; return 0; }
trap cleanup EXIT
git clone --quiet --depth 1 --branch "$BRANCH" "$REPO" "$STAGE"
REV="$(git -C "$STAGE" rev-parse HEAD)"
RELEASE="$ROOT/releases/$REV"
if [[ ! -d "$RELEASE" ]]; then
  mv "$STAGE" "$RELEASE"
fi
OLD=""
if [[ -L "$ROOT/current" ]]; then
  OLD="$(readlink -f "$ROOT/current")"
  [[ "$OLD" == "$ROOT/releases/"* && -d "$OLD" ]] || { echo "Invalid current release" >&2; exit 1; }
elif [[ -e "$ROOT/current" ]]; then
  echo "Refusing to overwrite an existing non-symlink current path." >&2; exit 1
fi
compose() {
  local dir="$1"; shift
  APP_IMAGE_TAG="$(basename "$dir")" docker compose --project-name "$PROJECT" --env-file "$ROOT/.env" --project-directory "$dir" -f "$dir/docker-compose.yml" "$@"
}
echo "Validating and building revision $REV"
compose "$RELEASE" config --quiet
compose "$RELEASE" build --pull
echo "Starting revision $REV"
if ! compose "$RELEASE" up -d --wait --wait-timeout 90; then
  echo "New release failed health check." >&2
  if [[ -n "$OLD" && "$OLD" != "$RELEASE" ]]; then
    echo "Restoring previous release." >&2
    compose "$OLD" up -d --wait --wait-timeout 90 || echo "Rollback failed; inspect Docker logs." >&2
  elif [[ -z "$OLD" ]]; then
    compose "$RELEASE" down || true
  fi
  exit 1
fi
# Commit the current pointer only once Docker confirms the service is healthy.
link="$ROOT/.current-$$"
ln -s "$RELEASE" "$link"
mv -Tf "$link" "$ROOT/current"
echo "Deployed: $REV"
echo "Settings: $ROOT/.env"
echo "Web: http://127.0.0.1:8098 (unless changed in .env)"
