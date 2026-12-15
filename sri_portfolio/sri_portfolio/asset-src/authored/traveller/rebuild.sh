#!/bin/sh
# Preserve edited actions. Motion retargeting is a separate, optional step.
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
master=${1:-"$here/traveller.blend"}
dest=${2:-"$here/../../../public/tide/traveller.glb"}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
blender --factory-startup -b "$master" --python-exit-code 1 -P "$here/export.py" -- "$work/raw.glb"
node "$here/pack.mjs" "$work/raw.glb" "$work/traveller.glb"
mv "$work/traveller.glb" "$dest"
