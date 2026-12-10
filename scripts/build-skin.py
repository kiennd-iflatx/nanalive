#!/usr/bin/env python3
"""Cut Nana's turnaround into one box per part and an atlas of the real pixels.

Front view gives width, height, x and y. Side view gives depth and z.
Background connected to a crop's border is transparent so the silhouette
stays the drawing. Top is the top-edge colour; bottom is that colour, darker.
"""
import json
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'ref' / 'turnaround.png'
BBOX = ROOT / 'ref' / 'parts-bbox.json'
OUT_JSON = ROOT / 'pack' / 'nana.skin.json'
OUT_PNG = ROOT / 'pack' / 'nana.skin.png'
HEIGHT_M = 1.1
BG = 246

# model +x is the viewer's left in the front view (character's right).
# Back view is a true back view: image-right is that same side.
# Side view is the character's right side, facing left in the picture.
PARTS = [
    # id, group, front key, back key, side key (None = no crop, solid back)
    ('cap', 'cap', 'cap', 'cap', 'cap'),
    ('visor', 'cap', 'cap_visor', None, 'cap_visor'),
    ('bunR', 'hairBuns', 'hair_bun_left', 'hair_bun_right', 'hair_bun_right'),
    ('bunL', 'hairBuns', 'hair_bun_right', 'hair_bun_left', 'hair_bun_right'),
    ('head', 'head', 'head', 'head', 'head'),
    ('torso', 'torso', 'torso', 'torso', 'torso'),
    ('belt', 'belt', 'belt', 'belt', 'belt'),
    ('armR', 'armR', 'arm_left', 'arm_right', 'arm_right'),
    ('armL', 'armL', 'arm_right', 'arm_left', 'arm_right'),
    ('shorts', 'shorts', 'shorts', 'shorts', 'shorts'),
    ('legR', 'legR', 'leg_left', 'leg_right', 'leg_right'),
    ('legL', 'legL', 'leg_right', 'leg_left', 'leg_right'),
    ('bootR', 'bootR', 'boot_left', 'boot_right', 'boot_right'),
    ('bootL', 'bootL', 'boot_right', 'boot_left', 'boot_right'),
    ('whistle', 'whistle', 'whistle', None, 'whistle'),
]


def is_bg(c):
    return c[0] > BG and c[1] > BG and c[2] > BG


def trim_box(px, box, max_trim=48):
    """Drop white padding inside the box. Do not grow into a neighbour."""
    x0, y0, x1, y1 = box
    w, h = px.size if hasattr(px, 'size') else (10**9, 10**9)

    def col_ink(x, ya, yb):
        if x < 0 or x >= w:
            return 0
        return sum(1 for y in range(ya, yb) if not is_bg(px[x, y]))

    def row_ink(y, xa, xb):
        if y < 0 or y >= h:
            return 0
        return sum(1 for x in range(xa, xb) if not is_bg(px[x, y]))

    th = max(2, int(0.045 * (y1 - y0)))
    nx0 = x0
    while nx0 < x1 - 4 and nx0 - x0 < max_trim and col_ink(nx0, y0, y1) < th:
        nx0 += 1
    nx1 = x1
    while nx1 > nx0 + 4 and x1 - nx1 < max_trim and col_ink(nx1 - 1, y0, y1) < th:
        nx1 -= 1
    tw = max(2, int(0.045 * (nx1 - nx0)))
    ny0 = y0
    while ny0 < y1 - 4 and ny0 - y0 < max_trim and row_ink(ny0, nx0, nx1) < tw:
        ny0 += 1
    ny1 = y1
    while ny1 > ny0 + 4 and y1 - ny1 < max_trim and row_ink(ny1 - 1, nx0, nx1) < tw:
        ny1 -= 1
    return [nx0, ny0, nx1, ny1]


