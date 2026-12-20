#!/bin/bash
# Run from sri_portfolio/sri_portfolio. Keep the packed master out of public/.
set -euo pipefail
src=asset-src/authored
work=$(mktemp -d "${TMPDIR:-/tmp}/tideglass.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
stage=${BAY_STAGE:-../../output/bay-study/Tideglass.blend}
editor=${BLENDER:-blender}
py=(uv run --with numpy==2.5.5 --with scipy==1.18.1 --with pillow==12.3.0 python)
case "${1:-}" in
  --assemble)
    if [ -e "$stage" ]; then
      printf 'Existing master at %s. Choose a new BAY_STAGE path to reassemble.\n' "$stage" >&2
      exit 1
    fi
    node "$src/bay-study/prepare.mjs" "$work"
    "$editor" -b --factory-startup --python-exit-code 1 -P "$src/bay-study/assemble.py" -- "$work" "$stage"
    ;;
  --rebake) test -r "$stage" || { echo 'Assemble a lighting stage first.' >&2; exit 1; } ;;
  *) echo 'Use --assemble on a fresh checkout or --rebake to keep your lighting edits.' >&2; exit 2 ;;
esac
"$editor" -b "$stage" --python-exit-code 1 -P "$src/bay-study/bake.py" -- "$work"
"${py[@]}" "$src/bay-study/pack.py" "$work"
node "$src/bay-city/bake.mjs"
node "$src/bay-tide/reflect.mjs"
node "$src/bay-landscape/bake.mjs"
node "$src/bay-surfaces/bake.mjs"
"${py[@]}" "$src/bay-tide/bake.py"
# The edited gull belongs to its .blend, never overwrite it with the initial
# procedural loft. The web asset is a deterministic export of that file.
"$editor" -b "$src/bay-gull/western-gull.blend" --python-exit-code 1 -P "$src/bay-gull/export.py"
node --test tests/bay-*.test.mjs
