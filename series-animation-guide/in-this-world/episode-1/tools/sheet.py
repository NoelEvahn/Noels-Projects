#!/usr/bin/env python3
# Contact sheet of rendered frames: sheet.py <framesdir> <out.jpg> <from_s> <to_s> <step_s> [cols] [tile_w]   or   sheet.py <framesdir> <out.jpg> --frames 12,40,...
import sys, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
if sys.argv[3] == '--frames': idx = [int(x) for x in sys.argv[4].split(',')]; cols = int(sys.argv[5]) if len(sys.argv) > 5 else 6; tw = int(sys.argv[6]) if len(sys.argv) > 6 else 220
else:
    a, b, st = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]); cols = int(sys.argv[6]) if len(sys.argv) > 6 else 10; tw = int(sys.argv[7]) if len(sys.argv) > 7 else 200
    idx = []; t = a
    while t < b - 1e-6: idx.append(round(t * 30)); t += st
ims = []
for i in idx:
    p = os.path.join(d, f'f{i:05d}.jpg')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB'); th = int(im.height * tw / im.width); im = im.resize((tw, th)); ImageDraw.Draw(im).text((4, th - 14), f'{i / 30:.1f}s', fill=(255, 255, 0)); ims.append(im)
if not ims: sys.exit('no frames')
rows = (len(ims) + cols - 1) // cols; th = ims[0].height
sheet = Image.new('RGB', (cols * (tw + 3), rows * (th + 3)), (30, 30, 30))
for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * (tw + 3), (k // cols) * (th + 3)))
sheet.save(out, quality=88); print(out, len(ims), 'frames')
