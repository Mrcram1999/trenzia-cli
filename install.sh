#!/usr/bin/env bash
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
app="$HOME/.local/share/equipo-cli"
bin="$HOME/.local/bin"
export PATH="$bin:$HOME/.bun/bin:$PATH"
rev=b0ed6961e445e7bfc570456737954344ec52e20e
digest=6a7a6f299047b0b5860e7275e7130099817907afc307b37781ce4dfbb623c631
fail() { echo "Equipo · $*" >&2; exit 1; }
[[ $EUID != 0 ]] || fail "Abre una terminal como usuario normal, sin sudo."
case "$(uname -s)" in
  Darwin)
    if [[ -x /Library/Developer/CommandLineTools/usr/bin/git && -z "${DEVELOPER_DIR:-}" ]]; then
      export DEVELOPER_DIR=/Library/Developer/CommandLineTools
    fi
    hint="Ejecuta xcode-select --install y vuelve a intentarlo." ;;
  Linux) hint="En Ubuntu usa sudo apt update && sudo apt install -y git curl unzip ca-certificates" ;;
  *) fail "Usa macOS o Ubuntu dentro de WSL 2 en Windows." ;;
esac
for cmd in git curl unzip tar; do command -v "$cmd" >/dev/null || fail "Falta $cmd. $hint"; done
git --version >/dev/null || fail "$hint"
if [[ -L "$bin/equipo" || -e "$bin/equipo" ]]; then
  [[ ! -L "$bin/equipo" && -f "$bin/equipo" ]] && grep -qx '# Equipo CLI v1' "$bin/equipo" ||
    fail "Ya existe $bin/equipo y se ha conservado. Revisa ese comando antes de instalar."
fi
if [[ -e "$app/engine" && ! -f "$app/engine/.equipo-cli" ]]; then
  fail "Ya existe otra instalación en $app/engine."
fi
mkdir -p "$bin" "$app"
stage=$(mktemp -d "$app/setup.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
download() { curl --fail --silent --show-error --location --proto '=https' --retry 2 "$1" -o "$2"; }
echo "Preparando multiagents 0.8.0 y la configuración de los tres agentes…"
download "https://codeload.github.com/zetbrush/multiagents/tar.gz/$rev" "$stage/base.tar.gz"
if command -v sha256sum >/dev/null; then
  actual=$(sha256sum < "$stage/base.tar.gz")
else
  actual=$(shasum -a 256 < "$stage/base.tar.gz")
fi
[[ "${actual%% *}" == "$digest" ]] || fail "El archivo descargado no coincide con la versión verificada."
engine="$stage/engine"
mkdir "$engine"
tar -xzf "$stage/base.tar.gz" -C "$engine" --strip-components=1
(cd "$engine" && git apply --whitespace=nowarn "$src/patches/equipo.patch")
cp "$src"/equipo{,-chat,-modos,-vista}.ts "$engine/"
cp "$src"/tests/equipo-*.test.ts "$engine/tests/"
install_if_missing() {
  local name=$1 url=$2
  if command -v "$name" >/dev/null; then echo "✓ $name disponible"; return; fi
  echo "Instalando $name desde $url"
  download "$url" "$stage/$name.sh"
  (cd "$stage" && CODEX_NON_INTERACTIVE=1 bash "$stage/$name.sh")
  hash -r
  command -v "$name" >/dev/null || fail "No se encontró $name tras instalar. Reabre la terminal y repite el paso."
}
install_if_missing bun https://bun.sh/install
(cd "$engine" && bun install --ignore-scripts --frozen-lockfile && bun test ./tests/equipo-*.test.ts)
install_if_missing codex https://chatgpt.com/codex/install.sh
install_if_missing claude https://claude.ai/install.sh
install_if_missing agy https://antigravity.google/cli/install.sh
touch "$engine/.equipo-cli"
if [[ -d "$app/engine" ]]; then mv "$app/engine" "$stage/previous"; fi
if ! mv "$engine" "$app/engine"; then
  if [[ -d "$stage/previous" ]]; then mv "$stage/previous" "$app/engine"; fi
  fail "No se pudo activar la instalación."
fi
install -m 755 "$src/bin/equipo" "$bin/equipo"
case "${SHELL:-}" in
  */zsh) rc="$HOME/.zshrc" ;;
  */bash) rc="$HOME/.bashrc" ;;
  *) rc="" ;;
esac
line='export PATH="$HOME/.local/bin:$HOME/.bun/bin:$PATH"'
if [[ -n "$rc" ]] && ! grep -Fqx "$line" "$rc" 2>/dev/null; then
  printf '\n# Equipo CLI\n%s\n' "$line" >> "$rc"
fi
printf '\nListo. En una terminal nueva ejecuta equipo --conectar\nEn esta misma terminal puedes usar ~/.local/bin/equipo --conectar\n'
