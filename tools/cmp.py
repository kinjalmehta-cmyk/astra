"""Pixel-diff a 1920-wide screenshot against a Figma frame render.
Usage: python3 tools/cmp.py shot.png src/f14.png [x0 y0 x1 y1]
Writes <shot>_diff.png: screenshot | Figma | abs difference."""
import sys
import numpy as np
from PIL import Image

a = Image.open(sys.argv[1]).convert('RGB')
b = Image.open(sys.argv[2]).convert('RGB')
box = tuple(map(int, sys.argv[3:7])) if len(sys.argv) > 6 else (0, 0, min(a.width, b.width), min(a.height, b.height))
A = np.asarray(a.crop(box)).astype(int)
B = np.asarray(b.crop(box)).astype(int)
d = np.abs(A - B).sum(2)
print('mean abs diff/px', round(d.mean() / 3, 2), '  strongly different px %', round((d > 120).mean() * 100, 2))
side = Image.new('RGB', (A.shape[1] * 3, A.shape[0]))
side.paste(Image.fromarray(A.astype(np.uint8)), (0, 0))
side.paste(Image.fromarray(B.astype(np.uint8)), (A.shape[1], 0))
side.paste(Image.fromarray(np.clip(d, 0, 255).astype(np.uint8)).convert('RGB'), (A.shape[1] * 2, 0))
side.save(sys.argv[1].replace('.png', '_diff.png'))