def whistle_front(px, box):
    """The given box is the cord. Snap out to the lanyard and the whistle body."""
    x0, y0, x1, y1 = box
    sx0, sy0 = x0 - 36, y0 - 4
    sx1, sy1 = x1 + 36, y1 + 8

    def keep(r, g, b):
        if r > BG and g > BG and b > BG:
            return False
        if g > r + 10 and g > b + 10 and g > 80:
            return False
        if r > 180 and g > 140 and b > 110 and r - b > 30:
            return False
        if r > 190 and g > 175 and b > 155 and max(r, g, b) - min(r, g, b) < 45:
            return False
        return True

    seen = set()
    q = deque()
    for y in range(y0, y1):
        for x in range(x0, x1):
            if keep(*px[x, y]):
                seen.add((x, y))
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if nx < sx0 or ny < sy0 or nx >= sx1 or ny >= sy1 or (nx, ny) in seen:
                continue
            if keep(*px[nx, ny]):
                seen.add((nx, ny))
                q.append((nx, ny))
    xs = [p[0] for p in seen]
    ys = [p[1] for p in seen]
    return [min(xs), min(ys), max(xs) + 1, max(ys) + 1], seen


def knockout(im):
    """Clear background that touches the crop border. Interior whites (eyes) stay."""
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()

    def push(x, y):
        i = y * w + x
        if seen[i]:
            return
        r, g, b, a = px[x, y]
        if r > BG and g > BG and b > BG:
            seen[i] = 1
            q.append((x, y))

    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)
    while q:
        x, y = q.popleft()
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                push(nx, ny)
    return im


