"""The tall things round each place of the show that the director's sight does not hold (grass, flowers, bushes), as [x, z, height] cells of 0.5 m:
stage/data/song-tufts.json. Read from the drawn page by scripts/song-places.mjs."""
import json, sys, math
occ = [tuple(map(float, t.split(','))) for t in open(sys.argv[1]).read().split()]
places = json.load(open(sys.argv[2]))['places']; out = {}
for p in places:
    out[p['id']] = [] if p.get('indoor') else [[a / 2, b / 2, y] for a, b, y in occ if math.hypot(a / 2 - p['x'], b / 2 - p['z']) < 9]
json.dump(out, open(sys.argv[3], 'w'), separators=(',', ':')); print({k: len(v) for k, v in out.items()})
