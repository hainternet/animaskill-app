#!/bin/bash
# Sets up the local cut-out service (BEN3) in .venv-cutout. Needs Python 3.11 or newer.
set -e
cd "$(dirname "$0")/.."
PY=""
for c in python3.13 python3.12 python3.11 python3; do
  if command -v $c >/dev/null 2>&1 && $c -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' 2>/dev/null; then PY=$(command -v $c); break; fi
done
if [ -z "$PY" ]; then
  echo ""
  echo "The cut-outs need Python 3.11 or newer, and this Mac has an older one."
  echo "Install it with Homebrew:   brew install python@3.12"
  echo "(No Homebrew? Get it from https://brew.sh first.) Then run: npm run cutout-setup"
  exit 1
fi
echo "Using $($PY --version) at $PY"
"$PY" -m venv .venv-cutout
.venv-cutout/bin/pip install --upgrade pip -q
.venv-cutout/bin/pip install "rembg[cpu]" pillow
echo ""
echo "Done. Restart the app with: npm run dev  (the first cut-out downloads the model, about 430 MB)"
