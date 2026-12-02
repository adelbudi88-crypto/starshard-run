#!/usr/bin/env bash
# Capture the 4 judging screenshots of Starshard Run and measure them.
# Real-time --timeout, not --virtual-time-budget: the budget mode takes the
# screenshot before the module script has run, so the frame comes out blank.
set -euo pipefail
cd "$(dirname "$0")"
CHROME="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
mkdir -p screenshots /tmp/starshard-shots
# Fail loudly if the dev server is down: a refused connection screenshots a
# blank error page and the script must not silently ship it.
curl -sf --max-time 3 http://localhost:8080/index.html > /dev/null || { echo "ERROR: dev server not up on :8080 — start: node serve.ts --port 8080" >&2; exit 1; }
for spec in "1-cover.jpg:cover:1" "2-escalation.jpg:escalation:2" "3-combo.jpg:combo:3" "4-over.jpg:over:4"; do
  name="${spec%%:*}"; rest="${spec#*:}"; shot="${rest%%:*}"; seed="${rest##*:}"
  "$CHROME" --headless=new --disable-gpu --no-sandbox \
    --screenshot="/tmp/starshard-shots/$shot.png" --window-size=1280,720 --timeout=8000 \
    "http://localhost:8080/?shot=$shot&seed=$seed" 2>/tmp/starshard-shots/chrome-$shot.log
  test -s "/tmp/starshard-shots/$shot.png" || { echo "ERROR: no screenshot for $shot (see /tmp/starshard-shots/chrome-$shot.log)" >&2; exit 1; }
  echo "captured $shot (seed $seed)"
done
python3 - "$@" <<'PYEOF'
import sys
from PIL import Image
BG = (7, 11, 22)
def density(im):
    px = im.convert('RGB')
    w, h = px.size
    data = px.load()
    n = 0
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            r, g, b = data[x, y]
            if max(abs(r-BG[0]), abs(g-BG[1]), abs(b-BG[2])) > 25:
                n += 1
    return 100.0 * n / ((w//2) * (h//2))
for name, shot in [('1-cover.jpg','cover'), ('2-escalation.jpg','escalation'), ('3-combo.jpg','combo'), ('4-over.jpg','over')]:
    png = Image.open(f'/tmp/starshard-shots/{shot}.png').convert('RGB')
    out = f'screenshots/{name}'
    q = 88
    while True:
        png.save(out, 'JPEG', quality=q, optimize=True)
        import os
        size = os.path.getsize(out)
        if size <= 262144 or q <= 40:
            break
        q -= 8
    d = density(png)
    print(f'{name}: {size} bytes (quality {q}), density {d:.1f}% non-bg, {png.size[0]}x{png.size[1]}')
PYEOF
