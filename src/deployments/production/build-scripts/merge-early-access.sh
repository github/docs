#!/usr/bin/env sh

# Merges docs-early-access files into docs-internal from the docs-internal root.

mv docs-early-access/assets/images assets/images/early-access
mv docs-early-access/content content/early-access
mv docs-early-access/data data/early-access

# express.static follows symlinks, so a link under assets/ could serve files from outside it.
symlinks=$(find assets -type l)
if [ -n "$symlinks" ]; then
  echo "Symbolic links are not allowed under assets/:"
  echo "$symlinks"
  exit 1
fi