def surface_color(im, band):
    w, h = im.size
    px = im.load()
    span = max(1, h // 8)
    ys = range(span) if band == 'top' else range(h - span, h)
    fill, dark = [], []
    for y in ys:
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 128:
                continue
            if max(r, g, b) < 70:
                dark.append((r, g, b))
            else:
                fill.append((r, g, b))
    use = fill or dark or [(90, 70, 50)]
    use.sort(key=lambda c: c[0] + c[1] + c[2])
    return use[len(use) // 2]


def median_color(im):
    px = im.load()
    w, h = im.size
    cols = []
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            r, g, b, a = px[x, y]
            if a >= 128:
                cols.append((r, g, b))
    if not cols:
        return (140, 120, 100)
    cols.sort(key=lambda c: c[0] + c[1] + c[2])
    return cols[len(cols) // 2]


def hex_of(c):
    return '#{:02x}{:02x}{:02x}'.format(*c)


def darker(c, k=0.58):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def solid(color, w=8, h=8):
    im = Image.new('RGBA', (w, h), (*color, 255))
    return im


def crop(im, box):
    return im.crop(tuple(box)).convert('RGBA')


def seal(a, b, axis, overlap=3, limit=18):
    """Pull two stacked boxes together when a small gap separates them."""
    if axis == 'y':
        gap = b[1] - a[3]
        if gap < 0 or gap > limit:
            return
        a[3] += gap + overlap
        b[1] -= overlap
    else:
        # a is on the left (smaller x)
        gap = b[0] - a[2]
        if gap < 0 or gap > limit:
            return
        a[2] += gap + overlap
        b[0] -= overlap


def main():
    im = Image.open(SRC).convert('RGB')
    px = im.load()
    raw = json.loads(BBOX.read_text())
    views = {}
    for view, parts in raw['views'].items():
        views[view] = {name: trim_box(px, box) for name, box in parts.items()}

    whistle_box, whistle_seen = whistle_front(px, views['front']['whistle'])
    views['front']['whistle'] = whistle_box

    f, s = views['front'], views['side']
    # Close joints the drawing has touching, which a few pixels of trim opened.
    seal(f['head'], f['torso'], 'y')
    # The cap box stops on the brim and the head box starts on the face,
    # leaving the hairline unpainted. Tuck them through that band.
    seam = (f['cap'][3] + f['head'][1]) // 2
    f['cap'][3] = seam + 12
    f['head'][1] = seam - 12
    # Vest hem hangs below the torso box, beside the belt, almost to the shorts.
    seal(f['torso'], f['shorts'], 'y', overlap=4, limit=40)
    seal(f['shorts'], f['leg_left'], 'y')
    seal(f['shorts'], f['leg_right'], 'y')
    seal(f['leg_left'], f['boot_left'], 'y')
    seal(f['leg_right'], f['boot_right'], 'y')
    seal(f['arm_left'], f['torso'], 'x')
    # arm_right is to the right of the torso
    seal(f['torso'], f['arm_right'], 'x')
    # Side crops share the drawing's vertical scale, so a taller front box
    # takes the same rows from the side view instead of stretching.
    for key in ('cap', 'cap_visor', 'torso', 'head', 'shorts', 'leg_left', 'leg_right', 'boot_left', 'boot_right', 'arm_left', 'arm_right'):
        sk = {
            'leg_left': 'leg_right', 'leg_right': 'leg_right',
            'boot_left': 'boot_right', 'boot_right': 'boot_right',
            'arm_left': 'arm_right', 'arm_right': 'arm_right',
        }.get(key, key)
        if sk not in s:
            continue
        s[sk][1] = min(s[sk][1], f[key][1])
        s[sk][3] = max(s[sk][3], f[key][3])
    # Visor meets the cap and sinks into it, so the brim is not a floating slab.
    s['cap_visor'][2] = max(s['cap_visor'][2], s['cap'][0] + 18)
    # Whistle sinks a little into the chest so it does not float.
    if s['whistle'][2] < s['torso'][0] + 8:
        s['whistle'][2] = s['torso'][0] + 8

    # Both soles on the ground.
    sole = max(f['boot_left'][3], f['boot_right'][3])
    f['boot_left'][3] = sole
    f['boot_right'][3] = sole
    crown = min(f['cap'][1], f['hair_bun_left'][1], f['hair_bun_right'][1])
    scale = HEIGHT_M / (sole - crown)

    def mid(box, i):
        return (box[i] + box[i + 2]) / 2

    centers = []
    for a, b in (
        ('arm_left', 'arm_right'),
        ('leg_left', 'leg_right'),
        ('boot_left', 'boot_right'),
        ('hair_bun_left', 'hair_bun_right'),
    ):
        centers.append((mid(f[a], 0) + mid(f[b], 0)) / 2)
    centers.append(mid(f['torso'], 0))
    centers.append(mid(f['head'], 0))
    centerline = sum(centers) / len(centers)
    z_origin = mid(s['torso'], 0)

    # Forward bias in pixels (subtracted from z): parts that must win the depth test.
    bias_px = {'visor': 1.2, 'whistle': 1.5, 'belt': 1.0}

    images = []  # (key, image)
    part_json = {}
    report = []

    def add_image(key, image):
        images.append((key, image))
        return key

    for pid, group, fk, bk, sk in PARTS:
        fb = f[fk]
        sb = s[sk]
        front_im = knockout(crop(im, fb))
        if pid == 'whistle':
            # Shirt around the lanyard is not the whistle. Keep only the component.
            fp = front_im.load()
            for y in range(front_im.size[1]):
                for x in range(front_im.size[0]):
                    if (fb[0] + x, fb[1] + y) not in whistle_seen:
                        r, g, b, a = fp[x, y]
                        fp[x, y] = (r, g, b, 0)
        side_im = knockout(crop(im, sb))
        if bk:
            back_im = knockout(crop(im, views['back'][bk]))
        else:
            back_im = None

        top_c = surface_color(front_im, 'top')
        if pid == 'cap':
            # Crown green, not the dark outline along the top row.
            top_c = surface_color(front_im, 'top')
        bot_c = darker(surface_color(front_im, 'bottom'))
        base = median_color(front_im)

        w_px, h_px = fb[2] - fb[0], fb[3] - fb[1]
        d_px = sb[2] - sb[0]
        cx, cy = mid(fb, 0), mid(fb, 1)
        cz = mid(sb, 0)
        mx = (centerline - cx) * scale
        my = (sole - cy) * scale
        mz = (cz - z_origin) * scale - bias_px.get(pid, 0) * scale
        size = [round(w_px * scale, 4), round(h_px * scale, 4), round(d_px * scale, 4)]
        at = [round(mx, 4), round(my, 4), round(mz, 4)]

        faces = {}
        k_front = add_image(f'{pid}-front', front_im)
        k_side = add_image(f'{pid}-side', side_im)
        k_top = add_image(f'{pid}-top', solid(top_c))
        k_bot = add_image(f'{pid}-bottom', solid(bot_c))
        if back_im is not None:
            k_back = add_image(f'{pid}-back', back_im)
        else:
            k_back = add_image(f'{pid}-back', solid(darker(base, 0.72)))

        # rects filled after packing
        faces_keys = {
            'front': k_front,
            'back': k_back,
            'left': k_side,
            'right': (k_side, True),
            'top': k_top,
            'bottom': k_bot,
        }
        box = {
            'size': size,
            'at': at,
            'color': hex_of(base),
            '_faces': faces_keys,
        }
        part_json.setdefault(group, []).append(box)
        report.append((pid, w_px, h_px, d_px, at, size))

    # Shelf-pack at the drawing's own resolution.
    pad = 2
    max_w = 2048
    x = pad
    y = pad
    row_h = 0
    placed = []
    for key, image in images:
        iw, ih = image.size
        if iw + pad * 2 > max_w:
            max_w = iw + pad * 2
        if x + iw + pad > max_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placed.append((key, image, x, y))
        x += iw + pad
        row_h = max(row_h, ih)
    tw, th = max_w, y + row_h + pad
    atlas = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
    rects = {}
    for key, image, px0, py0 in placed:
        atlas.paste(image, (px0, py0), image)
        rects[key] = [px0, py0, image.size[0], image.size[1]]

    def face_ref(entry):
        flip = False
        key = entry
        if isinstance(entry, tuple):
            key, flip = entry
        ref = {'atlas': 'nana.skin.png', 'rect': rects[key]}
        if flip:
            ref['flipX'] = True
        return ref

    parts_out = {}
    for group, boxes in part_json.items():
        parts_out[group] = []
        for box in boxes:
            faces = {name: face_ref(entry) for name, entry in box.pop('_faces').items()}
            box['faces'] = faces
            parts_out[group].append(box)

    pack = {
        'name': 'nana',
        'unit': 'm',
        'forward': '-z',
        'right': '+x',
        'up': '+y',
        'ground': 0,
        'atlas': 'nana.skin.png',
        'parts': parts_out,
    }
    OUT_JSON.write_text(json.dumps(pack, indent=2) + '\n')
    atlas.save(OUT_PNG, optimize=True)

    # Front reconstruction: crops placed where the drawing has them.
    recon = Image.new('RGBA', im.size, (255, 255, 255, 255))
    for pid, group, fk, bk, sk in PARTS:
        # re-crop from the packed atlas so what we preview is what we ship
        pass
    # Use the pre-pack images in `placed` order is messy. Rebuild from views.
    for pid, group, fk, bk, sk in PARTS:
        rect = rects[f'{pid}-front']
        tile = atlas.crop((rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]))
        recon.alpha_composite(tile, (views['front'][fk][0], views['front'][fk][1]))
    recon.convert('RGB').crop((60, 180, 740, 1400)).save('/tmp/nana-skin-front-recon.png')

    boxes = sum(len(v) for v in parts_out.values())
    print(f'scale {scale:.6f} m/px  height_px {sole - crown}  atlas {tw}x{th}  boxes {boxes}  tris {boxes * 12}')
    print(f'centerline {centerline:.1f}  z_origin {z_origin:.1f}  sole {sole}  crown {crown}')
    for pid, w_px, h_px, d_px, at, size in report:
        print(f'{pid:8} px {w_px:4}x{h_px:<4}x{d_px:<4}  at {at}  size {size}')


if __name__ == '__main__':
    main()
