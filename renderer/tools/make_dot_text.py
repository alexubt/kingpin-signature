"""Render the USDOT / MC / VIN block (three stacked lines) to PNG with Novecento Sans Wide DemiBold.
The font is a free desktop font (Synthview EULA: graphics yes, web embedding / redistribution no), so it lives only in
models/fonts/ (gitignored) and the scene loads these rendered images instead of the font.
  python tools/make_dot_text.py   -> brand/dot-dark.png (black letters with a small white outline, on every paint colour)
"""
import os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(HERE, 'models', 'fonts', 'Novecentosanswide-DemiBold.otf')
LINES = ['usdot 3317746', 'mc 1055069', 'vin rd000579']   # lower case (Novecento small caps); VIN: last 8 of the mock 1XPBD49X0RD000579
SIZE, GAP = 96, 12   # compact rows
OUT = 4   # small white outline (px at this size)
f = ImageFont.truetype(FONT, SIZE)
boxes = [f.getbbox(t) for t in LINES]
W = max(b[2] - b[0] for b in boxes) + 2 * OUT
H = len(LINES) * SIZE + (len(LINES) - 1) * GAP + 24 + 2 * OUT
for name, ink in (('dot-dark', (27, 28, 31, 255)),):   # always black letters (Alex)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    y = 12
    for t, b in zip(LINES, boxes): d.text(((W - (b[2] - b[0])) / 2 - b[0] + OUT, y + OUT), t, font=f, fill=ink, stroke_width=OUT, stroke_fill=(255, 255, 255, 255)); y += SIZE + GAP   # centred
    im = im.crop(im.getbbox())   # tight to the ink: image bottom = bottom of the VIN line, width = 'usdot 3317746'
    im.save(os.path.join(HERE, 'brand', name + '.png')); print(name, im.size, 'line1 px', boxes[0][2] - boxes[0][0])
