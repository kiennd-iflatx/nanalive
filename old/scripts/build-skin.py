#!/usr/bin/env python3
"""Cut Nana's turnaround into one box per part and an atlas of the real pixels.

Front view gives width, height, x and y. Side view gives depth and z, at the
same pixel-to-metre scale. A side face is the side-view crop of that part over
the front face's exact vertical extent, so the two faces meet at the corner.

Arms are drawn in an A-pose. Each arm box is rotated about its centre (the
viewer rotates about the centre) so the shoulder end stays on the shoulder
and the front crop lies along the box. The whistle is a thin plate. Faces
with no source view are omitted — nothing is invented for them.
"""
import json
import math
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'ref' / 'turnaround.png'
BBOX = ROOT / 'ref' / 'parts-bbox.json'
OUT_JSON = ROOT / 'pack' / 'nana.skin.json'
OUT_PNG = ROOT / 'pack' / 'nana.skin.png'
MISSING = ROOT / 'docs' / 'missing-views.md'
HEIGHT_M = 1.1
BG = 246
# Captions sit around y 1381–1427. No crop may enter that row or the corner.
Y_CAP = 1355
CORNER = (2550, 1360, 2720, 1530)
VIEW_X = {'front': (60, 750), 'side': (1400, 2000), 'back': (1980, 2680)}
WHISTLE_DEPTH_PX = 8

