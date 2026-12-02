"""Framing check for the move=cuts edit in the 334x188 GIF box: each shot at its start and end, cropped exactly like make_scene_gif.
  python tools/framing_sheet.py "<extra query>" out.png"""
import sys, subprocess, os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
q = sys.argv[1] if len(sys.argv) > 1 else ''; out = sys.argv[2] if len(sys.argv) > 2 else 'framing.png'
base = 'cut=1&cutw=3&cutc=C82127&move=cuts&tod=day&color=2B2E33&trailer=stepdeck&load=coils'
U = [('duals', .01), ('duals', .17), ('broadside', .19), ('broadside', .41), ('grille', .43), ('grille', .57), ('hero', .6), ('hero', .99)]
tiles = []
for k, (name, u) in enumerate(U):
    f = os.path.join(HERE, 'frames', f'_fr{k}.png')
    for _ in range(3):
        if subprocess.run([sys.executable, 'render.py', '--gpu', '--port', str(9500 + k), '--t', str(u), '--u', str(u), '--q', f'{base}&{q}', '--out', f], cwd=HERE, capture_output=True).returncode == 0: break
    im = Image.open(f).convert('RGB').crop((532, 84, 1200, 460)); ImageDraw.Draw(im).text((70, 6), f'{name}  u={u}', fill=(255, 255, 0)); tiles.append(im)
sheet = Image.new('RGB', (668 * 2 + 10, 376 * 4 + 30), 'white')
for k, im in enumerate(tiles): sheet.paste(im, ((k % 2) * 678, (k // 2) * 386))
sheet.save(out); print(out)
