"""Turn the raw Figma downloads in raw/ into production assets in assets/.
Run from the project root: python3 tools/build_assets.py
"""
import re, shutil, numpy as np
from PIL import Image
R, IMG, ICO = 'raw/', 'assets/img/', 'assets/icons/'
import os; os.makedirs(ICO, exist_ok=True)

def white_from_alpha(src, dst, size=None):
    a = Image.open(R + src).convert('RGBA').split()[3]
    im = Image.merge('RGBA', [Image.new('L', a.size, 255)] * 3 + [a])
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(IMG + dst, optimize=True)

white_from_alpha('logo_raw.png', 'logo.png')            # 61338:17480, white masked by image
white_from_alpha('cta-arrow-mask.png', 'cta-arrow.png')  # 61350:120
white_from_alpha('astra-a-mask.png', 'astra-a.png')      # 61338:17705
shutil.copy(R + 'card-dash.png', IMG + 'card-dash.png')  # 61338:18080 dashed rule
Image.open(R + 'g2.png').crop((142, 0, 458, 315)).save(IMG + 'g2.png', optimize=True)  # 61338:17712 crop
Image.open(R + 'agent@2x.png').convert('RGB').save(IMG + 'agent.png', optimize=True)   # 61338:17507
Image.open(R + 'pixblock@2x.png').convert('RGB').save(IMG + 'pixblock.png', optimize=True)  # 61338:18054
Image.open(R + 'trustbg@2x.png').convert('RGB').save(IMG + 'trust-orbits.webp', quality=88, method=6)  # 61338:16474

def transpose_svg(src, dst, fill=None):
    s = open(R + src).read()
    w, h = re.search(r'width="([\d.]+)" height="([\d.]+)"', s).groups()
    body = s[s.index('>') + 1:s.rindex('</svg>')]
    if fill: body = re.sub(r'fill="#[0-9A-Fa-f]{6}"', f'fill="{fill}"', body)
    open(ICO + dst, 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{h}" height="{w}" viewBox="0 0 {h} {w}" fill="none">'
        f'<g transform="matrix(0 1 1 0 0 0)">{body}</g></svg>')
transpose_svg('bracket1.svg', 'bracket-blue.svg')
transpose_svg('bracket2.svg', 'bracket-red.svg')
transpose_svg('bracket3.svg', 'bracket-white.svg')
transpose_svg('pixstrip.svg', 'pixstrip.svg')

for f in ['chevron-down', 'headset', 'card-chevron', 'spinner', 'ic-discover', 'ic-exploit',
          'ic-validate', 'ic-fix', 'chip-check', 'owasp']:
    s = open(R + f + '.svg').read()
    s = s.replace(' preserveAspectRatio="none" overflow="visible" style="display: block;"', '')
    open(ICO + f + '.svg', 'w').write(s)
# stat icon parts (61338:17610 / 17621 / 17629 / 17638), assembled in HTML
os.makedirs(ICO + 'stat', exist_ok=True)
for f in os.listdir(R + 'staticons'):
    shutil.copy(R + 'staticons/' + f, ICO + 'stat/' + f)
print('ok')

# --- ASCII decor layers 61338:17603–17607 (2x node exports, rendered on #0a0b16) ---
# Converted to transparent PNGs: alpha = distance from the page background.
import numpy as _np
_BG = _np.array([10, 11, 22], float)
for _n in ('17603', '17604', '17605', '17606', '17607'):
    _a = _np.asarray(Image.open(f'raw/decor/d{_n}.png').convert('RGB')).astype(float)
    _d = _a - _BG
    _peak = _d.reshape(-1, 3).max(0)
    _al = _np.clip((_d / _np.maximum(_peak, 1)).max(2), 0, 1)
    _out = _np.zeros(_a.shape[:2] + (4,), _np.uint8)
    _out[..., :3] = (_BG + _peak).astype(_np.uint8)
    _out[..., 3] = (_al * 255).round().astype(_np.uint8)
    Image.fromarray(_out, 'RGBA').save(f'assets/img/decor-{_n}.png', optimize=True)
