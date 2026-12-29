#!/usr/bin/env bash
set -euo pipefail

if (( $# < 1 || $# > 4 )); then
    printf 'Usage: bash %s MIKTEX_DIR [RUNTIME_DIR [MASTER_TEX [--replace]]]\n' "$0" >&2
    exit 1
fi

# The renderer is Windows-only; share the initialization checks with PowerShell.
if command -v cygpath >/dev/null 2>&1; then
    to_windows() { cygpath -aw -- "$1"; }
elif command -v wslpath >/dev/null 2>&1; then
    to_windows() {
        if [[ "$1" =~ ^[A-Za-z]:\\ ]]; then
            printf '%s\n' "$1"
        else
            wslpath -aw "$1"
        fi
    }
else
    printf 'Use Git Bash/MSYS2 or WSL with Windows interoperability enabled.\n' >&2
    exit 1
fi

if ! command -v pwsh.exe >/dev/null 2>&1; then
    printf 'PowerShell 7 (pwsh.exe) must be available on PATH.\n' >&2
    exit 1
fi

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
arguments=(
    -NoLogo -NoProfile -NonInteractive
    -File "$(to_windows "$script_dir/init-cv-sandbox.ps1")"
    -MiktexDir "$(to_windows "$1")"
)
if (( $# >= 2 )); then
    arguments+=(-RuntimeDir "$(to_windows "$2")")
fi
if (( $# >= 3 )); then
    arguments+=(-MasterTex "$(to_windows "$3")")
fi
if (( $# == 4 )); then
    if [[ "$4" != "--replace" ]]; then
        printf 'The fourth argument must be --replace.\n' >&2
        exit 1
    fi
    arguments+=(-Replace)
fi
MSYS_NO_PATHCONV=1 exec pwsh.exe "${arguments[@]}"
