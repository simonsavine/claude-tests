#!/bin/sh
# Puts a gun's painted sheets and its shape into the game. Usage: pack.sh <shotgun|rifle> <work folder>
set -e; cd "$(dirname "$0")"; G="$1"; W="$2"
cwebp -quiet -q 80 "$W/colour.png" -o "$W/colour.webp"; cwebp -quiet -q 82 -sharp_yuv "$W/normal.png" -o "$W/normal.webp"; cwebp -quiet -q 72 -resize 1024 1024 "$W/packed.png" -o "$W/packed.webp"
python3 -I - "$G" "$W" "../../blackout/js/$G-shape.js" <<'P'
import sys, json, base64
G, W, out = sys.argv[1:]; what, name = dict(shotgun=('The pump shotgun', 'SHOTGUN'), rifle=('The rifle', 'CARBINE'))[G]; s = json.load(open(W + '/shape.json')); s.update({k: base64.b64encode(open(f'{W}/{k}.webp', 'rb').read()).decode() for k in ('colour', 'normal', 'packed')})
open(out, 'w').write(f'// {what}, modelled in Blender by tools/guns/{G}.py and painted onto one sheet: colour, slope, and (shade, roughness, metal).\n// Each part: number of points, number of corners, then place, picture place, slope and corners, in 16-bit steps between lo and hi. `far` is the whole gun with fewer corners, for the men who carry one.\nconst {name} = ' + json.dumps(s, separators=(',', ':')) + ';\n')
print('js', len(open(out).read()), {k: len(s[k]) for k in ('colour', 'normal', 'packed')}, {k: len(v[2]) for k, v in s['parts'].items()})
P