# model +x is the viewer's left in the front view (character's right).
# Back view is a true back view: image-right is that same side.
# Side view is the character's right side, facing left in the picture.
PARTS = [
    # id, group, front key, back key or None, side key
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
ARMS = {'armR', 'armL'}


def is_bg(c):
    return c[0] > BG and c[1] > BG and c[2] > BG


def is_vest(c):
    """Vest fill. The back-arm box overlaps it; the sleeve is not this green."""
    r, g, b = c[0], c[1], c[2]
    return g > r + 10 and g > b + 10 and g > 80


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
    sx1, sy1 = x1 + 36, min(y1 + 8, Y_CAP)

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
    for y in range(y0, min(y1, Y_CAP)):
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
        if a > 0 and r > BG and g > BG and b > BG:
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
        gap = b[0] - a[2]
        if gap < 0 or gap > limit:
            return
        a[2] += gap + overlap
        b[0] -= overlap


def check_crop(box, view, label):
    """Crops stay inside the character. The caption row and the corner are off limits."""
    x0, y0, x1, y1 = [int(v) for v in box]
    if y0 < 0 or x0 < 0 or y1 > Y_CAP or x1 <= x0 or y1 <= y0:
        raise SystemExit(f'crop leaves the character: {label} {box} view {view}')
    cx0, cy0, cx1, cy1 = CORNER
    if x0 < cx1 and x1 > cx0 and y0 < cy1 and y1 > cy0:
        raise SystemExit(f'crop touches the corner logo: {label} {box}')
    band = VIEW_X[view]
    if x0 < band[0] or x1 > band[1]:
        raise SystemExit(f'crop leaves the {view} panel: {label} {box}')
    return [x0, y0, x1, y1]


def extend_outer(px, box, outer, view):
    """The back-arm box clips the forearm. Follow the sleeve outward, still inside the panel."""
    x0, y0, x1, y1 = [int(v) for v in box]
    band0, band1 = VIEW_X[view]
    y_lo, y_hi = y0, min(Y_CAP, y1 + 24)
    if outer == 'right':
        far = x1
        for x in range(x1, band1):
            if any(not is_bg(px[x, y]) for y in range(y_lo, y_hi)):
                far = x + 1
            else:
                break
        extra_y = [
            y for y in range(max(0, y0 - 8), Y_CAP)
            if any(not is_bg(px[x, y]) for x in range(x1, far))
        ] if far > x1 else []
        x1 = far
    else:
        far = x0
        for x in range(x0 - 1, band0 - 1, -1):
            if any(not is_bg(px[x, y]) for y in range(y_lo, y_hi)):
                far = x
            else:
                break
        extra_y = [
            y for y in range(max(0, y0 - 8), Y_CAP)
            if any(not is_bg(px[x, y]) for x in range(far, x0))
        ] if far < x0 else []
        x0 = far
    if extra_y:
        y0 = min(y0, min(extra_y))
        y1 = max(y1, max(extra_y) + 1)
    return [x0, y0, x1, y1]


def sleeve_mask(px, box, outer, reach=108):
    """Pixels of the sleeve, measured inward from its outer edge.

    The back-view arm box also covers the side of the vest. The sleeve is the
    band next to the outer edge; the vest stays on the torso.
    """
    x0, y0, x1, y1 = box
    mask = set()
    for y in range(y0, y1):
        xs = [x for x in range(x0, x1) if not is_bg(px[x, y]) and not is_vest(px[x, y])]
        if not xs:
            continue
        edge = max(xs) if outer == 'right' else min(xs)
        for x in xs:
            if abs(x - edge) <= reach:
                mask.add((x, y))
    if len(mask) < 8:
        raise SystemExit(f'sleeve crop has almost no pixels {box}')
    return mask


def mask_points(mask):
    return [(x + 0.5, y + 0.5) for x, y in mask]


def is_sleeve_pixel(c):
    """Skin and cuff. The side-arm box also covers the vest; that green is not the arm."""
    r, g, b = c[0], c[1], c[2]
    if is_bg(c) or is_vest(c):
        return False
    return r > 170 and r >= g and r > b - 15 and g > 120


def sleeve_depth_box(px, sb, y0, y1):
    """X range of the sleeve column inside the side-arm box, over the front face's rows."""
    cols = []
    for x in range(sb[0], sb[2]):
        skin = 0
        ink = 0
        for y in range(y0, y1):
            c = px[x, y]
            if is_bg(c):
                continue
            ink += 1
            if is_sleeve_pixel(c):
                skin += 1
        if skin > 40 and skin > ink * 0.45:
            cols.append(x)
    if len(cols) < 8:
        return [sb[0], y0, sb[2], y1]
    return [min(cols), y0, max(cols) + 1, y1]


def arm_phi(pts):
    """Front-view angle. Image y grows down; model +x is image −x.

    Straight down is 0. A positive angle swings the hand toward model +x
    (the character's right). Three.js Rz(φ) maps local −Y onto that direction:
    R·(0,−1) = (sin φ, −cos φ).
    """
    ys = [p[1] for p in pts]
    ymin, ymax = min(ys), max(ys)
    band = max(8.0, (ymax - ymin) * 0.06)
    sh = [p for p in pts if p[1] < ymin + band]
    hd = [p for p in pts if p[1] > ymax - band]
    sx = sum(p[0] for p in sh) / len(sh)
    sy = sum(p[1] for p in sh) / len(sh)
    hx = sum(p[0] for p in hd) / len(hd)
    hy = sum(p[1] for p in hd) / len(hd)
    # model delta = (−dx_image, −dy_image)
    dx, dy = hx - sx, hy - sy
    phi = math.atan2(-dx, dy)
    return phi


def pixel_hand(pts):
    """Image direction from the shoulder band to the hand band."""
    ys = [p[1] for p in pts]
    ymin, ymax = min(ys), max(ys)
    band = max(8.0, (ymax - ymin) * 0.06)
    sh = [p for p in pts if p[1] < ymin + band]
    hd = [p for p in pts if p[1] > ymax - band]
    sx = sum(p[0] for p in sh) / len(sh)
    sy = sum(p[1] for p in sh) / len(sh)
    hx = sum(p[0] for p in hd) / len(hd)
    hy = sum(p[1] for p in hd) / len(hd)
    dx, dy = hx - sx, hy - sy
    length = math.hypot(dx, dy) or 1.0
    return (dx / length, dy / length)


def image_axes(phi, view):
    """Unit image directions of (toward the hand) and (texture column 0).

    Front column 0 is local +x. Back column 0 is local −x, because the back
    face's u = 0 sits on local −x. Both follow the same Rz(φ) as the box.
    """
    s, c = math.sin(phi), math.cos(phi)
    if view == 'front':
        # model (sin φ, −cos φ) → image (−model_x, −model_y)
        hand = (-s, c)
        # model (cos φ, sin φ) → image (−cos φ, −sin φ)
        col0 = (-c, -s)
    else:
        # back image +x is model +x; image +y is model −y
        hand = (s, c)
        # local −x is model (−cos φ, −sin φ) → image (−cos φ, sin φ)
        col0 = (-c, s)
    return hand, col0


def rectify(px, box, phi, view, im_size, outer):
    """Resample the arm so the shoulder is the top row and column 0 is local +x (front) or −x (back)."""
    mask = sleeve_mask(px, box, outer)
    pts = mask_points(mask)
    if view == 'front':
        hand, col0 = image_axes(phi, view)
    else:
        # Straighten along this drawing's own sleeve. The box still uses the
        # front angle. Column 0 stays the perpendicular closer to local −x.
        hand = pixel_hand(pts)
        perp = (-hand[1], hand[0])
        _, col0_ref = image_axes(phi, 'back')
        if perp[0] * col0_ref[0] + perp[1] * col0_ref[1] < 0:
            col0 = (-perp[0], -perp[1])
        else:
            col0 = perp
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    along, across = [], []
    for x, y in pts:
        dx, dy = x - cx, y - cy
        along.append(dx * hand[0] + dy * hand[1])
        across.append(dx * col0[0] + dy * col0[1])
    a0, a1 = min(along), max(along)
    c0, c1 = min(across), max(across)
    # +1 covers from the outer edge of the first pixel to the outer edge of the last.
    length = (a1 - a0) + 1.0
    thick = (c1 - c0) + 1.0
    h = max(1, int(round(length)))
    w = max(1, int(round(thick)))
    mid_a = (a0 + a1) / 2.0
    mid_c = (c0 + c1) / 2.0
    origin = (cx + mid_a * hand[0] + mid_c * col0[0], cy + mid_a * hand[1] + mid_c * col0[1])
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    op = out.load()
    iw, ih = im_size
    x0, y0, x1, y1 = box
    for row in range(h):
        t_along = -length / 2.0 + (row + 0.5) * length / h
        for col in range(w):
            t_across = thick / 2.0 - (col + 0.5) * thick / w
            sx = origin[0] + t_along * hand[0] + t_across * col0[0]
            sy = origin[1] + t_along * hand[1] + t_across * col0[1]
            ix, iy = int(math.floor(sx)), int(math.floor(sy))
            if (ix, iy) not in mask:
                continue
            if iy < 0 or ix < 0 or iy >= Y_CAP or ix >= iw or iy >= ih:
                continue
            r, g, b = px[ix, iy]
            op[col, row] = (r, g, b, 255)
    return knockout(out), origin, length, thick, hand, col0


def main():
    im = Image.open(SRC).convert('RGB')
    px = im.load()
    raw = json.loads(BBOX.read_text())
    views = {}
    for view, parts in raw['views'].items():
        views[view] = {name: trim_box(px, box) for name, box in parts.items()}

    whistle_box, whistle_seen = whistle_front(px, views['front']['whistle'])
    views['front']['whistle'] = whistle_box

    f, s, b = views['front'], views['side'], views['back']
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
    # Arms stay on their own boxes. A seal into the vest would paint the vest on the sleeve.

    sole = max(f['boot_left'][3], f['boot_right'][3])
    f['boot_left'][3] = sole
    f['boot_right'][3] = sole
    crown = min(f['cap'][1], f['hair_bun_left'][1], f['hair_bun_right'][1])

    # Every box we will read must already be inside the character.
    for view, parts in views.items():
        for name, box in parts.items():
            check_crop(box, view, name)

    scale = HEIGHT_M / (sole - crown)

    def mid(box, i):
        return (box[i] + box[i + 2]) / 2

    centers = []
    for a, bkey in (
        ('arm_left', 'arm_right'),
        ('leg_left', 'leg_right'),
        ('boot_left', 'boot_right'),
        ('hair_bun_left', 'hair_bun_right'),
    ):
        centers.append((mid(f[a], 0) + mid(f[bkey], 0)) / 2)
    centers.append(mid(f['torso'], 0))
    centers.append(mid(f['head'], 0))
    centerline = sum(centers) / len(centers)
    z_origin = mid(s['torso'], 0)

    # Forward bias in pixels (subtracted from z) so a thin part wins the depth test.
    bias_px = {'visor': 1.2, 'belt': 1.0}

    images = []
    part_json = {}
    report = []
    missing = []  # (part id, face name, why)
    crops_checked = []
    overlay = im.copy()
    draw = ImageDraw.Draw(overlay)

    def add_image(key, image):
        images.append((key, image))
        return key

    def model_xy(ix, iy):
        return (centerline - ix) * scale, (sole - iy) * scale

    torso_depth = (s['torso'][2] - s['torso'][0]) * scale
    torso_z = (mid(s['torso'], 0) - z_origin) * scale
    torso_front = torso_z - torso_depth / 2

    for pid, group, fk, bk, sk in PARTS:
        fb = f[fk]
        sb = s[sk]
        # Side face: this part's side-view x range, the front face's y range. No stretch.
        side_box = [sb[0], fb[1], sb[2], fb[3]]
        d_px = sb[2] - sb[0]
        z_box = sb
        if pid in ARMS:
            # The given side box is wide enough to include the vest. Depth is the sleeve column.
            side_box = sleeve_depth_box(px, sb, fb[1], fb[3])
            d_px = side_box[2] - side_box[0]
            z_box = side_box
        if pid == 'whistle':
            # A flat plate. Depth is a few pixels, taken from the front edge of the
            # side whistle (the side view faces left, so the front is the small-x edge).
            d_px = WHISTLE_DEPTH_PX
            side_box = [sb[0], fb[1], sb[0] + d_px, fb[3]]
        side_box = check_crop(side_box, 'side', f'{pid}-side')
        check_crop(fb, 'front', f'{pid}-front')
        crops_checked.append(('front', pid, fb))
        crops_checked.append(('side', pid, side_box))

        rot = None
        if pid in ARMS:
            phi = arm_phi(mask_points(sleeve_mask(px, fb, 'left' if pid == 'armR' else 'right')))
            front_im, origin, length, thick, hand, col0 = rectify(
                px, fb, phi, 'front', im.size, 'left' if pid == 'armR' else 'right')
            w_px, h_px = front_im.size[0], front_im.size[1]
            d_px = side_box[2] - side_box[0]
            # Box centre is the rectified crop's centre. Rotation is about that
            # centre, so the shoulder end (local +Y) stays on the shoulder.
            mx, my = model_xy(origin[0], origin[1])
            # R·(0,−1) must be the model direction shoulder → hand.
            sphi, cphi = math.sin(phi), math.cos(phi)
            got = (sphi, -cphi)
            want = (-hand[0], -hand[1])
            if abs(got[0] - want[0]) > 1e-6 or abs(got[1] - want[1]) > 1e-6:
                raise SystemExit(f'arm {pid} rotation does not follow the drawing {got} {want}')
            rot = [0, 0, round(phi, 6)]
            # The sleeve crop starts at the cuff, short of the vest. Extend the
            # shoulder end so the arm meets the torso. The hand end stays put.
            tuck = 32.0
            origin = (origin[0] + (tuck / 2.0) * sphi, origin[1] - (tuck / 2.0) * cphi)
            h_px += int(tuck)
            length += tuck
            mx, my = model_xy(origin[0], origin[1])
            back_outer = 'right' if pid == 'armR' else 'left'
            back_src = check_crop(extend_outer(px, b[bk], back_outer, 'back'), 'back', f'{pid}-back')
            crops_checked.append(('back', pid, back_src))
            back_im, _, _, _, _, _ = rectify(px, back_src, phi, 'back', im.size, back_outer)
            # Draw the oriented front rect on the reference for a visual check.
            hl, hw = length / 2.0, thick / 2.0
            corners = []
            for sa, sc in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
                corners.append((
                    origin[0] + sa * hl * hand[0] + sc * hw * col0[0],
                    origin[1] + sa * hl * hand[1] + sc * hw * col0[1],
                ))
            draw.line(corners + [corners[0]], fill=(220, 30, 30), width=2)
            front_im.save(f'/tmp/nana-arm-{pid}-front.png')
            back_im.save(f'/tmp/nana-arm-{pid}-back.png')
        else:
            front_im = knockout(crop(im, fb))
            if pid == 'whistle':
                fp = front_im.load()
                for y in range(front_im.size[1]):
                    for x in range(front_im.size[0]):
                        if (fb[0] + x, fb[1] + y) not in whistle_seen:
                            r, g, bch, a = fp[x, y]
                            fp[x, y] = (r, g, bch, 0)
            w_px, h_px = fb[2] - fb[0], fb[3] - fb[1]
            mx, my = model_xy(mid(fb, 0), mid(fb, 1))
            back_im = None
            if bk:
                back_src = check_crop(b[bk], 'back', f'{pid}-back')
                crops_checked.append(('back', pid, back_src))
                back_im = knockout(crop(im, back_src))

        side_im = knockout(crop(im, side_box))
        if side_im.size != (side_box[2] - side_box[0], side_box[3] - side_box[1]):
            raise SystemExit(f'side crop was resized for {pid}')
        if pid not in ARMS and (front_im.size[0] != w_px or front_im.size[1] != h_px):
            raise SystemExit(f'front crop was resized for {pid}')

        base = median_color(front_im)
        cz = mid(z_box, 0)
        mz = (cz - z_origin) * scale - bias_px.get(pid, 0) * scale
        if pid == 'whistle':
            # Sit just in front of the chest. The cord is already painted on the torso.
            mz = torso_front - (d_px * scale) / 2 - scale
        size = [round(w_px * scale, 4), round(h_px * scale, 4), round(d_px * scale, 4)]
        at = [round(mx, 4), round(my, 4), round(mz, 4)]

        faces_keys = {}
        faces_keys['front'] = add_image(f'{pid}-front', front_im)
        faces_keys['left'] = add_image(f'{pid}-side', side_im)
        faces_keys['right'] = (f'{pid}-side', True)
        if back_im is not None:
            faces_keys['back'] = add_image(f'{pid}-back', back_im)
        else:
            missing.append((pid, 'back', 'no back view on the sheet'))
        # No top-down sheet and no sole sheet. Do not paint a stand-in.
        missing.append((pid, 'top', 'no top view'))
        missing.append((pid, 'bottom', 'no bottom / sole view'))

        box = {
            'size': size,
            'at': at,
            'color': hex_of(base),
            '_faces': faces_keys,
        }
        if rot is not None:
            box['rot'] = rot
        part_json.setdefault(group, []).append(box)
        report.append((pid, w_px, h_px, d_px, at, size, rot))

    # Shelf-pack at the drawing's own resolution. Pixel (0, 0) stays free
    # so an untextured face can sample an opaque white texel.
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
    atlas.putpixel((0, 0), (255, 255, 255, 255))
    if atlas.getpixel((0, 0))[3] != 255:
        raise SystemExit('fallback texel is transparent')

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
        'shading': 'unlit',
        'parts': parts_out,
    }
    OUT_JSON.write_text(json.dumps(pack, indent=2) + '\n')
    atlas.save(OUT_PNG)

    write_missing(missing)

    recon = Image.new('RGBA', im.size, (255, 255, 255, 255))
    for pid, group, fk, bk, sk in PARTS:
        if pid in ARMS:
            continue
        rect = rects[f'{pid}-front']
        tile = atlas.crop((rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]))
        recon.alpha_composite(tile, (views['front'][fk][0], views['front'][fk][1]))
    recon.convert('RGB').crop((60, 180, 740, 1400)).save('/tmp/nana-skin-front-recon.png')
    overlay.crop((60, 680, 740, 1040)).save('/tmp/nana-arm-overlay.png')

    boxes_n = sum(len(v) for v in parts_out.values())
    faces_n = sum(len(box['faces']) for boxes in parts_out.values() for box in boxes)
    print(f'scale {scale:.6f} m/px  height_px {sole - crown}  atlas {tw}x{th}  boxes {boxes_n}  faces {faces_n}  tris {faces_n * 2}')
    print(f'centerline {centerline:.1f}  z_origin {z_origin:.1f}  sole {sole}  crown {crown}')
    print(f'crops {len(crops_checked)}  none reach y>={Y_CAP} or corner {CORNER}')
    for pid, w_px, h_px, d_px, at, size, rot in report:
        extra = f'  rot {rot}' if rot else ''
        print(f'{pid:8} px {w_px:4}x{h_px:<4}x{d_px:<4}  at {at}  size {size}{extra}')
    print(f'missing faces {len(missing)}')


def write_missing(missing):
    lines = [
        '# Views the turnaround does not contain',
        '',
        '`ref/turnaround.png` has four panels: front, three-quarter, side, back.',
        'The side panel is the character\'s right profile, facing left.',
        'Crops stay inside each part\'s box. None of them reach the caption row (y ≥ 1360) or the bottom-right corner.',
        '',
        'A face listed here has no source pixels. The pack does not store a crop for it, and no stand-in was painted.',
        'The unlit mesh omits that quad. Nothing flat is drawn in its place.',
        '',
        '## No top view',
        '',
        'There is no top-down drawing. These tops are not in the atlas:',
        '',
    ]
    tops = [pid for pid, face, _ in missing if face == 'top']
    bots = [pid for pid, face, _ in missing if face == 'bottom']
    backs = [pid for pid, face, _ in missing if face == 'back']
    for pid in tops:
        lines.append(f'- `{pid}` top')
    lines += [
        '',
        '## No sole or bottom view',
        '',
        'There is no view of the soles or of any underside:',
        '',
    ]
    for pid in bots:
        lines.append(f'- `{pid}` bottom')
    lines += [
        '',
        '## No back view',
        '',
        'The back panel has no visor and no whistle. Those backs are not in the atlas:',
        '',
    ]
    for pid in backs:
        lines.append(f'- `{pid}` back')
    lines += [
        '',
        '## Left side',
        '',
        'The sheet has only the character\'s right profile. There is no left-side drawing.',
        'Left faces (−x) reuse that right-profile crop through the face UV: the right face sets `flipX`, the left face does not.',
        'That is the same crop, not a painted left side. Parts that share it: cap, visor, both buns, head, torso, belt, both arms, shorts, both legs, both boots, whistle.',
        '',
        'The three-quarter panel is the compare reference. It is not a texture source.',
        '',
    ]
    MISSING.parent.mkdir(parents=True, exist_ok=True)
    MISSING.write_text('\n'.join(lines))


if __name__ == '__main__':
    main()
